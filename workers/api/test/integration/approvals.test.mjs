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
  assert.equal((await a.login('Govardhan', TEST_ADMINS.Govardhan)).status, 200);
});
const P = '/api/v1/approval-items';

test('public cannot read or write approvals', async () => {
  assert.equal((await pub.call('GET', P)).status, 401);
  assert.equal((await pub.call('POST', P, { title: 'x' })).status, 401);
});

test('full lifecycle: create, edit draft, submit, approve, history; invalid moves are refused', async () => {
  const id = (await a.call('POST', P, { title: 'Buy medicine', approval_type: 'purchase', module: 'medicines', amount: 5000 })).json.data.id;
  assert.equal((await a.call('PUT', `${P}/${id}`, { title: 'Buy medicines', amount: 5500 })).status, 200);
  assert.equal((await a.call('POST', `${P}/${id}/approve`, {})).status, 409, 'cannot approve a draft');
  assert.equal((await a.call('POST', `${P}/${id}/submit`, {})).status, 200);
  assert.equal((await a.call('PUT', `${P}/${id}`, { title: 'late edit' })).status, 409, 'submitted is locked');
  assert.equal((await a.call('POST', `${P}/${id}/approve`, { remarks: 'ok' })).status, 200);
  assert.equal((await a.call('POST', `${P}/${id}/cancel`, {})).status, 409, 'approved is final');
  const d = (await a.call('GET', `${P}/${id}`)).json.data;
  assert.equal(d.status, 'approved'); assert.equal(d.approver, 'Govardhan'); assert.equal(d.title, 'Buy medicines'); assert.equal(d.amount, 5500);
  assert.deepEqual(d.history.map((h) => h.action), ['created', 'edited', 'submit', 'approve']);
});

test('reject needs remarks; cancel works; filters and search', async () => {
  const mk = async (t) => (await a.call('POST', P, { title: t })).json.data.id;
  const r = await mk('Reject me'); await a.call('POST', `${P}/${r}/submit`, {});
  assert.equal((await a.call('POST', `${P}/${r}/reject`, {})).status, 400);
  assert.equal((await a.call('POST', `${P}/${r}/reject`, { remarks: 'too costly' })).status, 200);
  const c = await mk('Cancel me');
  assert.equal((await a.call('POST', `${P}/${c}/cancel`, { remarks: 'not needed' })).status, 200);
  assert.equal((await a.call('GET', `${P}?status=rejected`)).json.data.length, 1);
  assert.equal((await a.call('GET', `${P}?q=Cancel`)).json.data[0].status, 'cancelled');
});
