// Audit probe: exercises real endpoints against a fresh in-memory DB and prints PASS/FAIL per probe. Not part of npm test.
import { makeD1, makeR2, migrate, seedAdmins, makeClient, TEST_ADMINS } from '../integration/harness.mjs';
const d1 = makeD1(); migrate(d1);
d1.raw.exec(`INSERT INTO users (id,email,password_hash,full_name) VALUES ('u1','o@x.in','x','Owner');
 INSERT INTO partners (id,company_id,user_id,name,email,role,capital_share,permissions,status,created_at,updated_at) VALUES ('p1','comp-hrind-001','u1','Owner','o@x.in','owner',100,'[]','active','2026-01-01','2026-01-01');
 INSERT INTO suppliers (id,company_id,name) VALUES ('s1','comp-hrind-001','Vet Co');`);
const env = { DB: d1, STORAGE: makeR2(), COMPANY_ID: 'comp-hrind-001' };
const { default: app } = await import('../../.test-build/index.js');
await seedAdmins(d1, (await import('../../.test-build/lib/admin.js')).hashAdminPassword);
const a = makeClient(app, env), pub = makeClient(app, env);
await a.login('Hemanth', TEST_ADMINS.Hemanth);
const out = [];
const P = (name, ok, note = '') => { out.push(`${ok ? 'PASS' : 'FAIL'}  ${name}${note ? '  -> ' + note : ''}`); };
const call = async (...x) => { const r = await a.call(...x); return r; };
const short = (r) => `${r.status} ${JSON.stringify(r.json?.error ?? r.json?.data ?? '').slice(0, 160)}`;

// medicine
let r = await call('POST', '/api/v1/medicines/items', { name: 'Oxytet', unit: 'ml', category: 'antibiotic', dosage_form: 'Injection', brand_name: 'Terramycin', reorder_level: 20 });
P('medicine: create item', r.status === 201, short(r)); const mid = r.json?.data?.id;
r = await call('POST', '/api/v1/medicines/items', { name: 'Oxytet', unit: 'ml' }); P('medicine: duplicate name rejected', r.status === 409 || r.status === 400, short(r));
r = await call('POST', '/api/v1/medicines/batches', { medicine_id: mid, batch_number: 'B1', purchase_date: '2026-01-01', expiry_date: '2025-12-01', quantity: 50 });
P('medicine: batch with past expiry rejected', r.status >= 400, 'status ' + r.status);
r = await call('POST', '/api/v1/medicines/batches', { medicine_id: mid, batch_number: 'B2', purchase_date: '2026-01-01', expiry_date: '2027-12-01', quantity: 100 }); P('medicine: add batch (stock +)', r.status === 201, short(r));
r = await call('POST', '/api/v1/dairy/cows', { cow_id: 'C1', name: 'Cow1', shed: 'HR' }); const cow = r.json?.data?.id;
r = await call('POST', '/api/v1/medicines/prescriptions', { entity_type: 'cow', entity_id: cow, prescription_date: '2026-02-01', vet_name: 'Dr X', items: [{ medicine_id: mid, dose_amount: 10, dose_unit: 'ml' }] });
P('medicine: create prescription (no stock deduction)', r.status === 201 && d1.raw.prepare(`SELECT current_stock s FROM medicine_items WHERE id=?`).get(mid).s === 100, short(r));
const pitem = d1.raw.prepare(`SELECT id FROM prescription_items LIMIT 1`).get()?.id;
const adm = { prescription_item_id: pitem, medicine_id: mid, entity_type: 'cow', entity_id: cow, quantity_used: 10 };
r = await call('POST', '/api/v1/medicines/administrations', adm); P('medicine: confirmed administration deducts stock', r.status === 201 && d1.raw.prepare(`SELECT current_stock s FROM medicine_items WHERE id=?`).get(mid).s === 90, short(r));
const before = d1.raw.prepare(`SELECT COUNT(*) n FROM medicine_administrations`).get().n;
r = await call('POST', '/api/v1/medicines/administrations', adm); const after = d1.raw.prepare(`SELECT COUNT(*) n FROM medicine_administrations`).get().n;
P('medicine: double-submit does not double deduct (idempotency)', after === before, `administrations ${before}->${after}; stock now ${d1.raw.prepare(`SELECT current_stock s FROM medicine_items WHERE id=?`).get(mid).s}`);
r = await call('POST', '/api/v1/medicines/administrations', { ...adm, quantity_used: 9999 }); P('medicine: cannot administer more than stock', r.status >= 400, 'status ' + r.status);
const batchRem = d1.raw.prepare(`SELECT remaining_qty q FROM medicine_batches WHERE batch_number='B2'`).get().q; P('medicine: batch remaining reduced on administration (FEFO/batch ledger)', batchRem === 90, `remaining ${batchRem}`);
r = await call('GET', `/api/v1/medicines/items/${mid}`); P('medicine: detail includes batches', !!r.json?.data?.batches, short(r).slice(0, 80));
r = await call('GET', '/api/v1/medicines/items'); P('medicine: list exposes total received / used / available_stock', r.json?.data?.[0]?.total_received !== undefined, 'fields: ' + Object.keys(r.json?.data?.[0] ?? {}).join(',').slice(0, 200));
for (const [n, p] of [['stock ledger endpoint', `/api/v1/medicines/items/${mid}/ledger`], ['adjustments/wastage', `/api/v1/medicines/adjustments`]]) { r = await call('GET', p); P(`medicine: ${n}`, r.status === 200, 'status ' + r.status); }
// feed
r = await call('POST', '/api/v1/feed/items', { name: 'Cattle feed', category: 'cattle_feed', unit: 'kg' }); P('feed: create item', r.status === 201, short(r)); const fid = r.json?.data?.id;
r = await call('POST', '/api/v1/feed/transactions', { feed_item_id: fid, transaction_type: 'purchase', transaction_date: '2026-02-01', quantity: 500 }); P('feed: purchase adds stock', r.status === 201, short(r));
r = await call('POST', '/api/v1/feed/distribution', { feed_item_id: fid, entity_type: 'shed', entity_id: 'HR', distribution_date: '2026-02-02', quantity: 100 }); P('feed: distribute to Shed HR', r.status === 201, short(r));
r = await call('GET', '/api/v1/feed/summary'); P('feed: stock tracked separately per shed (HR/LR)', JSON.stringify(r.json).includes('"HR"') && JSON.stringify(r.json).includes('LR'), short(r).slice(0, 120));
// milk + sales
r = await call('GET', '/api/v1/sales/availability'); P('milk sales: availability endpoint', r.status === 200, short(r).slice(0, 100));
// closing
r = await call('POST', '/api/v1/closing/2026-02-02/close', {}); P('closing: cannot close without review (manual completion)', r.status >= 400, short(r));
r = await call('POST', '/api/v1/closing/2026-02-02/review', {}); P('closing: review step', r.status === 200, short(r));
r = await call('POST', '/api/v1/closing/2026-02-02/close', {}); P('closing: administrator finalises', r.status === 200, short(r));
r = await call('POST', '/api/v1/dung/collections', { collection_date: '2026-02-02', source_type: 'shed', source_id: 'HR', quantity: 10 }); P('closed day: new entries blocked after finalisation', r.status >= 400, 'status ' + r.status + ' (dung collection accepted on a closed day if 201)');
// employees
r = await call('POST', '/api/v1/employees', { employee_code: 'E1', full_name: 'Ravi', joining_date: '2026-01-01', base_salary: 3000, phone: '9' }); const eid = r.json?.data?.id; P('employees: create', r.status === 201, short(r));
const sal = { payment_month: '2026-02', payment_date: '2026-02-28', basic_salary: 3000, allowances: 0, deductions: 0, advance_deducted: 0, net_salary: 3000, status: 'paid' };
r = await call('POST', `/api/v1/employees/${eid}/salary`, sal); P('payroll: record salary', r.status === 201, short(r));
r = await call('POST', `/api/v1/employees/${eid}/salary`, sal); P('payroll: duplicate month payment blocked', r.status >= 400, 'status ' + r.status);
r = await call('POST', `/api/v1/employees/${eid}/advances`, { advance_date: '2026-02-05', amount: 500 }); P('payroll: advance', r.status === 201, short(r));
// approvals / billing / docs verified in suite
// poultry / paper
r = await call('POST', '/api/v1/poultry/batches', { batch_id: 'PB1', batch_name: 'Batch 1', arrival_date: '2026-02-01', initial_quantity: 100 }); P('poultry: create batch', r.status === 201, short(r));
r = await call('POST', '/api/v1/paper/machines', { machine_id: 'M1', machine_name: 'Machine 1' }); P('paper: create machine', r.status === 201, short(r));
// purchasing
r = await call('POST', '/api/v1/purchasing/orders', { supplier_id: 's1', order_date: '2026-02-01', lines: [] }); P('purchasing: create PO route exists', r.status !== 404, short(r));
// permissions
for (const p of ['/api/v1/employees', '/api/v1/documents', '/api/v1/finance/bills', '/api/v1/backups', '/api/v1/sales']) { r = await pub.call('GET', p); P(`security: public blocked from ${p}`, r.status === 401, 'status ' + r.status); }
r = await pub.call('GET', '/api/v1/medicines/items'); P('security: public can read medicines (by design)', r.status === 200);
r = await pub.call('GET', '/api/v1/dairy/cows'); P('security: public cow list has no financial fields (purchase_price)', !JSON.stringify(r.json).includes('purchase_price'), 'purchase_price exposed publicly if FAIL');
console.log(out.join('\n'));
