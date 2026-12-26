import { test, before } from 'node:test';
import assert from 'node:assert/strict';
import { makeD1, makeR2, migrate, seedAdmins, makeClient, TEST_ADMINS } from './harness.mjs';

let app, env, d1, a, pub;
before(async () => {
  d1 = makeD1(); migrate(d1);
  d1.raw.exec(`INSERT INTO users (id,email,password_hash,full_name) VALUES ('u1','o@x.in','x','Owner');
    INSERT INTO partners (id,company_id,user_id,name,email,role,capital_share,permissions,status,created_at,updated_at) VALUES ('p1','comp-hrind-001','u1','Owner','o@x.in','owner',100,'[]','active','2026-01-01','2026-01-01');
    INSERT INTO suppliers (id,company_id,name) VALUES ('s1','comp-hrind-001','Vet Supplies');
    INSERT INTO customers (id,company_id,name) VALUES ('cu1','comp-hrind-001','Milk Dairy Co');
    INSERT INTO bills (id,company_id,bill_number,supplier_id,industry,bill_date,total_amount,status) VALUES ('b1','comp-hrind-001','B-1','s1','dairy','2026-05-01',1000,'approved');
    INSERT INTO invoices (id,company_id,invoice_number,customer_id,industry,invoice_date,total_amount,status) VALUES ('i1','comp-hrind-001','I-1','cu1','dairy','2026-05-01',500,'approved');`);
  env = { DB: d1, STORAGE: makeR2(), COMPANY_ID: 'comp-hrind-001' };
  ({ default: app } = await import('../../.test-build/index.js'));
  await seedAdmins(d1, (await import('../../.test-build/lib/admin.js')).hashAdminPassword);
  pub = makeClient(app, env); a = makeClient(app, env);
  assert.equal((await a.login('Govardhan', TEST_ADMINS.Govardhan)).status, 200);
});
const P = '/api/v1/billing';

test('private to administrators', async () => {
  assert.equal((await pub.call('GET', `${P}/overview`)).status, 401);
  assert.equal((await pub.call('POST', `${P}/bill/b1/settle`, { amount: 1 })).status, 401);
});

test('partial payments, overpayment refused, reversal restores the balance', async () => {
  assert.equal((await a.call('POST', `${P}/bill/b1/settle`, { amount: 400, method: 'cash' })).json.data.status, 'partial');
  assert.equal((await a.call('POST', `${P}/bill/b1/settle`, { amount: 700 })).status, 422, 'more than the balance');
  const second = await a.call('POST', `${P}/bill/b1/settle`, { amount: 600, reference: 'UTR1' });
  assert.equal(second.json.data.status, 'paid');
  const list = (await a.call('GET', `${P}/bill/b1/settlements`)).json.data;
  assert.equal(list.length, 2);
  const rev = await a.call('POST', `${P}/settlements/${list.find((x) => x.amount === 600).id}/reverse`, { reason: 'Cheque bounced' });
  assert.deepEqual([rev.json.data.paid, rev.json.data.status, rev.json.data.balance], [400, 'partial', 600]);
  assert.equal((await a.call('POST', `${P}/settlements/${list[0].id}/reverse`, {})).status, 400, 'reason required');
});

test('overview separates whom we pay from who pays us', async () => {
  await a.call('POST', `${P}/invoice/i1/settle`, { amount: 200 });
  const t = (await a.call('GET', `${P}/overview`)).json.data;
  assert.deepEqual([t.totals.still_to_pay, t.totals.still_to_receive, t.totals.received], [600, 300, 200]);
  assert.equal(t.rows.find((r) => r.kind === 'bill').party, 'Vet Supplies');
  assert.equal(t.rows.find((r) => r.kind === 'invoice').direction, 'receivable');
});
