// Security tests for the administrator access model. Real Hono app + real migrations on SQLite.
import { test, before } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { makeD1, makeR2, migrate, seedAdmins, makeClient, TEST_ADMINS } from './harness.mjs';

let app, env, d1, pub, A;           // pub = anonymous client, A = per-admin client factory
const mk = () => makeClient(app, env);

before(async () => {
  d1 = makeD1();
  assert.deepEqual(migrate(d1), [], 'all migrations (incl. 0012) apply cleanly');
  d1.raw.exec(`INSERT INTO users (id,email,password_hash,full_name) VALUES ('u1','o@x.in','x','Owner');
    INSERT INTO partners (id,company_id,user_id,name,email,role,capital_share,permissions,status,created_at,updated_at)
      VALUES ('p1','comp-hrind-001','u1','Owner','o@x.in','owner',100,'[]','active','2026-01-01','2026-01-01');`);
  env = { DB: d1, STORAGE: makeR2() };
  ({ default: app } = await import('../../.test-build/index.js'));
  await seedAdmins(d1, (await import('../../.test-build/lib/admin.js')).hashAdminPassword);
  pub = mk();
});

const PNG = Uint8Array.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0]);

test('TEST 1: public user can read permitted data without logging in', async () => {
  for (const p of ['/api/v1/dairy/cows', '/api/v1/medicines/items', '/api/v1/feed/items', '/api/v1/health/dashboard', '/api/v1/auth/me']) {
    const r = await pub.call('GET', p);
    assert.equal(r.status, 200, `${p} -> ${r.status} ${JSON.stringify(r.json)}`);
  }
  assert.equal((await pub.call('GET', '/api/v1/auth/me')).json.data.admin, null);
});

test('TEST 1b: sensitive modules are NOT public (employees, finance, documents, partners, dashboard, backups, audit log)', async () => {
  for (const p of ['/api/v1/employees', '/api/v1/finance/bills', '/api/v1/finance/payments', '/api/v1/documents', '/api/v1/partners', '/api/v1/dashboard/summary', '/api/v1/backups', '/api/v1/auth/audit-log', '/api/v1/sales', '/api/v1/notifications', '/api/v1/purchasing/suppliers']) {
    const r = await pub.call('GET', p);
    assert.equal(r.status, 401, `${p} must require admin, got ${r.status}`);
    assert.equal(r.json.code, 'admin_required');
  }
});

test('public search never returns employees or documents', async () => {
  const a = mk(); await a.login('Hemanth', TEST_ADMINS.Hemanth);
  await a.call('POST', '/api/v1/employees', { employee_code: 'E1', full_name: 'Secret Person', joining_date: '2026-01-01', base_salary: 1000, phone: '98' });
  const r = await pub.call('GET', '/api/v1/search?q=Secret');
  assert.equal(r.status, 200);
  assert.equal(r.json.data.filter((h) => h.type === 'Employee').length, 0);
});

test('TEST 3/8: every mutation verb is refused (401) without a session — direct API calls', async () => {
  const targets = [
    ['POST', '/api/v1/dairy/cows', { cow_id: 'X', name: 'x' }],
    ['PATCH', '/api/v1/dairy/cows/abc', { name: 'x' }],
    ['PUT', '/api/v1/dairy/cows/abc', { name: 'x' }],
    ['DELETE', '/api/v1/dairy/cows/abc'],
    ['POST', '/api/v1/dairy/cows/abc/restore'],
    ['POST', '/api/v1/medicines/items', { name: 'x' }],
    ['DELETE', '/api/v1/medicines/items/abc'],
    ['POST', '/api/v1/finance/payments', { amount: 1 }],
    ['PATCH', '/api/v1/finance/bills/abc/approve', {}],
    ['POST', '/api/v1/employees', { full_name: 'x' }],
    ['DELETE', '/api/v1/employees/abc'],
    ['DELETE', '/api/v1/documents/abc'],
    ['POST', '/api/v1/inventory/items/abc/transaction', { quantity: 1 }],
    ['DELETE', '/api/v1/media/abc'],
    ['POST', '/api/v1/backups', {}],
    ['POST', '/api/v1/tasks', { title: 'x' }],
    ['POST', '/api/v1/poultry/batches', {}],
    ['POST', '/api/v1/paper/machines', {}],
    ['POST', '/api/v1/auth/change-password', { current_password: 'a', new_password: 'bbbbbbbbbbbbbb' }],
  ];
  for (const [m, p, b] of targets) {
    const r = await pub.call(m, p, b);
    assert.equal(r.status, 401, `${m} ${p} should be 401 without a session, got ${r.status}`);
  }
  const fd = new FormData(); fd.append('file', new File([PNG], 'a.png', { type: 'image/png' })); fd.append('entity_type', 'cow'); fd.append('entity_id', 'x');
  assert.equal((await pub.call('POST', '/api/v1/media/upload', fd)).status, 401, 'upload requires admin');
  // an unknown mutation route must not leak a 404 to anonymous callers either (default deny)
  assert.equal((await pub.call('POST', '/api/v1/no-such-module', {})).status, 401);
  assert.equal(d1.raw.prepare(`SELECT COUNT(*) n FROM cows`).get().n, 0, 'nothing was written');
});

test('forged / garbage credentials are rejected', async () => {
  for (const h of [{ authorization: 'Bearer not-a-real-token-not-a-real-token' }, { cookie: 'hrg_admin=forgedforgedforgedforgedforged' }]) {
    const r = await pub.call('POST', '/api/v1/dairy/cows', { cow_id: 'F', name: 'f' }, h);
    assert.equal(r.status, 401);
  }
  // the old JWT login/bypass is gone
  const old = await pub.call('POST', '/api/v1/auth/login', { email: 'o@x.in', password: 'x' });
  assert.equal(old.status, 400);
});

test('there is no way to register an administrator', async () => {
  for (const p of ['/api/v1/auth/register', '/api/v1/auth/signup', '/api/v1/auth/admins', '/api/v1/admin/users']) {
    const r = await pub.call('POST', p, { username: 'Mallory', password: 'password-password-1' });
    assert.ok([401, 404].includes(r.status), `${p} -> ${r.status}`);
  }
  const a = mk(); await a.login('Hemanth', TEST_ADMINS.Hemanth);
  for (const p of ['/api/v1/auth/register', '/api/v1/auth/admins']) assert.equal((await a.call('POST', p, { username: 'Mallory', password: 'password-password-1' })).status, 404);
  assert.equal(d1.raw.prepare(`SELECT COUNT(*) n FROM admin_users`).get().n, 3);
});

test('login: wrong password, unknown user, no cookie, secure cookie flags', async () => {
  const c = mk(); c.state.ip = '10.1.1.1';
  const bad = await c.login('Hemanth', 'wrong-password');
  assert.equal(bad.status, 401); assert.equal(bad.json.error, 'Invalid username or password');
  const unk = await c.login('Mallory', 'whatever-whatever');
  assert.equal(unk.status, 401); assert.equal(unk.json.error, 'Invalid username or password', 'same message: no user enumeration');
  assert.equal(bad.res.headers.get('set-cookie'), null);
  const ok = await c.login('hemanth', TEST_ADMINS.Hemanth);   // username is case-insensitive
  assert.equal(ok.status, 200);
  const ck = ok.res.headers.get('set-cookie');
  assert.match(ck, /HttpOnly/i); assert.match(ck, /Secure/i); assert.match(ck, /SameSite=Strict/i); assert.match(ck, /Max-Age=43200/);
  assert.equal(ok.json.data.token, undefined, 'web login never returns the raw token in JSON');
  assert.ok(!JSON.stringify(ok.json).includes('pbkdf2'), 'no hash in response');
});

test('TEST 4: each of the three administrators can add and edit records', async () => {
  for (const [name, pw] of Object.entries(TEST_ADMINS)) {
    const a = mk(); a.state.ip = '10.2.0.' + name.length;
    const l = await a.login(name, pw); assert.equal(l.status, 200, name);
    assert.equal(l.json.data.admin.username, name);
    const me = await a.call('GET', '/api/v1/auth/me'); assert.equal(me.json.data.admin.username, name);
    const cr = await a.call('POST', '/api/v1/dairy/cows', { cow_id: `C-${name}`, name: `Cow of ${name}`, ear_tag: `T-${name}`, breed: 'HF', shed: 'LR' });
    assert.equal(cr.status, 201, `${name}: ${JSON.stringify(cr.json)}`);
    const ed = await a.call('PATCH', `/api/v1/dairy/cows/${cr.json.data.id}`, { name: `Edited by ${name}` });
    assert.equal(ed.status, 200, name);
    // and across other modules with the SAME session
    const med = await a.call('POST', '/api/v1/medicines/items', { name: `Med ${name}`, unit: 'ml', category: 'antibiotic' });
    assert.ok([200, 201].includes(med.status), `${name} medicine ${med.status} ${JSON.stringify(med.json)}`);
    const emp = await a.call('POST', '/api/v1/employees', { employee_code: `E-${name}`, full_name: `Emp ${name}`, joining_date: '2026-01-01', base_salary: 12000, phone: '98' });
    assert.ok([200, 201].includes(emp.status), `${name} employee ${emp.status}`);
    assert.equal((await a.call('GET', '/api/v1/employees')).status, 200, 'admin can read private modules');
  }
});

test('CSRF: cookie session without matching X-CSRF-Token is refused; bad Origin refused', async () => {
  const a = mk(); await a.login('Lohitha', TEST_ADMINS.Lohitha);
  const noCsrf = await a.call('POST', '/api/v1/tasks', { title: 't' }, { 'x-csrf-token': '' });
  assert.equal(noCsrf.status, 403);
  const wrong = await a.call('POST', '/api/v1/tasks', { title: 't' }, { 'x-csrf-token': 'x'.repeat(43) });
  assert.equal(wrong.status, 403);
  const evil = await a.call('POST', '/api/v1/tasks', { title: 't' }, { origin: 'https://evil.example' });
  assert.equal(evil.status, 403);
  assert.equal((await a.call('GET', '/api/v1/dairy/cows')).status, 200);
});

test('lockout after repeated failures; correct password refused while locked; per-IP throttle', async () => {
  const c = mk(); c.state.ip = '10.3.3.3';
  for (let i = 0; i < 5; i++) assert.equal((await c.login('Govardhan', 'nope-nope-nope')).status, 401);
  const locked = await c.login('Govardhan', TEST_ADMINS.Govardhan);
  assert.equal(locked.status, 423, 'locked even with the right password');
  d1.raw.exec(`UPDATE admin_users SET locked_until = NULL, failed_attempts = 0 WHERE username = 'Govardhan'`); // simulate expiry
  assert.equal((await c.login('Govardhan', TEST_ADMINS.Govardhan)).status, 200);
  const t = mk(); t.state.ip = '10.4.4.4';
  let last;
  for (let i = 0; i < 32; i++) last = await t.login('Mallory' + i, 'nope-nope-nope');
  assert.equal(last.status, 429, 'IP is throttled after 30 failures');
});

test('TEST 5/6/7 cow lifecycle: archive keeps history, hidden from active list, visible in archive, restore', async () => {
  const a = mk(); await a.login('Hemanth', TEST_ADMINS.Hemanth);
  const cow = (await a.call('POST', '/api/v1/dairy/cows', { cow_id: 'ARC-1', name: 'Archie', ear_tag: 'AT1', status: 'pregnant', shed: 'HR' })).json.data;
  const milk = await a.call('POST', `/api/v1/dairy/cows/${cow.id}/milk`, { collection_date: '2026-01-01', morning_qty: 5, evening_qty: 4 });
  assert.ok([200, 201].includes(milk.status), JSON.stringify(milk.json));

  const deps = await a.call('GET', `/api/v1/dairy/cows/${cow.id}/dependencies`);
  assert.equal(deps.json.data.can_delete_permanently, false);
  assert.ok(deps.json.data.dependencies.milk_records >= 1);

  // permanent delete refused because of linked history
  const perm = await a.call('DELETE', `/api/v1/dairy/cows/${cow.id}?permanent=true`, undefined, { 'x-confirm-delete': 'AT1' });
  assert.equal(perm.status, 409); assert.equal(perm.json.code, 'has_dependencies');

  // archive
  const arch = await a.call('DELETE', `/api/v1/dairy/cows/${cow.id}?reason=sold`);
  assert.equal(arch.status, 200); assert.equal(arch.json.archived, true);
  const active = await pub.call('GET', '/api/v1/dairy/cows');
  assert.ok(!active.json.data.some((x) => x.id === cow.id), 'archived cow is not in the active list');
  assert.equal((await pub.call('GET', '/api/v1/dairy/cows?archived=true')).status, 401, 'archive view is admin-only');
  const archived = await a.call('GET', '/api/v1/dairy/cows?archived=true');
  const row = archived.json.data.find((x) => x.id === cow.id);
  assert.ok(row); assert.equal(row.status, 'pregnant', 'status is preserved, not overwritten');
  assert.equal(row.archived_by, 'Hemanth');
  assert.equal(d1.raw.prepare(`SELECT COUNT(*) n FROM milk_records WHERE cow_id = ?`).get(cow.id).n, 1, 'history preserved');

  // public cannot restore; admin can
  assert.equal((await pub.call('POST', `/api/v1/dairy/cows/${cow.id}/restore`)).status, 401);
  assert.equal((await a.call('POST', `/api/v1/dairy/cows/${cow.id}/restore`)).status, 200);
  assert.ok((await pub.call('GET', '/api/v1/dairy/cows')).json.data.some((x) => x.id === cow.id));
});

test('permanent delete only when there are no links, and only with the second confirmation', async () => {
  const a = mk(); await a.login('Lohitha', TEST_ADMINS.Lohitha);
  const cow = (await a.call('POST', '/api/v1/dairy/cows', { cow_id: 'DEL-1', name: 'Gone', ear_tag: 'DT1', shed: 'HR' })).json.data;
  const none = await a.call('DELETE', `/api/v1/dairy/cows/${cow.id}?permanent=true`);
  assert.equal(none.status, 422); assert.equal(none.json.code, 'confirmation_required');
  const wrong = await a.call('DELETE', `/api/v1/dairy/cows/${cow.id}?permanent=true`, undefined, { 'x-confirm-delete': 'WRONG' });
  assert.equal(wrong.status, 422);
  assert.equal(d1.raw.prepare(`SELECT COUNT(*) n FROM cows WHERE id = ?`).get(cow.id).n, 1, 'still there');
  const ok = await a.call('DELETE', `/api/v1/dairy/cows/${cow.id}?permanent=true`, undefined, { 'x-confirm-delete': 'DT1' });
  assert.equal(ok.status, 200);
  assert.equal(d1.raw.prepare(`SELECT COUNT(*) n FROM cows WHERE id = ?`).get(cow.id).n, 0);
});

test('mobile client: bearer token works for mutations without CSRF; revoked on logout', async () => {
  const m = mk(); const l = await m.login('Govardhan', TEST_ADMINS.Govardhan, 'mobile');
  assert.equal(l.status, 200); assert.ok(l.json.data.token.length > 30);
  assert.equal(l.res.headers.get('set-cookie'), null, 'mobile gets no cookie');
  assert.equal((await m.call('POST', '/api/v1/tasks', { title: 'from mobile' })).status, 201);
  const tok = m.state.bearer;
  assert.equal((await m.call('POST', '/api/v1/auth/logout')).status, 200);
  const after = await pub.call('POST', '/api/v1/tasks', { title: 'x' }, { authorization: `Bearer ${tok}` });
  assert.equal(after.status, 401, 'token is dead after logout');
});

test('logout invalidates the web session server-side', async () => {
  const a = mk(); await a.login('Hemanth', TEST_ADMINS.Hemanth);
  const { cookie, csrf } = a.state;
  assert.equal((await a.call('POST', '/api/v1/auth/logout')).status, 200);
  const replay = await pub.call('POST', '/api/v1/tasks', { title: 'replay' }, { cookie, 'x-csrf-token': csrf });
  assert.equal(replay.status, 401);
});

test('expired session is rejected', async () => {
  const a = mk(); await a.login('Lohitha', TEST_ADMINS.Lohitha);
  d1.raw.exec(`UPDATE admin_sessions SET expires_at = '2000-01-01T00:00:00.000Z'`);
  assert.equal((await a.call('POST', '/api/v1/tasks', { title: 'x' })).status, 401);
  assert.equal((await a.call('GET', '/api/v1/auth/me')).json.data.admin, null);
});

test('change password: wrong current refused, short refused, works, old password dead, other sessions revoked', async () => {
  const a = mk(); a.state.ip = '10.9.9.1'; await a.login('Hemanth', TEST_ADMINS.Hemanth);
  const other = mk(); other.state.ip = '10.9.9.2'; await other.login('Hemanth', TEST_ADMINS.Hemanth);
  assert.equal((await a.call('POST', '/api/v1/auth/change-password', { current_password: 'wrong', new_password: 'NewPass#2026' })).status, 403);
  assert.equal((await a.call('POST', '/api/v1/auth/change-password', { current_password: TEST_ADMINS.Hemanth, new_password: 'abc' })).status, 400);
  assert.equal((await a.call('POST', '/api/v1/auth/change-password', { current_password: TEST_ADMINS.Hemanth, new_password: 'NewPass#2026' })).status, 200);
  assert.equal((await other.call('POST', '/api/v1/tasks', { title: 'x' })).status, 401, 'other sessions revoked');
  const fresh = mk(); fresh.state.ip = '10.9.9.3';
  assert.equal((await fresh.login('Hemanth', TEST_ADMINS.Hemanth)).status, 401, 'old password no longer works');
  assert.equal((await fresh.login('Hemanth', 'NewPass#2026')).status, 200);
  assert.ok(!d1.raw.prepare(`SELECT password_hash h FROM admin_users WHERE username='Hemanth'`).get().h.includes('a-brand-new'), 'hash only');
});

test('must_change_password blocks mutations until changed', async () => {
  d1.raw.exec(`UPDATE admin_users SET must_change_password = 1 WHERE username = 'Lohitha'`);
  const a = mk(); a.state.ip = '10.8.8.8'; await a.login('Lohitha', TEST_ADMINS.Lohitha);
  const r = await a.call('POST', '/api/v1/tasks', { title: 'x' });
  assert.equal(r.status, 403); assert.equal(r.json.code, 'password_change_required');
  assert.equal((await a.call('GET', '/api/v1/dairy/cows')).status, 200);
});

test('audit log: records admin, action, module, record, old/new values, no secrets; admin-only; append-only', async () => {
  const a = mk(); a.state.ip = '10.7.7.7'; await a.login('Govardhan', TEST_ADMINS.Govardhan);
  const cow = (await a.call('POST', '/api/v1/dairy/cows', { cow_id: 'AUD-1', name: 'Audited', ear_tag: 'AU1', shed: 'HR' })).json.data;
  await a.call('PATCH', `/api/v1/dairy/cows/${cow.id}`, { name: 'Audited 2' });
  const log = await a.call('GET', '/api/v1/auth/audit-log?module=dairy&limit=20');
  assert.equal(log.status, 200); assert.equal(log.json.timezone, 'Asia/Kolkata');
  const patch = log.json.data.find((r) => r.method === 'PATCH' && r.record_id === cow.id);
  assert.ok(patch, 'PATCH recorded');
  assert.equal(patch.username, 'Govardhan'); assert.equal(patch.module, 'dairy'); assert.equal(patch.success, 1);
  assert.equal(JSON.parse(patch.old_data).name, 'Audited', 'previous values captured');
  assert.equal(JSON.parse(patch.new_data).name, 'Audited 2');
  assert.ok(patch.created_at_ist);
  // failures are logged too
  await a.call('POST', '/api/v1/dairy/cows', { bogus: true });
  const all = (await a.call('GET', '/api/v1/auth/audit-log?limit=200')).json.data;
  assert.ok(all.some((r) => r.success === 0 && r.method === 'POST'), 'failed mutation recorded');
  assert.ok(all.some((r) => r.action === 'LOGIN' && r.username === 'Govardhan'));
  assert.ok(all.some((r) => r.action === 'LOGIN_FAILED'));
  // secrets never stored
  const raw = JSON.stringify(d1.raw.prepare(`SELECT * FROM admin_audit_log`).all());
  for (const pw of Object.values(TEST_ADMINS)) assert.ok(!raw.includes(pw), 'no plaintext password in audit log');
  assert.ok(!raw.includes('NewPass#2026'));
  // public cannot read it, and there is no API to edit or delete it
  assert.equal((await pub.call('GET', '/api/v1/auth/audit-log')).status, 401);
  for (const m of ['PATCH', 'PUT', 'DELETE']) assert.ok([404, 405].includes((await a.call(m, '/api/v1/auth/audit-log', {})).status));
});

test('no plaintext passwords or session tokens in the database', async () => {
  const dump = JSON.stringify([d1.raw.prepare(`SELECT * FROM admin_users`).all(), d1.raw.prepare(`SELECT * FROM admin_sessions`).all()]);
  for (const pw of Object.values(TEST_ADMINS)) assert.ok(!dump.includes(pw));
  for (const r of d1.raw.prepare(`SELECT password_hash h FROM admin_users`).all()) assert.match(r.h, /^pbkdf2:100000:[0-9a-f]{32}:[0-9a-f]{64}$/);
  const hashes = d1.raw.prepare(`SELECT token_hash FROM admin_sessions`).all();
  assert.ok(hashes.every((r) => /^[0-9a-f]{64}$/.test(r.token_hash)));
});

test('existing business data survives the migration (additive only)', async () => {
  const sql = fs.readFileSync('../../db/migrations/0012_admin_auth.sql', 'utf8').toUpperCase();
  assert.ok(!/\bDROP\s+(TABLE|COLUMN)\b|\bDELETE\s+FROM\b|\bTRUNCATE\b|\bUPDATE\b/.test(sql), 'migration has no destructive statements');
});

test('every mutation route in the source sits behind the global gate (static scan)', async () => {
  const idx = fs.readFileSync('src/index.ts', 'utf8');
  assert.ok(idx.indexOf("app.use('/api/v1/*', accessControl)") > 0 && idx.indexOf("app.use('/api/v1/*', accessControl)") < idx.indexOf("app.route('/api/v1/dairy'"), 'gate registered before routes');
  assert.ok(!/AUTH_DISABLED/.test(fs.readFileSync('wrangler.toml', 'utf8')), 'AUTH_DISABLED removed from deploy config');
});

test('provision-admins.mjs: output verifies at login, rejects unknown/short passwords, leaks no plaintext', async () => {
  const { spawnSync } = await import('node:child_process');
  const d = makeD1(); migrate(d);
  d.raw.exec(`INSERT INTO companies (id,name) VALUES ('x','x'); INSERT INTO users (id,email,password_hash,full_name) VALUES ('u','o@x.in','x','O');
    INSERT INTO partners (id,company_id,user_id,name,email,role,capital_share,permissions,status,created_at,updated_at) VALUES ('p','comp-hrind-001','u','O','o@x.in','owner',100,'[]','active','2026-01-01','2026-01-01');`);
  const env2 = { DB: d, STORAGE: makeR2() };
  const run = (extra = [], pw = { ADMIN_PASSWORD_HEMANTH: 'Prov-Hem-1', ADMIN_PASSWORD_GOVARDHAN: 'Prov-Gov-1', ADMIN_PASSWORD_LOHITHA: 'Prov-Loh-1' }) =>
    spawnSync('node', ['../../scripts/provision-admins.mjs', '--sql-only', ...extra], { env: { ...process.env, ...pw }, encoding: 'utf8' });
  const out = run();
  assert.equal(out.status, 0, out.stderr);
  assert.ok(!out.stdout.includes('Prov-Hem-1') && !out.stderr.includes('Prov-'), 'no plaintext in output');
  d.raw.exec(out.stdout);
  assert.equal(d.raw.prepare(`SELECT COUNT(*) n FROM admin_users`).get().n, 3);
  const c = makeClient(app, env2);
  assert.equal((await c.login('Lohitha', 'Prov-Loh-1')).status, 200, 'script hash is accepted by the Worker');
  c.logout();
  assert.equal((await c.login('Lohitha', 'wrong-wrong-wrong')).status, 401);
  // re-provisioning resets password, clears lock, revokes sessions
  const again = run(['--only', 'Lohitha'], { ADMIN_PASSWORD_LOHITHA: 'Prov-Loh-2' });
  d.raw.exec(again.stdout);
  assert.equal(d.raw.prepare(`SELECT COUNT(*) n FROM admin_users`).get().n, 3, 'still exactly three');
  assert.equal((await makeClient(app, env2).login('Lohitha', 'Prov-Loh-2')).status, 200);
  // short password and unknown administrator are refused
  assert.equal(run([], { ADMIN_PASSWORD_HEMANTH: 'abc', ADMIN_PASSWORD_GOVARDHAN: 'x', ADMIN_PASSWORD_LOHITHA: 'x' }).status, 2);
  assert.equal(run([], { ADMIN_PASSWORD_HEMANTH: 'thirteen-chars', ADMIN_PASSWORD_GOVARDHAN: 'x1234', ADMIN_PASSWORD_LOHITHA: 'x1234' }).status, 2, 'over 12 refused');
  assert.equal(run([], { ADMIN_PASSWORD_HEMANTH: 'abcd', ADMIN_PASSWORD_GOVARDHAN: '12charsExact', ADMIN_PASSWORD_LOHITHA: 'x1234' }).status, 0, '4 and 12 accepted');
  assert.equal(run(['--only', 'Mallory']).status, 2);
});

test('REGRESSION: a user-less partner row in another company must not decide which company is shown or written', async () => {
  const d = makeD1(); migrate(d);
  d.raw.exec(`INSERT INTO users (id,email,password_hash,full_name) VALUES ('u','o@x.in','x','O');
    INSERT INTO partners (id,company_id,user_id,name,email,role,capital_share,permissions,status,created_at,updated_at) VALUES ('real','comp-hrind-001','u','O','o@x.in','owner',100,'[]','active','2026-01-01','2026-01-01');
    INSERT INTO companies (id,name) VALUES ('zz','Other');
    INSERT INTO partners (rowid,id,company_id,user_id,name,email,role,capital_share,permissions,status,created_at,updated_at) VALUES (-5,'orphan','zz',NULL,'Orphan','z@x.in','owner',0,'[]','active','2026-01-01','2026-01-01');
    INSERT INTO cows (id,company_id,cow_id,name,status) VALUES ('cow-1','comp-hrind-001','C1','Existing','active');`);
  const e = { DB: d, STORAGE: makeR2() };
  await seedAdmins(d, (await import('../../.test-build/lib/admin.js')).hashAdminPassword);
  const c = makeClient(app, e);
  assert.equal((await c.call('GET', '/api/v1/dairy/cows')).json.data.length, 1, 'public sees the real company data');
  await c.login('Hemanth', TEST_ADMINS.Hemanth);
  assert.equal((await c.call('GET', '/api/v1/dairy/cows')).json.data.length, 1, 'admin sees it too');
  const made = await c.call('POST', '/api/v1/dairy/cows', { cow_id: 'C2', name: 'New', shed: 'HR' });
  assert.equal(made.status, 201);
  assert.equal(d.raw.prepare(`SELECT company_id c FROM cows WHERE cow_id='C2'`).get().c, 'comp-hrind-001', 'written to the right company');
});

test('custom domain origins: hrgroups.dev and www are allowed; look-alikes and other sites are refused', async () => {
  const a = mk(); a.state.ip = '10.6.6.6'; assert.equal((await a.login('Govardhan', TEST_ADMINS.Govardhan)).status, 200);
  for (const o of ['https://hrgroups.dev', 'https://www.hrgroups.dev', 'https://hrgroups.pages.dev', 'https://abc123.hrgroups.pages.dev']) {
    assert.equal((await a.call('POST', '/api/v1/tasks', { title: 't' }, { origin: o })).status, 201, o);
  }
  for (const o of ['https://hrgroups.dev.evil.com', 'https://evilhrgroups.dev', 'http://hrgroups.dev.attacker.io', 'https://x.hrgroups.dev', 'https://evil.com.hrgroups.pages.dev.evil.com']) {
    assert.equal((await a.call('POST', '/api/v1/tasks', { title: 't' }, { origin: o })).status, 403, o);
  }
  const pre = await pub.call('OPTIONS', '/api/v1/dairy/cows', undefined, { origin: 'https://hrgroups.dev', 'access-control-request-method': 'POST' });
  assert.equal(pre.res.headers.get('access-control-allow-origin'), 'https://hrgroups.dev');
  assert.equal(pre.res.headers.get('access-control-allow-credentials'), 'true');
  const bad = await pub.call('OPTIONS', '/api/v1/dairy/cows', undefined, { origin: 'https://evil.com', 'access-control-request-method': 'POST' });
  assert.notEqual(bad.res.headers.get('access-control-allow-origin'), 'https://evil.com');
});

test('COMPANY_ID pins the company even when another user-linked owner partner sorts first', async () => {
  const d = makeD1(); migrate(d);
  d.raw.exec(`INSERT INTO users (id,email,password_hash,full_name) VALUES ('u1','a@x.in','x','A'),('u2','b@x.in','x','B');
    INSERT INTO companies (id,name) VALUES ('other','Other');
    INSERT INTO partners (rowid,id,company_id,user_id,name,email,role,capital_share,permissions,status,created_at,updated_at) VALUES (-9,'wrong','other','u2','B','b@x.in','owner',0,'[]','active','2026-01-01','2026-01-01');
    INSERT INTO partners (id,company_id,user_id,name,email,role,capital_share,permissions,status,created_at,updated_at) VALUES ('right','comp-hrind-001','u1','A','a@x.in','owner',100,'[]','active','2026-01-01','2026-01-01');
    INSERT INTO cows (id,company_id,cow_id,name,status) VALUES ('cw','comp-hrind-001','C1','Mine','active');`);
  const base = { DB: d, STORAGE: makeR2() };
  assert.equal((await makeClient(app, { ...base, COMPANY_ID: 'comp-hrind-001' }).call('GET', '/api/v1/dairy/cows')).json.data.length, 1, 'pinned');
  assert.equal((await makeClient(app, base).call('GET', '/api/v1/dairy/cows')).json.data.length, 0, 'unpinned falls back to first owner by rowid (deterministic)');
});
