// Shed management: two sheds only (HR = Shed A, LR = Shed B), required on create, legacy rows never guessed, transfers recorded.
import { test, before } from 'node:test';
import assert from 'node:assert/strict';
import { makeD1, makeR2, migrate, seedAdmins, makeClient, TEST_ADMINS } from './harness.mjs';

let app, env, d1, a, pub;
before(async () => {
  d1 = makeD1(); migrate(d1);
  d1.raw.exec(`INSERT INTO users (id,email,password_hash,full_name) VALUES ('u1','o@x.in','x','Owner');
    INSERT INTO partners (id,company_id,user_id,name,email,role,capital_share,permissions,status,created_at,updated_at) VALUES ('p1','comp-hrind-001','u1','Owner','o@x.in','owner',100,'[]','active','2026-01-01','2026-01-01');
    INSERT INTO cows (id,company_id,cow_id,name,shed,created_at,updated_at) VALUES ('legacy1','comp-hrind-001','OLD-1','Old cow','Shed 7','2025-01-01','2025-01-01');`);
  env = { DB: d1, STORAGE: makeR2(), COMPANY_ID: 'comp-hrind-001' };
  ({ default: app } = await import('../../.test-build/index.js'));
  await seedAdmins(d1, (await import('../../.test-build/lib/admin.js')).hashAdminPassword);
  pub = makeClient(app, env); a = makeClient(app, env);
  assert.equal((await a.login('Hemanth', TEST_ADMINS.Hemanth)).status, 200);
});

test('shed is required and limited to HR / LR when adding a cow', async () => {
  assert.equal((await a.call('POST', '/api/v1/dairy/cows', { cow_id: 'N1', name: 'n' })).status, 400);
  assert.equal((await a.call('POST', '/api/v1/dairy/cows', { cow_id: 'N1', name: 'n', shed: 'C' })).status, 400);
  assert.equal((await a.call('POST', '/api/v1/dairy/cows', { cow_id: 'N1', name: 'n', shed: 'HR' })).status, 201);
  assert.equal((await a.call('POST', '/api/v1/dairy/cows', { cow_id: 'N2', name: 'm', shed: 'LR' })).status, 201);
});

test('summary counts per shed and never guesses legacy values', async () => {
  const s = (await pub.call('GET', '/api/v1/dairy/cows-shed-summary')).json.data;
  assert.deepEqual([s.HR, s.LR, s.UNASSIGNED, s.total], [1, 1, 1, 3]);
  assert.equal(d1.raw.prepare(`SELECT shed FROM cows WHERE id='legacy1'`).get().shed, 'Shed 7', 'legacy row untouched');
});

test('transfer: admin only, records history, assigns legacy cows', async () => {
  assert.equal((await pub.call('POST', '/api/v1/dairy/cows/legacy1/transfer-shed', { new_shed: 'LR' })).status, 401);
  assert.equal((await a.call('POST', '/api/v1/dairy/cows/legacy1/transfer-shed', { new_shed: 'X' })).status, 400);
  const r = await a.call('POST', '/api/v1/dairy/cows/legacy1/transfer-shed', { new_shed: 'LR', reason: 'Verified on site' });
  assert.equal(r.status, 200);
  assert.equal((await a.call('POST', '/api/v1/dairy/cows/legacy1/transfer-shed', { new_shed: 'LR' })).status, 409);
  assert.equal((await a.call('POST', '/api/v1/dairy/cows/legacy1/transfer-shed', { new_shed: 'HR', reason: 'Moved' })).status, 200);
  const h = (await pub.call('GET', '/api/v1/dairy/cows/legacy1/shed-history')).json.data;
  assert.equal(h.length, 2);
  assert.equal(h[0].previous_shed, 'LR'); assert.equal(h[0].new_shed, 'HR'); assert.equal(h[0].admin_name, 'Hemanth');
  assert.equal(h[1].previous_shed, null);
  assert.equal((await pub.call('GET', '/api/v1/dairy/cows?shed=HR')).json.data.length, 2);
});
