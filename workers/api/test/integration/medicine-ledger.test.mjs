import { test, before } from 'node:test';
import assert from 'node:assert/strict';
import { makeD1, makeR2, migrate, seedAdmins, makeClient, TEST_ADMINS } from './harness.mjs';

let app, env, d1, a, pub, med, cow, item;
before(async () => {
  d1 = makeD1(); migrate(d1);
  d1.raw.exec(`INSERT INTO users (id,email,password_hash,full_name) VALUES ('u1','o@x.in','x','Owner');
    INSERT INTO partners (id,company_id,user_id,name,email,role,capital_share,permissions,status,created_at,updated_at) VALUES ('p1','comp-hrind-001','u1','Owner','o@x.in','owner',100,'[]','active','2026-01-01','2026-01-01');`);
  env = { DB: d1, STORAGE: makeR2(), COMPANY_ID: 'comp-hrind-001' };
  ({ default: app } = await import('../../.test-build/index.js'));
  await seedAdmins(d1, (await import('../../.test-build/lib/admin.js')).hashAdminPassword);
  pub = makeClient(app, env); a = makeClient(app, env);
  assert.equal((await a.login('Govardhan', TEST_ADMINS.Govardhan)).status, 200);
  med = (await a.call('POST', '/api/v1/medicines/items', { name: 'Oxytet', unit: 'ml', category: 'antibiotic', dosage_form: 'Injection', brand_name: 'Terramycin', reorder_level: 30, target_stock: 200, opening_stock: 20 })).json.data.id;
  cow = (await a.call('POST', '/api/v1/dairy/cows', { cow_id: 'L1', name: 'l', shed: 'HR' })).json.data.id;
});
const M = '/api/v1/medicines';
const one = (sql, ...p) => d1.raw.prepare(sql).get(...p);

test('expired batches are refused; usable batches add stock', async () => {
  const bad = await a.call('POST', `${M}/batches`, { medicine_id: med, batch_number: 'OLD', purchase_date: '2026-01-01', expiry_date: '2020-01-01', quantity: 50 });
  assert.equal(bad.status, 422); assert.equal(bad.json.code, 'expired_batch');
  assert.equal((await a.call('POST', `${M}/batches`, { medicine_id: med, batch_number: 'LATE', purchase_date: '2026-01-01', expiry_date: '2029-06-01', quantity: 60 })).status, 201);
  assert.equal((await a.call('POST', `${M}/batches`, { medicine_id: med, batch_number: 'SOON', purchase_date: '2026-01-02', expiry_date: '2028-01-01', quantity: 40 })).status, 201);
  assert.equal(one(`SELECT current_stock s FROM medicine_items WHERE id=?`, med).s, 120);
});

test('administration takes stock first-expiry-first-out across batches, once, and refuses repeats of the same key', async () => {
  await a.call('POST', `${M}/prescriptions`, { entity_type: 'cow', entity_id: cow, prescription_date: '2026-02-01', vet_name: 'Dr A', items: [{ medicine_id: med, dose_amount: 10, dose_unit: 'ml' }] });
  const item = one(`SELECT id FROM prescription_items LIMIT 1`).id;
  const body = { prescription_item_id: item, medicine_id: med, entity_type: 'cow', entity_id: cow, quantity_used: 50, idempotency_key: 'k-1' };
  const r1 = await a.call('POST', `${M}/administrations`, body);
  assert.equal(r1.status, 201);
  // SOON (40, earliest expiry) is consumed first, then LATE; OPENING has no expiry date so it is used last
  assert.equal(one(`SELECT remaining_qty q FROM medicine_batches WHERE batch_number='SOON'`).q, 0);
  assert.equal(one(`SELECT remaining_qty q FROM medicine_batches WHERE batch_number='LATE'`).q, 50);
  assert.equal(one(`SELECT remaining_qty q FROM medicine_batches WHERE batch_number='OPENING'`).q, 20);
  assert.equal(one(`SELECT current_stock s FROM medicine_items WHERE id=?`, med).s, 70);
  const r2 = await a.call('POST', `${M}/administrations`, body);
  assert.equal(r2.status, 200); assert.equal(r2.json.duplicate, true);
  assert.equal(one(`SELECT current_stock s FROM medicine_items WHERE id=?`, med).s, 70, 'retry did not deduct again');
  assert.equal((await a.call('POST', `${M}/administrations`, { ...body, idempotency_key: 'k-2', quantity_used: 9999 })).status, 400);
});

test('wastage and expiry write-offs reduce stock with a reason; cannot go below zero', async () => {
  assert.equal((await a.call('POST', `${M}/items/${med}/adjust`, { kind: 'wastage', quantity: 5, reason: '' })).status, 400);
  assert.equal((await a.call('POST', `${M}/items/${med}/adjust`, { kind: 'wastage', quantity: 5, reason: 'Vial broken' })).status, 201);
  assert.equal((await a.call('POST', `${M}/items/${med}/adjust`, { kind: 'wastage', quantity: 5000, reason: 'too much' })).status, 422);
  assert.equal(one(`SELECT current_stock s FROM medicine_items WHERE id=?`, med).s, 65);
});

test('summary and ledger reconcile; expired stock is excluded from available stock', async () => {
  const s = (await pub.call('GET', `${M}/items/${med}/summary`)).json.data;
  assert.deepEqual([s.opening_stock, s.total_received, s.total_administered, s.wastage, s.physical_stock, s.available_stock, s.unreconciled], [20, 100, 50, 5, 65, 65, 0]);
  assert.equal(s.purchase_requirement, 135); assert.equal(s.status, 'healthy');
  // make a batch expire after the fact: its quantity stays in physical stock but leaves available stock
  d1.raw.exec(`UPDATE medicine_batches SET expiry_date='2020-01-01' WHERE batch_number='LATE'`);
  const s2 = (await pub.call('GET', `${M}/items/${med}/summary`)).json.data;
  assert.deepEqual([s2.physical_stock, s2.expired_in_stock, s2.available_stock], [65, 45, 20]);
  const led = (await a.call('GET', `${M}/items/${med}/ledger`)).json.data;
  assert.equal(led.reduce((t, r) => t + r.quantity, 0), 65, 'ledger movements add up to physical stock');
  assert.deepEqual([...new Set(led.map((r) => r.type))].sort(), ['administered', 'opening', 'received', 'wastage']);
});

test('list rows carry the display figures; public detail hides batch costs', async () => {
  const row = (await pub.call('GET', `${M}/items`)).json.data.find((r) => r.id === med);
  assert.equal(row.total_received, 120); assert.equal(row.total_administered, 50); assert.equal(row.available_stock, 20);
  await a.call('POST', `${M}/batches`, { medicine_id: med, batch_number: 'COST', purchase_date: '2026-03-01', expiry_date: '2030-01-01', quantity: 1, unit_cost: 99 });
  const pubDetail = (await pub.call('GET', `${M}/items/${med}`)).json.data;
  assert.ok(pubDetail.batches.length >= 4); assert.ok(pubDetail.batches.every((b) => !('unit_cost' in b)));
  assert.ok((await a.call('GET', `${M}/items/${med}`)).json.data.batches.some((b) => b.unit_cost === 99));
});
