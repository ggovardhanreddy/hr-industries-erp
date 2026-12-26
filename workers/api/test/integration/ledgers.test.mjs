import { test, before } from 'node:test';
import assert from 'node:assert/strict';
import { makeD1, makeR2, migrate, seedAdmins, makeClient, TEST_ADMINS } from './harness.mjs';

let app, env, d1, a, pub;
before(async () => {
  d1 = makeD1(); migrate(d1);
  d1.raw.exec(`INSERT INTO users (id,email,password_hash,full_name) VALUES ('u1','o@x.in','x','Owner');
    INSERT INTO partners (id,company_id,user_id,name,email,role,capital_share,permissions,status,created_at,updated_at) VALUES ('p1','comp-hrind-001','u1','Owner','o@x.in','owner',100,'[]','active','2026-01-01','2026-01-01');
    INSERT INTO cows (id,company_id,cow_id,name,shed,created_at,updated_at) VALUES ('c1','comp-hrind-001','A1','a','HR','2026-01-01','2026-01-01'),('c2','comp-hrind-001','B1','b','LR','2026-01-01','2026-01-01'),('c3','comp-hrind-001','X1','x','Shed 9','2026-01-01','2026-01-01');`);
  env = { DB: d1, STORAGE: makeR2(), COMPANY_ID: 'comp-hrind-001' };
  ({ default: app } = await import('../../.test-build/index.js'));
  await seedAdmins(d1, (await import('../../.test-build/lib/admin.js')).hashAdminPassword);
  pub = makeClient(app, env); a = makeClient(app, env);
  assert.equal((await a.login('Hemanth', TEST_ADMINS.Hemanth)).status, 200);
});

test('milk by shed: litres split HR / LR, unknown shed kept separate', async () => {
  for (const [cow, m, e] of [['c1', 10, 8], ['c2', 5, 5], ['c3', 2, 1]]) {
    assert.equal((await a.call('POST', `/api/v1/dairy/cows/${cow}/milk`, { collection_date: '2026-05-01', morning_qty: m, evening_qty: e })).status, 201);
  }
  const s = (await pub.call('GET', '/api/v1/dairy/milk-by-shed?from=2026-05-01&to=2026-05-01')).json.data;
  assert.equal(s.sheds.HR.net, 18); assert.equal(s.sheds.LR.net, 10); assert.equal(s.sheds.UNASSIGNED.net, 3); assert.equal(s.total_net, 31);
});

test('dung ledger: opening + collected - sold - disposed = closing per shed, in kg', async () => {
  const col = (d, shed, q, unit = 'kg', p = 'raw') => a.call('POST', '/api/v1/dung/collections', { collection_date: d, source_type: 'shed', source_id: shed, quantity: q, unit, processing_type: p });
  assert.equal((await col('2026-04-30', 'HR', 100)).status, 201);
  assert.equal((await col('2026-05-01', 'HR', 2, 'tonne')).status, 201);
  assert.equal((await col('2026-05-01', 'LR', 50)).status, 201);
  assert.equal((await col('2026-05-01', 'LR', 10, 'kg', 'disposed')).status, 201);
  assert.equal((await a.call('POST', '/api/v1/dung/sales', { sale_date: '2026-05-01', shed: 'HR', quantity: 0.5, unit: 'tonne', rate_per_unit: 1000, total_amount: 500 })).status, 201);
  const L = (await pub.call('GET', '/api/v1/dung/ledger?from=2026-05-01&to=2026-05-31')).json.data.sheds;
  assert.deepEqual([L.HR.opening, L.HR.collected, L.HR.sold, L.HR.closing], [100, 2000, 500, 1600]);
  assert.deepEqual([L.LR.collected, L.LR.disposed, L.LR.closing], [60, 10, 50]);
});
