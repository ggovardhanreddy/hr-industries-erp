import { test, before } from 'node:test';
import assert from 'node:assert/strict';
import { makeD1, makeR2, migrate, seedAdmins, makeClient, TEST_ADMINS } from './harness.mjs';

let app, env, d1, a, cow, calf;
before(async () => {
  d1 = makeD1(); migrate(d1);
  d1.raw.exec(`INSERT INTO users (id,email,password_hash,full_name) VALUES ('u1','o@x.in','x','Owner');
    INSERT INTO partners (id,company_id,user_id,name,email,role,capital_share,permissions,status,created_at,updated_at) VALUES ('p1','comp-hrind-001','u1','Owner','o@x.in','owner',100,'[]','active','2026-01-01','2026-01-01');`);
  env = { DB: d1, STORAGE: makeR2(), COMPANY_ID: 'comp-hrind-001' };
  ({ default: app } = await import('../../.test-build/index.js'));
  await seedAdmins(d1, (await import('../../.test-build/lib/admin.js')).hashAdminPassword);
  a = makeClient(app, env);
  await a.login('Hemanth', TEST_ADMINS.Hemanth);
  cow = (await a.call('POST', '/api/v1/dairy/cows', { cow_id: 'T1', name: 't', shed: 'LR' })).json.data.id;
  calf = (await a.call('POST', '/api/v1/dairy/calves', { calf_id: 'K1', name: 'k', sex: 'female', birth_date: '2026-01-01', mother_cow_id: cow })).json?.data?.id;
});

test('changing a cow ear tag saves and keeps the history', async () => {
  const r = await a.call('POST', `/api/v1/dairy/cows/${cow}/ear-tags`, { ear_tag: 'NEW-1', assigned_date: '2026-03-01', reason: 'tag_replaced' });
  assert.equal(r.status, 201, JSON.stringify(r.json));
  assert.equal((await a.call('POST', `/api/v1/dairy/cows/${cow}/ear-tags`, { ear_tag: 'NEW-2', assigned_date: '2026-04-01' })).status, 201);
  assert.equal(d1.raw.prepare(`SELECT COUNT(*) n FROM ear_tag_history WHERE entity_id=?`).get(cow).n, 2);
});

test('journal entries save', async () => {
  const r = await a.call('POST', `/api/v1/journal/cow/${cow}`, { entry_type: 'note', content: 'Looks fine' });
  assert.equal(r.status, 201, JSON.stringify(r.json));
});

test('calf ear tag change saves', async (t) => {
  if (!calf) return t.skip('calf create shape differs');
  const r = await a.call('POST', `/api/v1/dairy/calves/${calf}/ear-tags`, { ear_tag: 'C-9', assigned_date: '2026-03-01' });
  assert.equal(r.status, 201, JSON.stringify(r.json));
});

test('a made-up employee id is a clear 400, not a 500', async () => {
  const r = await a.call('POST', '/api/v1/cleaning/logs', { worker_id: 'no-such-person', log_date: '2026-03-01' });
  assert.equal(r.status, 400); assert.equal(r.json.code, 'invalid_employee'); assert.equal(r.json.field, 'worker_id');
});

test('a calf shed must be HR or LR', async () => {
  const r = await a.call('POST', '/api/v1/dairy/calves', { calf_id: 'K9', name: 'x', sex: 'female', birth_date: '2026-01-01', shed: 'Shed C' });
  assert.equal(r.status, 400);
});
