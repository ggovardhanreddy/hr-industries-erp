import { test, before } from 'node:test';
import assert from 'node:assert/strict';
import { makeD1, makeR2, migrate, seedAdmins, makeClient, TEST_ADMINS } from './harness.mjs';

let app, env, d1, a, pub, med;
before(async () => {
  d1 = makeD1(); migrate(d1);
  d1.raw.exec(`INSERT INTO users (id,email,password_hash,full_name) VALUES ('u1','o@x.in','x','Owner');
    INSERT INTO partners (id,company_id,user_id,name,email,role,capital_share,permissions,status,created_at,updated_at) VALUES ('p1','comp-hrind-001','u1','Owner','o@x.in','owner',100,'[]','active','2026-01-01','2026-01-01');`);
  env = { DB: d1, STORAGE: makeR2(), COMPANY_ID: 'comp-hrind-001' };
  ({ default: app } = await import('../../.test-build/index.js'));
  await seedAdmins(d1, (await import('../../.test-build/lib/admin.js')).hashAdminPassword);
  pub = makeClient(app, env); a = makeClient(app, env);
  await a.login('Govardhan', TEST_ADMINS.Govardhan);
  med = (await a.call('POST', '/api/v1/medicines/items', { name: 'Oxy', unit: 'ml', category: 'antibiotic' })).json.data.id;
  await a.call('POST', '/api/v1/medicines/batches', { medicine_id: med, batch_number: 'B1', purchase_date: '2026-01-01', expiry_date: '2029-01-01', quantity: 10, unit_cost: 777 });
});
const hasKey = (o, k) => JSON.stringify(o).includes(`"${k}"`);

test('public sees batches but never costs, bills or suppliers', async () => {
  for (const path of ['/api/v1/medicines/batches', `/api/v1/medicines/items/${med}`, '/api/v1/medicines/items']) {
    const r = await pub.call('GET', path); assert.equal(r.status, 200, path);
    for (const k of ['unit_cost', 'bill_id', 'supplier_id']) assert.ok(!hasKey(r.json, k), `${path} leaked ${k}`);
  }
  assert.ok(hasKey((await a.call('GET', '/api/v1/medicines/batches')).json, 'unit_cost'), 'admin still sees cost');
});

test('purchasing is admin only and search hides suppliers from the public', async () => {
  for (const p of ['/api/v1/purchasing/suppliers', '/api/v1/purchasing/requests']) assert.equal((await pub.call('GET', p)).status, 401, p);
  assert.equal((await a.call('GET', '/api/v1/purchasing/suppliers')).status, 200);
  await a.call('POST', '/api/v1/purchasing/suppliers', { name: 'Secret Supplies', phone: '9999999999' });
  const s = await pub.call('GET', '/api/v1/search?q=Secret');
  assert.ok(!JSON.stringify(s.json).includes('Secret Supplies'));
});
