import { test, before } from 'node:test';
import assert from 'node:assert/strict';
import { makeD1, makeR2, migrate, seedAdmins, makeClient, TEST_ADMINS } from './harness.mjs';

let app, env, d1, a, pub, r2;
before(async () => {
  d1 = makeD1(); migrate(d1); r2 = makeR2();
  d1.raw.exec(`INSERT INTO users (id,email,password_hash,full_name) VALUES ('u1','o@x.in','x','Owner');
    INSERT INTO partners (id,company_id,user_id,name,email,role,capital_share,permissions,status,created_at,updated_at) VALUES ('p1','comp-hrind-001','u1','Owner','o@x.in','owner',100,'[]','active','2026-01-01','2026-01-01');`);
  env = { DB: d1, STORAGE: r2, COMPANY_ID: 'comp-hrind-001' };
  ({ default: app } = await import('../../.test-build/index.js'));
  await seedAdmins(d1, (await import('../../.test-build/lib/admin.js')).hashAdminPassword);
  pub = makeClient(app, env); a = makeClient(app, env);
  assert.equal((await a.login('Hemanth', TEST_ADMINS.Hemanth)).status, 200);
});
const P = '/api/v1/documents';
const up = (name, type, text, extra = {}) => { const fd = new FormData(); fd.append('file', new File([text], name, { type })); fd.append('document_type', 'invoice'); for (const [k, v] of Object.entries(extra)) fd.append(k, v); return fd; };

test('documents are private; upload, download, replace keeps old version, archive keeps the file', async () => {
  assert.equal((await pub.call('GET', P)).status, 401);
  assert.equal((await pub.call('GET', `${P}/x/download`)).status, 401);
  const u = await a.call('POST', `${P}/upload`, up('bill.pdf', 'application/pdf', 'v1-bytes', { description: 'May bill' }));
  assert.equal(u.status, 201); const id = u.json.data.id;
  assert.equal((await a.call('POST', `${P}/upload`, up('x.exe', 'application/x-msdownload', 'MZ'))).status, 415);
  const dl = await a.call('GET', `${P}/${id}/download?inline=1`);
  assert.equal(dl.status, 200); assert.equal(await dl.res.text(), 'v1-bytes'); assert.match(dl.res.headers.get('content-disposition'), /inline/);
  assert.equal((await a.call('POST', `${P}/${id}/replace`, up('bill2.pdf', 'application/pdf', 'v2-bytes'))).json.data.version, 2);
  assert.equal(await (await a.call('GET', `${P}/${id}/download`)).res.text(), 'v2-bytes');
  assert.equal(await (await a.call('GET', `${P}/${id}/download?version=1`)).res.text(), 'v1-bytes', 'old file kept');
  assert.equal((await a.call('DELETE', `${P}/${id}`)).status, 200);
  assert.equal((await a.call('GET', P)).json.data.length, 0);
  assert.equal((await a.call('GET', `${P}?archived=true`)).json.data.length, 1);
  assert.equal(await (await a.call('GET', `${P}/${id}/download`)).res.text(), 'v2-bytes', 'archive never deletes the file');
  assert.equal((await a.call('POST', `${P}/${id}/restore`)).status, 200);
  assert.equal((await a.call('GET', P)).json.data.length, 1);
});
