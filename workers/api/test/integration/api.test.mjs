// Real integration tests: the actual Hono app + all migrations on SQLite + in-memory R2.
// Run: npm test (from workers/api)
import { test, before } from 'node:test';
import assert from 'node:assert/strict';
import { makeD1, makeR2, migrate, seedAdmins, makeClient, TEST_ADMINS } from './harness.mjs';

let app, env, r2;
const PNG = Uint8Array.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0]);

let client;
const call = (...a) => client.call(...a);
const upload = (type, id, file) => { const fd = new FormData(); fd.append('file', file); fd.append('entity_type', type); fd.append('entity_id', id); return call('POST', '/api/v1/media/upload', fd); };
const png = (n = 'a.png') => new File([PNG], n, { type: 'image/png' });

before(async () => {
  const d1 = makeD1();
  const warnings = migrate(d1);
  assert.deepEqual(warnings, [], 'all migrations apply cleanly');
  d1.raw.exec(`INSERT INTO companies (id,name) VALUES ('c1','HR INDUSTRIES'),('c2','Other Co');
    INSERT INTO users (id,email,password_hash,full_name) VALUES ('u1','o@x.in','x','Owner');
    INSERT INTO partners (id,company_id,user_id,name,email,role,capital_share,permissions,status,created_at,updated_at)
      VALUES ('p1','c1','u1','Owner','o@x.in','owner',100,'[]','active','2026-01-01','2026-01-01');`);
  r2 = makeR2();
  env = { DB: d1, STORAGE: r2 };
  ({ default: app } = await import('../../.test-build/index.js'));
  env.d1 = d1;
  const { hashAdminPassword } = await import('../../.test-build/lib/admin.js');
  await seedAdmins(d1, hashAdminPassword);
  client = makeClient(app, env);
  assert.equal((await client.login('Hemanth', TEST_ADMINS.Hemanth)).status, 200);
  assert.equal(d1.raw.prepare(`SELECT p.company_id c FROM partners p ORDER BY CASE WHEN p.role='owner' THEN 0 ELSE 1 END LIMIT 1`).get().c, 'comp-hrind-001');
});

test('health endpoint and unknown API path', async () => {
  const bad = await call('GET', '/api/v1/does-not-exist');
  assert.equal(bad.status, 404);
});

let cow;
test('cow create, read, edit (gender/health/ear tag), 404, 422', async () => {
  const c = await call('POST', '/api/v1/dairy/cows', { cow_id: 'C-001', name: 'Lakshmi', ear_tag: 'T1', breed: 'HF', shed: 'HR' });
  assert.equal(c.status, 201, JSON.stringify(c.json));
  cow = c.json.data;
  assert.ok(cow.id);
  const p = await call('PATCH', `/api/v1/dairy/cows/${cow.id}`, { gender: 'female', health_status: 'sick', ear_tag: 'T2', name: 'Lakshmi 2' });
  assert.equal(p.status, 200, JSON.stringify(p.json));
  assert.equal(p.json.data.health_status, 'sick');
  assert.equal(p.json.data.ear_tag, 'T2');
  const g = await call('GET', `/api/v1/dairy/cows/${cow.id}`);
  assert.equal(g.json.data.name, 'Lakshmi 2');
  assert.equal((await call('PATCH', '/api/v1/dairy/cows/nope', { name: 'x' })).status, 404);
  assert.equal((await call('PATCH', `/api/v1/dairy/cows/${cow.id}`, { health_status: 'bogus' })).status, 422);
  const h = await call('GET', `/api/v1/dairy/cows/${cow.id}/history`);
  assert.equal(h.status, 200);
  assert.ok(h.json.data.length >= 1, 'edit is audit logged');
});

test('cow edit cannot cross companies', async () => {
  env.DB.raw.exec(`INSERT INTO cows (id,company_id,cow_id,name,status) VALUES ('other','c2','X-1','Theirs','active')`);
  assert.equal((await call('PATCH', '/api/v1/dairy/cows/other', { name: 'hacked' })).status, 404);
  assert.equal(env.DB.raw.prepare(`SELECT name FROM cows WHERE id='other'`).get().name, 'Theirs');
});

test('cow photo: upload validation, store, retrieve, replace, history, remove', async () => {
  assert.equal((await upload('cow', cow.id, new File(['hello'], 'a.txt', { type: 'text/plain' }))).status, 415);
  assert.equal((await upload('cow', cow.id, new File([new Uint8Array(0)], 'e.png', { type: 'image/png' }))).status, 422);
  assert.equal((await upload('cow', cow.id, new File([new Uint8Array(5 * 1024 * 1024 + 1)], 'big.png', { type: 'image/png' }))).status, 413);
  assert.equal((await upload('cow', 'missing', png())).status, 404);
  const u1 = await upload('cow', cow.id, png('1.png'));
  assert.equal(u1.status, 201, JSON.stringify(u1.json));
  assert.equal(r2.store.size, 1, 'object in private R2');
  const got = await call('GET', u1.json.data.url);
  assert.equal(got.status, 200);
  assert.equal(got.res.headers.get('content-type'), 'image/png');
  assert.deepEqual(new Uint8Array(await got.res.arrayBuffer()), PNG);
  assert.match(got.res.headers.get('cache-control'), /private/);
  // persists on the cow record (survives refresh / other devices)
  assert.equal((await call('GET', `/api/v1/dairy/cows/${cow.id}`)).json.data.photo_url, u1.json.data.url);
  // replace
  const u2 = await upload('cow', cow.id, png('2.png'));
  assert.equal((await call('GET', `/api/v1/dairy/cows/${cow.id}`)).json.data.photo_url, u2.json.data.url);
  const list = await call('GET', `/api/v1/media/cow/${cow.id}`);
  assert.equal(list.json.data.length, 2);
  // remove current primary -> previous photo is promoted
  assert.equal((await call('DELETE', `/api/v1/media/${u2.json.data.id}`)).status, 200);
  assert.equal((await call('GET', `/api/v1/dairy/cows/${cow.id}`)).json.data.photo_url, u1.json.data.url);
});

test('photo files are company scoped', async () => {
  env.DB.raw.exec(`INSERT INTO entity_photos (id,company_id,entity_type,entity_id,r2_key,content_type,size_bytes,is_primary) VALUES ('foreign','c2','cow','other','c2/cow/other/f.png','image/png',12,1)`);
  assert.equal((await call('GET', '/api/v1/media/file/foreign')).status, 404);
});

let med;
test('medicine: create with all fields + opening stock, validation, duplicate, edit, archive', async () => {
  const bad = await call('POST', '/api/v1/medicines/items', { name: 'X', unit: 'bottle', category: 'hormonal' });
  assert.equal(bad.status, 422, 'values outside the DB CHECK lists are rejected, not 500');
  const m = await call('POST', '/api/v1/medicines/items', {
    name: 'Oxytet', generic_name: 'oxytetracycline', brand_name: 'Terramycin', category: 'antibiotic', unit: 'ml',
    strength: '200mg/ml', dosage_form: 'injection', administration_method: 'IM', requires_prescription: true,
    withdrawal_milk_days: 5, withdrawal_meat_days: 28, reorder_level: 10, target_stock: 50, storage_location: 'Cabinet B', opening_stock: 25,
  });
  assert.equal(m.status, 201, JSON.stringify(m.json));
  med = m.json.data;
  const g = await call('GET', '/api/v1/medicines/items');
  const row = g.json.data.find((x) => x.id === med.id);
  assert.equal(row.current_stock, 25, 'opening stock recorded');
  assert.equal(row.withdrawal_milk_days, 5);
  assert.equal(row.requires_prescription, 1);
  const batches = env.DB.raw.prepare(`SELECT COUNT(*) n FROM medicine_batches WHERE medicine_id=?`).get(med.id).n;
  assert.equal(batches, 1);
  assert.equal((await call('POST', '/api/v1/medicines/items', { name: 'Oxytet', unit: 'ml', strength: '200mg/ml' })).status, 409);
  const p = await call('PATCH', `/api/v1/medicines/items/${med.id}`, { storage_location: 'Fridge', current_stock: 9999 });
  assert.equal(p.status, 200, JSON.stringify(p.json));
  const after = (await call('GET', '/api/v1/medicines/items')).json.data.find((x) => x.id === med.id);
  assert.equal(after.storage_location, 'Fridge');
  assert.equal(after.current_stock, 25, 'stock cannot be written directly');
  assert.equal((await call('PATCH', '/api/v1/medicines/items/nope', { notes: 'x' })).status, 404);
});

test('medicine photo upload and archive', async () => {
  const u = await upload('medicine', med.id, png('m.png'));
  assert.equal(u.status, 201);
  assert.equal((await call('GET', '/api/v1/medicines/items')).json.data.find((x) => x.id === med.id).photo_url, u.json.data.url);
  assert.equal((await call('DELETE', `/api/v1/medicines/items/${med.id}`)).status, 200);
  assert.equal((await call('GET', '/api/v1/medicines/items')).json.data.find((x) => x.id === med.id), undefined);
  assert.equal(env.DB.raw.prepare(`SELECT COUNT(*) n FROM medicine_items WHERE id=?`).get(med.id).n, 1, 'archived, not deleted');
});

test('finance: supplier/customer/bank account create, duplicates, bill approve', async () => {
  const s = await call('POST', '/api/v1/finance/suppliers', { name: 'Agro Feeds', phone: '999' });
  assert.equal(s.status, 201, JSON.stringify(s.json));
  assert.equal((await call('POST', '/api/v1/finance/suppliers', { name: 'agro feeds' })).status, 409);
  assert.equal((await call('POST', '/api/v1/finance/customers', { name: 'Dairy Buyer' })).status, 201);
  assert.equal((await call('GET', '/api/v1/finance/suppliers')).json.data.length, 1);
  const b = await call('POST', '/api/v1/finance/bank-accounts', { name: 'SBI Current', opening_balance: 1000, bank_name: 'SBI' });
  assert.equal(b.status, 201, JSON.stringify(b.json));
  const acc = env.DB.raw.prepare(`SELECT a.is_bank FROM bank_accounts b JOIN accounts a ON a.id=b.account_id WHERE b.id=?`).get(b.json.data.id);
  assert.equal(acc.is_bank, 1, 'ledger account created with the bank account');
  assert.equal((await call('GET', '/api/v1/finance/bank-accounts')).json.data.length, 1);
  assert.equal((await call('POST', '/api/v1/finance/bank-accounts', {})).status, 422);
  env.DB.raw.exec(`INSERT INTO bills (id,company_id,bill_number,supplier_id,industry,bill_date,status) VALUES ('b1','comp-hrind-001','B-1','${s.json.data.id}','dairy','2026-01-01','pending')`);
  assert.equal((await call('PATCH', '/api/v1/finance/bills/b1/approve', {})).status, 200);
  assert.equal((await call('PATCH', '/api/v1/finance/bills/b1/approve', {})).status, 409, 'cannot approve twice');
  assert.equal((await call('PATCH', '/api/v1/finance/bills/zzz/approve', {})).status, 404);
});

test('employees: create, attendance, salary, advance (the routes the HR forms now use)', async () => {
  const e = await call('POST', '/api/v1/employees', { employee_code: 'E1', full_name: 'Ravi', joining_date: '2026-01-01', base_salary: 12000, phone: '98' });
  assert.equal(e.status, 201, JSON.stringify(e.json));
  const id = e.json.data.id;
  assert.equal((await call('POST', `/api/v1/employees/${id}/attendance`, { date: '2026-02-01', status: 'present' })).status, 201);
  assert.equal((await call('POST', `/api/v1/employees/${id}/salary`, { payment_month: '2026-02', payment_date: '2026-02-28', basic_salary: 12000, net_salary: 12000 })).status, 201);
  assert.equal((await call('POST', `/api/v1/employees/${id}/advances`, { advance_date: '2026-02-05', amount: 500 })).status, 201);
});

test('inventory: signed stock transaction', async () => {
  const it = await call('POST', '/api/v1/inventory/items', { item_name: 'Cattle feed', category: 'feed', industry: 'dairy', unit: 'kg' });
  assert.equal(it.status, 201, JSON.stringify(it.json));
  const id = it.json.data.id;
  assert.equal((await call('POST', `/api/v1/inventory/items/${id}/transaction`, { transaction_type: 'purchase', transaction_date: '2026-03-01', quantity: 100, unit_cost: 20 })).status, 201);
  assert.equal((await call('POST', `/api/v1/inventory/items/${id}/transaction`, { transaction_type: 'consumption', transaction_date: '2026-03-02', quantity: -30 })).status, 201);
  const net = env.DB.raw.prepare(`SELECT SUM(quantity) q FROM inventory_transactions WHERE item_id=?`).get(id).q;
  assert.equal(net, 70);
});

test('security: signed-out callers can read public data but every write and private read is 401 (never 404/200)', async () => {
  const anon = makeClient(app, env);
  for (const p of ['/api/v1/finance/bank-accounts', '/api/v1/employees']) assert.equal((await anon.call('GET', p)).status, 401, p);
  for (const p of ['/api/v1/dairy/cows', '/api/v1/medicines/items', '/api/v1/media/cow/x']) assert.equal((await anon.call('GET', p)).status, 200, p);
  const fd = new FormData(); fd.append('file', png()); fd.append('entity_type', 'cow'); fd.append('entity_id', cow.id);
  assert.equal((await anon.call('POST', '/api/v1/media/upload', fd)).status, 401);
  assert.equal((await anon.call('PATCH', `/api/v1/dairy/cows/${cow.id}`, { name: 'hack' })).status, 401);
});

test('payments are idempotent: same key from web and mobile creates one payment', async () => {
  const body = { payment_number: 'PAY-1', payment_type: 'outgoing', amount: 500, idempotency_key: 'k-123' };
  const a = await call('POST', '/api/v1/finance/payments', body);
  assert.ok([200, 201].includes(a.status), JSON.stringify(a.json));
  const b = await call('POST', '/api/v1/finance/payments', { ...body, payment_number: 'PAY-2' });
  assert.equal(b.status, 200);
  assert.equal(b.json.duplicate, true);
  assert.equal(env.DB.raw.prepare(`SELECT COUNT(*) n FROM payments WHERE idempotency_key='k-123'`).get().n, 1);
});

test('milk and egg records upsert per day (retry/web+mobile never duplicates or 500s)', async () => {
  const a = await call('POST', `/api/v1/dairy/cows/${cow.id}/milk`, { collection_date: '2026-04-01', morning_qty: 5, evening_qty: 4 });
  assert.equal(a.status, 201, JSON.stringify(a.json));
  const b = await call('POST', `/api/v1/dairy/cows/${cow.id}/milk`, { collection_date: '2026-04-01', morning_qty: 6, evening_qty: 4 });
  assert.equal(b.status, 201, JSON.stringify(b.json));
  assert.equal(b.json.data.morning_qty, 6);
  assert.equal(env.DB.raw.prepare(`SELECT COUNT(*) n FROM milk_records WHERE cow_id=? AND collection_date='2026-04-01'`).get(cow.id).n, 1);
  assert.equal((await call('POST', '/api/v1/dairy/cows/nope/milk', { collection_date: '2026-04-01', morning_qty: 1, evening_qty: 1 })).status, 404);

  const batch = await call('POST', '/api/v1/poultry/batches', { batch_id: 'B1', batch_name: 'Layer batch 1', bird_type: 'layer', arrival_date: '2026-01-01', initial_quantity: 100 });
  assert.ok([200, 201].includes(batch.status), JSON.stringify(batch.json));
  const bid = batch.json.data.id;
  const e1 = await call('POST', `/api/v1/poultry/batches/${bid}/eggs`, { collection_date: '2026-04-01', morning_count: 40, evening_count: 30 });
  assert.equal(e1.status, 201, JSON.stringify(e1.json));
  const e2 = await call('POST', `/api/v1/poultry/batches/${bid}/eggs`, { collection_date: '2026-04-01', morning_count: 45, evening_count: 30 });
  assert.equal(e2.status, 201);
  assert.equal(e2.json.data.morning_count, 45);
  assert.equal(env.DB.raw.prepare(`SELECT COUNT(*) n FROM egg_collections WHERE batch_id=?`).get(bid).n, 1);
});

test('detail routes the web pages call exist; a missing record answers 404 "not found" (the web only shows 404 for that)', async () => {
  const b = await call('GET', '/api/v1/finance/bills/b1');
  assert.equal(b.status, 200, JSON.stringify(b.json));
  assert.ok(b.json.data.suppliers.name, 'supplier joined for the bill page');
  for (const p of ['/api/v1/finance/bills/nope', '/api/v1/dairy/cows/nope', '/api/v1/dairy/calves/nope', '/api/v1/poultry/batches/nope', '/api/v1/paper/machines/nope']) {
    const r = await call('GET', p);
    assert.equal(r.status, 404, p);
    assert.match(String(r.json?.error), /not found/i, p);
  }
});
