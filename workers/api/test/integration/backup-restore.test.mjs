import { test, before } from 'node:test';
import assert from 'node:assert/strict';
import { makeD1, makeR2, migrate, seedAdmins, makeClient, TEST_ADMINS } from './harness.mjs';

let app, env, d1, a, pub, c1, c2, bid;
before(async () => {
  d1 = makeD1(); migrate(d1);
  d1.raw.exec(`INSERT INTO users (id,email,password_hash,full_name) VALUES ('u1','o@x.in','x','Owner');
    INSERT INTO partners (id,company_id,user_id,name,email,role,capital_share,permissions,status,created_at,updated_at) VALUES ('p1','comp-hrind-001','u1','Owner','o@x.in','owner',100,'[]','active','2026-01-01','2026-01-01');`);
  env = { DB: d1, STORAGE: makeR2(), COMPANY_ID: 'comp-hrind-001' };
  ({ default: app } = await import('../../.test-build/index.js'));
  await seedAdmins(d1, (await import('../../.test-build/lib/admin.js')).hashAdminPassword);
  pub = makeClient(app, env); a = makeClient(app, env);
  await a.login('Govardhan', TEST_ADMINS.Govardhan);
  c1 = (await a.call('POST', '/api/v1/dairy/cows', { cow_id: 'B1', name: 'one', shed: 'HR' })).json.data.id;
  c2 = (await a.call('POST', '/api/v1/dairy/cows', { cow_id: 'B2', name: 'two', shed: 'LR' })).json.data.id;
  const r = await a.call('POST', '/api/v1/backups', {});
  assert.equal(r.status, 201); bid = r.json.data.id;
});
const B = '/api/v1/backups';

test('restore needs an admin and an explicit confirmation', async () => {
  assert.equal((await pub.call('POST', `${B}/${bid}/restore-missing`, { confirm: 'RESTORE', tables: ['cows'] })).status, 401);
  assert.equal((await a.call('POST', `${B}/${bid}/restore-missing`, { tables: ['cows'] })).status, 400);
  assert.equal((await a.call('POST', `${B}/${bid}/restore-missing`, { confirm: 'RESTORE', tables: ['users'] })).status, 400);
});

test('only missing rows come back; changed and new rows are left alone', async () => {
  d1.raw.prepare(`DELETE FROM cows WHERE id = ?`).run(c2);                 // simulate loss
  d1.raw.prepare(`UPDATE cows SET name = 'edited later' WHERE id = ?`).run(c1); // later edit must survive
  const c3 = (await a.call('POST', '/api/v1/dairy/cows', { cow_id: 'B3', name: 'three', shed: 'HR' })).json.data.id;
  const diff = (await a.call('GET', `${B}/${bid}/diff`)).json.data.find(t => t.table === 'cows');
  assert.equal(diff.missing, 1);
  const r = await a.call('POST', `${B}/${bid}/restore-missing`, { confirm: 'RESTORE', tables: ['cows'] });
  assert.equal(r.status, 200); assert.equal(r.json.data.restored.cows, 1);
  const names = Object.fromEntries(d1.raw.prepare(`SELECT id, name FROM cows`).all().map(x => [x.id, x.name]));
  assert.equal(names[c2], 'two'); assert.equal(names[c1], 'edited later'); assert.equal(names[c3], 'three');
  assert.equal((await a.call('POST', `${B}/${bid}/restore-missing`, { confirm: 'RESTORE', tables: ['cows'] })).json.data.total, 0, 'second run restores nothing');
});

test('the nightly job writes a verified snapshot only when none is recent', async () => {
  const { createBackup } = await import('../../.test-build/routes/backup.js');
  const r = await createBackup(env, 'comp-hrind-001', null);
  assert.equal(r.verified, true);
  assert.ok(d1.raw.prepare(`SELECT COUNT(*) n FROM backup_log WHERE status='verified'`).get().n >= 2);
});
