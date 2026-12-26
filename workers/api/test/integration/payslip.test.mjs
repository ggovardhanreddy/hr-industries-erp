import { test, before } from 'node:test';
import assert from 'node:assert/strict';
import { makeD1, makeR2, migrate, seedAdmins, makeClient, TEST_ADMINS } from './harness.mjs';

let app, env, d1, a;
before(async () => {
  d1 = makeD1(); migrate(d1);
  d1.raw.exec(`INSERT INTO users (id,email,password_hash,full_name) VALUES ('u1','o@x.in','x','Owner');
    INSERT INTO partners (id,company_id,user_id,name,email,role,capital_share,permissions,status,created_at,updated_at) VALUES ('p1','comp-hrind-001','u1','Owner','o@x.in','owner',100,'[]','active','2026-01-01','2026-01-01');`);
  env = { DB: d1, STORAGE: makeR2(), COMPANY_ID: 'comp-hrind-001' };
  ({ default: app } = await import('../../.test-build/index.js'));
  await seedAdmins(d1, (await import('../../.test-build/lib/admin.js')).hashAdminPassword);
  a = makeClient(app, env);
  assert.equal((await a.login('Lohitha', TEST_ADMINS.Lohitha)).status, 200);
});

test('payslip is computed from attendance; advance recovery is capped and explicit', async () => {
  const e = await a.call('POST', '/api/v1/employees', { employee_code: 'E1', full_name: 'Ravi', joining_date: '2026-01-01', base_salary: 3000, phone: '9999999999', salary_type: 'monthly' });
  assert.equal(e.status, 201); const id = e.json.data.id;
  // June 2026 has 30 days: 10 present, 2 half days, 3 absent -> 11 payable days at 100/day
  const ins = d1.raw.prepare(`INSERT INTO attendance (id,company_id,employee_id,date,status) VALUES (?,?,?,?,?)`);
  let day = 1;
  for (const [st, k] of [['present', 10], ['half_day', 2], ['absent', 3]]) for (let i = 0; i < k; i++) ins.run(crypto.randomUUID(), 'comp-hrind-001', id, `2026-06-${String(day++).padStart(2, '0')}`, st);
  d1.raw.prepare(`INSERT INTO salary_advances (id,company_id,employee_id,advance_date,amount) VALUES ('a1','comp-hrind-001',?,'2026-05-20',500)`).run(id);
  const r = (await a.call('GET', `/api/v1/employees/${id}/payslip?month=2026-06`)).json.data;
  assert.deepEqual([r.payable_days, r.daily_rate, r.credit.earned_salary, r.debit.advance_recovery, r.net_pay, r.advance_outstanding], [11, 100, 1100, 0, 1100, 500]);
  const r2 = (await a.call('GET', `/api/v1/employees/${id}/payslip?month=2026-06&advance_deduct=9999`)).json.data;
  assert.deepEqual([r2.debit.advance_recovery, r2.net_pay], [500, 600], 'capped at the outstanding advance');
  assert.equal((await a.call('GET', `/api/v1/employees/${id}/payslip?month=June`)).status, 400);
});
