import { test, before } from 'node:test';
import assert from 'node:assert/strict';
import { makeD1, makeR2, migrate, seedAdmins, makeClient, TEST_ADMINS } from './harness.mjs';

let app, env, d1, a, pub, emp, cow;
before(async () => {
  d1 = makeD1(); migrate(d1);
  d1.raw.exec(`INSERT INTO users (id,email,password_hash,full_name) VALUES ('u1','o@x.in','x','Owner');
    INSERT INTO partners (id,company_id,user_id,name,email,role,capital_share,permissions,status,created_at,updated_at) VALUES ('p1','comp-hrind-001','u1','Owner','o@x.in','owner',100,'[]','active','2026-01-01','2026-01-01');`);
  env = { DB: d1, STORAGE: makeR2(), COMPANY_ID: 'comp-hrind-001' };
  ({ default: app } = await import('../../.test-build/index.js'));
  await seedAdmins(d1, (await import('../../.test-build/lib/admin.js')).hashAdminPassword);
  pub = makeClient(app, env); a = makeClient(app, env);
  await a.login('Govardhan', TEST_ADMINS.Govardhan);
  cow = (await a.call('POST', '/api/v1/dairy/cows', { cow_id: 'D1', name: 'd', shed: 'HR' })).json.data.id;
  emp = (await a.call('POST', '/api/v1/employees', { employee_code: 'E1', full_name: 'Ravi', joining_date: '2026-01-01', base_salary: 12000 })).json.data.id;
});
const one = (sql, ...p) => d1.raw.prepare(sql).get(...p);

test('a closed day refuses new records dated that day until it is reopened', async () => {
  const day = '2026-05-10';
  assert.equal((await a.call('POST', `/api/v1/closing/${day}/close`, { override_reason: 'test close' })).status, 200);
  const milk = { collection_date: day, morning_qty: 5, evening_qty: 4 };
  const MILK = `/api/v1/dairy/cows/${cow}/milk`;
  const blocked = await a.call('POST', MILK, milk);
  assert.equal(blocked.status, 423); assert.equal(blocked.json.code, 'day_closed');
  const other = await a.call('POST', MILK, { ...milk, collection_date: '2026-05-11' });
  assert.equal(other.status, 201);
  assert.equal((await a.call('POST', `/api/v1/closing/${day}/reopen`, { reason: 'late entry' })).status, 200);
  assert.equal((await a.call('POST', MILK, milk)).status, 201);
});

test('paid salary recovers advances oldest-first; overdraw and bad net are refused; cancel reverses', async () => {
  await a.call('POST', `/api/v1/employees/${emp}/advances`, { advance_date: '2026-01-05', amount: 1000, reason: 'a1' });
  await a.call('POST', `/api/v1/employees/${emp}/advances`, { advance_date: '2026-02-05', amount: 500, reason: 'a2' });
  const sal = (month, adv, net, status = 'paid') => a.call('POST', `/api/v1/employees/${emp}/salary`, { payment_month: month, payment_date: `${month}-28`, basic_salary: 12000, advance_deducted: adv, net_salary: net, status });
  assert.equal((await sal('2026-03', 0, 5)).json.code, 'net_mismatch');
  assert.equal((await sal('2026-03', 5000, 7000)).json.code, 'advance_exceeds_balance');
  const draft = await sal('2026-03', 1200, 10800, 'draft'); assert.equal(draft.status, 201);
  assert.equal(one(`SELECT SUM(recovered_amount) r FROM salary_advances WHERE employee_id=?`, emp).r, 0, 'a draft recovers nothing');
  const paid = await a.call('PATCH', `/api/v1/employees/salary/${draft.json.data.id}`, { status: 'paid' });
  assert.equal(paid.status, 200);
  const advs = d1.raw.prepare(`SELECT amount, recovered_amount r, status FROM salary_advances WHERE employee_id=? ORDER BY advance_date`).all(emp);
  assert.deepEqual(advs.map(x => [x.r, x.status]), [[1000, 'fully_recovered'], [200, 'active']]);
  const cancel = await a.call('PATCH', `/api/v1/employees/salary/${draft.json.data.id}`, { status: 'cancelled' });
  assert.equal(cancel.status, 200);
  assert.deepEqual(d1.raw.prepare(`SELECT recovered_amount r, status FROM salary_advances WHERE employee_id=? ORDER BY advance_date`).all(emp).map(x => [x.r, x.status]), [[0, 'active'], [0, 'active']]);
});
