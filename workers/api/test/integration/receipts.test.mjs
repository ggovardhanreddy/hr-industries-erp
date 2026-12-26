import { test, before } from 'node:test';
import assert from 'node:assert/strict';
import { makeD1, makeR2, migrate, seedAdmins, makeClient, TEST_ADMINS } from './harness.mjs';

let app, env, d1, a, sup, med, feed;
before(async () => {
  d1 = makeD1(); migrate(d1);
  d1.raw.exec(`INSERT INTO users (id,email,password_hash,full_name) VALUES ('u1','o@x.in','x','Owner');
    INSERT INTO partners (id,company_id,user_id,name,email,role,capital_share,permissions,status,created_at,updated_at) VALUES ('p1','comp-hrind-001','u1','Owner','o@x.in','owner',100,'[]','active','2026-01-01','2026-01-01');`);
  env = { DB: d1, STORAGE: makeR2(), COMPANY_ID: 'comp-hrind-001' };
  ({ default: app } = await import('../../.test-build/index.js'));
  await seedAdmins(d1, (await import('../../.test-build/lib/admin.js')).hashAdminPassword);
  a = makeClient(app, env);
  await a.login('Hemanth', TEST_ADMINS.Hemanth);
  sup = (await a.call('POST', '/api/v1/purchasing/suppliers', { name: 'AgriCo' })).json.data.id;
  med = (await a.call('POST', '/api/v1/medicines/items', { name: 'Oxy', unit: 'ml', category: 'antibiotic' })).json.data.id;
  feed = (await a.call('POST', '/api/v1/feed/items', { name: 'Silage', category: 'cattle_feed', unit: 'kg' })).json.data.id;
});
const one = (sql, ...p) => d1.raw.prepare(sql).get(...p);

test('goods receipt posts medicine batches and feed per shed; expired medicine is refused', async () => {
  const po = await a.call('POST', '/api/v1/purchasing/orders', { supplier_id: sup, lines: [
    { category: 'medicine', item_id: med, item_name: 'Oxy', unit: 'ml', quantity: 100, unit_cost: 5 },
    { category: 'feed', item_id: feed, item_name: 'Silage', unit: 'kg', quantity: 500, unit_cost: 2 } ] });
  assert.equal(po.status, 201, JSON.stringify(po.json));
  const id = po.json.data.id;
  assert.equal((await a.call('PATCH', `/api/v1/purchasing/orders/${id}/approve`, {})).status, 200);
  const lines = d1.raw.prepare(`SELECT id, category FROM purchase_order_lines WHERE po_id=?`).all(id);
  const L = (cat) => lines.find(l => l.category === cat).id;
  const bad = await a.call('POST', `/api/v1/purchasing/orders/${id}/receive`, { receipt_date: '2026-06-01', lines: [{ po_line_id: L('medicine'), quantity: 10, batch_number: 'X', expiry_date: '2020-01-01' }] });
  assert.equal(bad.status, 422); assert.equal(bad.json.code, 'expired_batch');
  const ok = await a.call('POST', `/api/v1/purchasing/orders/${id}/receive`, { receipt_date: '2026-06-01', lines: [
    { po_line_id: L('medicine'), quantity: 100, batch_number: 'B1', expiry_date: '2028-01-01' },
    { po_line_id: L('feed'), quantity: 500, shed: 'LR' } ] });
  assert.equal(ok.status, 201, JSON.stringify(ok.json));
  assert.equal(one(`SELECT current_stock s FROM medicine_items WHERE id=?`, med).s, 100);
  assert.equal(one(`SELECT COUNT(*) n FROM medicine_batches WHERE medicine_id=?`, med).n, 1);
  assert.equal(one(`SELECT quantity q FROM feed_shed_stock WHERE feed_item_id=? AND shed='LR'`, feed).q, 500);
  assert.equal(one(`SELECT current_stock s FROM feed_items WHERE id=?`, feed).s, 500);
});
