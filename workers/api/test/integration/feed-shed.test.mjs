import { test, before } from 'node:test';
import assert from 'node:assert/strict';
import { makeD1, makeR2, migrate, seedAdmins, makeClient, TEST_ADMINS } from './harness.mjs';

let app, env, d1, a, pub, feed, hrCow, noShedCow;
before(async () => {
  d1 = makeD1(); migrate(d1);
  d1.raw.exec(`INSERT INTO users (id,email,password_hash,full_name) VALUES ('u1','o@x.in','x','Owner');
    INSERT INTO partners (id,company_id,user_id,name,email,role,capital_share,permissions,status,created_at,updated_at) VALUES ('p1','comp-hrind-001','u1','Owner','o@x.in','owner',100,'[]','active','2026-01-01','2026-01-01');`);
  env = { DB: d1, STORAGE: makeR2(), COMPANY_ID: 'comp-hrind-001' };
  ({ default: app } = await import('../../.test-build/index.js'));
  await seedAdmins(d1, (await import('../../.test-build/lib/admin.js')).hashAdminPassword);
  pub = makeClient(app, env); a = makeClient(app, env);
  await a.login('Govardhan', TEST_ADMINS.Govardhan);
  feed = (await a.call('POST', '/api/v1/feed/items', { name: 'Silage', category: 'cattle_feed', unit: 'kg', current_stock: 100 })).json.data.id;
  hrCow = (await a.call('POST', '/api/v1/dairy/cows', { cow_id: 'H1', name: 'h', shed: 'HR' })).json.data.id;
  d1.raw.exec(`INSERT INTO cows (id, company_id, cow_id, name, status, created_at, updated_at) VALUES ('c-none','comp-hrind-001','N1','n','active','2026-01-01','2026-01-01')`);
});
const F = '/api/v1/feed';
const pool = (shed) => d1.raw.prepare(`SELECT quantity q FROM feed_shed_stock WHERE feed_item_id=? AND shed=?`).get(feed, shed)?.q ?? 0;
const total = () => d1.raw.prepare(`SELECT current_stock s FROM feed_items WHERE id=?`).get(feed).s;

test('existing stock starts unallocated and totals reconcile', async () => {
  assert.equal(pool('NONE'), 100);
  const r = await pub.call('GET', `${F}/shed-stock`);
  assert.equal(r.status, 200); assert.equal(r.json.data[0].unallocated, 100); assert.equal(r.json.data[0].reconciled, true);
});

test('movements need a shed; purchase goes to that shed only', async () => {
  const bad = await a.call('POST', `${F}/transactions`, { feed_item_id: feed, transaction_type: 'purchase', quantity: 50, transaction_date: '2026-03-01' });
  assert.equal(bad.status, 400); assert.equal(bad.json.code, 'shed_required');
  assert.equal((await a.call('POST', `${F}/transactions`, { feed_item_id: feed, transaction_type: 'purchase', quantity: 50, shed: 'LR', transaction_date: '2026-03-01' })).status, 201);
  assert.equal(pool('LR'), 50); assert.equal(pool('HR'), 0); assert.equal(total(), 150);
});

test('shed A cannot use shed B feed; transfer moves stock and keeps the total', async () => {
  const over = await a.call('POST', `${F}/distribution`, { feed_item_id: feed, entity_type: 'shed', distribution_date: '2026-03-02', quantity: 10, shed: 'HR' });
  assert.equal(over.status, 400); assert.equal(over.json.code, 'insufficient_shed_stock');
  assert.equal((await a.call('POST', `${F}/transfer`, { feed_item_id: feed, from_shed: 'NONE', to_shed: 'HR', quantity: 60, reason: 'initial allocation' })).status, 201);
  assert.equal(pool('HR'), 60); assert.equal(pool('NONE'), 40); assert.equal(total(), 150);
  assert.equal((await a.call('POST', `${F}/transfer`, { feed_item_id: feed, from_shed: 'LR', to_shed: 'HR', quantity: 999 })).status, 422);
  assert.equal((await a.call('POST', `${F}/transfer`, { feed_item_id: feed, from_shed: 'HR', to_shed: 'HR', quantity: 1 })).status, 400);
});

test('feeding a cow uses the cow\'s shed; a cow with no shed is refused; wastage is per shed', async () => {
  const ok = await a.call('POST', `${F}/distribution`, { feed_item_id: feed, entity_type: 'cow', entity_id: hrCow, distribution_date: '2026-03-03', quantity: 15 });
  assert.equal(ok.status, 201); assert.equal(ok.json.data.shed, 'HR'); assert.equal(pool('HR'), 45); assert.equal(total(), 135);
  const none = await a.call('POST', `${F}/distribution`, { feed_item_id: feed, entity_type: 'cow', entity_id: 'c-none', distribution_date: '2026-03-03', quantity: 1 });
  assert.equal(none.status, 400); assert.equal(none.json.code, 'shed_required');
  assert.equal((await a.call('POST', `${F}/transactions`, { feed_item_id: feed, transaction_type: 'wastage', quantity: 5, shed: 'LR', transaction_date: '2026-03-04' })).status, 201);
  assert.equal(pool('LR'), 45); assert.equal(total(), 130);
  assert.equal((await a.call('POST', `${F}/transactions`, { feed_item_id: feed, transaction_type: 'wastage', quantity: 500, shed: 'LR', transaction_date: '2026-03-04' })).status, 400);
  const r = (await pub.call('GET', `${F}/shed-stock`)).json.data[0];
  assert.equal(r.hr + r.lr + r.unallocated, r.total); assert.equal(r.reconciled, true);
});

test('transfers are admin only', async () => {
  assert.equal((await pub.call('POST', `${F}/transfer`, { feed_item_id: feed, from_shed: 'NONE', to_shed: 'LR', quantity: 1 })).status, 401);
});
