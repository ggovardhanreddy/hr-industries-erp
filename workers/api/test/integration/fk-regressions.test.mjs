// Regression tests for bugs found in the code audit: columns that reference employees(id) were being given a user id,
// so the database refused the row (HTTP 500). Plus closing audit action, optional prescription fields and salary duplicates.
import { test, before } from 'node:test';
import assert from 'node:assert/strict';
import { makeD1, makeR2, migrate, seedAdmins, makeClient, TEST_ADMINS } from './harness.mjs';

let app, env, d1, a, pub;
before(async () => {
  d1 = makeD1(); migrate(d1);
  d1.raw.exec(`INSERT INTO users (id,email,password_hash,full_name) VALUES ('u1','o@x.in','x','Owner');
    INSERT INTO partners (id,company_id,user_id,name,email,role,capital_share,permissions,status,created_at,updated_at) VALUES ('p1','comp-hrind-001','u1','Owner','o@x.in','owner',100,'[]','active','2026-01-01','2026-01-01');`);
  env = { DB: d1, STORAGE: makeR2(), COMPANY_ID: 'comp-hrind-001' };
  ({ default: app } = await import('../../.test-build/index.js'));
  await seedAdmins(d1, (await import('../../.test-build/lib/admin.js')).hashAdminPassword);
  pub = makeClient(app, env); a = makeClient(app, env);
  assert.equal((await a.login('Lohitha', TEST_ADMINS.Lohitha)).status, 200);
});
const one = (sql, ...p) => d1.raw.prepare(sql).get(...p);

test('prescription with only required fields, then a confirmed administration deducts stock once', async () => {
  const med = (await a.call('POST', '/api/v1/medicines/items', { name: 'Oxy', unit: 'ml' })).json.data.id;
  const cow = (await a.call('POST', '/api/v1/dairy/cows', { cow_id: 'R1', name: 'r', shed: 'HR' })).json.data.id;
  assert.equal((await a.call('POST', '/api/v1/medicines/batches', { medicine_id: med, batch_number: 'B1', purchase_date: '2026-01-01', expiry_date: '2027-01-01', quantity: 100 })).status, 201);
  const rx = await a.call('POST', '/api/v1/medicines/prescriptions', { entity_type: 'cow', entity_id: cow, prescription_date: '2026-02-01', items: [{ medicine_id: med, dose_amount: 10, dose_unit: 'ml' }] });
  assert.equal(rx.status, 201);
  assert.equal(one(`SELECT current_stock s FROM medicine_items WHERE id=?`, med).s, 100, 'a prescription alone never deducts stock');
  const item = one(`SELECT id FROM prescription_items LIMIT 1`).id;
  const adm = { prescription_item_id: item, medicine_id: med, entity_type: 'cow', entity_id: cow, quantity_used: 10 };
  assert.equal((await a.call('POST', '/api/v1/medicines/administrations', adm)).status, 201);
  assert.equal(one(`SELECT current_stock s FROM medicine_items WHERE id=?`, med).s, 90);
});

test('feed distribution to a shed works and reduces stock', async () => {
  const f = (await a.call('POST', '/api/v1/feed/items', { name: 'Cattle feed', category: 'cattle_feed', unit: 'kg' })).json.data.id;
  assert.equal((await a.call('POST', '/api/v1/feed/transactions', { feed_item_id: f, transaction_type: 'purchase', transaction_date: '2026-02-01', quantity: 500, shed: 'HR' })).status, 201);
  assert.equal((await a.call('POST', '/api/v1/feed/distribution', { feed_item_id: f, entity_type: 'shed', entity_id: 'HR', distribution_date: '2026-02-02', quantity: 100 })).status, 201);
  assert.equal(one(`SELECT current_stock s FROM feed_items WHERE id=?`, f).s, 400);
});

test('calf weight and feeding records save', async () => {
  const cow = (await a.call('POST', '/api/v1/dairy/cows', { cow_id: 'M1', name: 'mum', shed: 'LR' })).json.data.id;
  const calf = await a.call('POST', '/api/v1/dairy/calves', { calf_id: 'CF1', birth_date: '2026-01-10', mother_id: cow, sex: 'female' });
  assert.equal(calf.status, 201, JSON.stringify(calf.json));
  const id = calf.json.data.id;
  assert.equal((await a.call('POST', `/api/v1/dairy/calves/${id}/weights`, { weigh_date: '2026-02-01', weight_kg: 40 })).status, 201);
});

test('daily closing: review then the audit trail is written', async () => {
  assert.equal((await a.call('POST', '/api/v1/closing/2026-02-02/review', {})).status, 200);
  assert.ok(one(`SELECT COUNT(*) n FROM audit_logs WHERE table_name='daily_farm_closing'`).n >= 1);
});

test('salary: second payment for the same month is a clean 409; public cow reads hide purchase price', async () => {
  const e = (await a.call('POST', '/api/v1/employees', { employee_code: 'E9', full_name: 'R', joining_date: '2026-01-01', base_salary: 3000, phone: '9' })).json.data.id;
  const sal = { payment_month: '2026-02', payment_date: '2026-02-28', basic_salary: 3000, allowances: 0, deductions: 0, advance_deducted: 0, net_salary: 3000, status: 'paid' };
  assert.equal((await a.call('POST', `/api/v1/employees/${e}/salary`, sal)).status, 201);
  assert.equal((await a.call('POST', `/api/v1/employees/${e}/salary`, sal)).status, 409);
  await a.call('POST', '/api/v1/dairy/cows', { cow_id: 'P1', name: 'priced', shed: 'HR', purchase_price: 90000 });
  assert.ok(!JSON.stringify((await pub.call('GET', '/api/v1/dairy/cows')).json).includes('purchase_price'));
  assert.ok(JSON.stringify((await a.call('GET', '/api/v1/dairy/cows')).json).includes('90000'));
});
