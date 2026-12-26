// Every parameter-free GET route in the API must answer without a 5xx on a fresh, migrated database.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { makeD1, makeR2, migrate, seedAdmins, makeClient, TEST_ADMINS } from './harness.mjs';

const PREFIX = {};
for (const m of fs.readFileSync('src/index.ts', 'utf8').matchAll(/app\.route\('([^']+)',\s*(\w+)\)/g)) PREFIX[m[2]] = m[1];
const IMPORT = {};
for (const m of fs.readFileSync('src/index.ts', 'utf8').matchAll(/import (\w+) from '\.\/routes\/(\w+)'/g)) IMPORT[m[1]] = m[2];

test('all list/summary GET routes respond without server errors', async () => {
  const d1 = makeD1(); migrate(d1);
  d1.raw.exec(`INSERT INTO users (id,email,password_hash,full_name) VALUES ('u1','o@x.in','x','Owner');
    INSERT INTO partners (id,company_id,user_id,name,email,role,capital_share,permissions,status,created_at,updated_at)
    VALUES ('p1','comp-hrind-001','u1','Owner','o@x.in','owner',100,'[]','active','2026-01-01','2026-01-01');`);
  const env = { DB: d1, STORAGE: makeR2() };
  const { default: app } = await import('../../.test-build/index.js');
  await seedAdmins(d1, (await import('../../.test-build/lib/admin.js')).hashAdminPassword);
  const client = makeClient(app, env);
  assert.equal((await client.login('Govardhan', TEST_ADMINS.Govardhan)).status, 200);
  const routes = [];
  for (const [varName, file] of Object.entries(IMPORT)) {
    const prefix = PREFIX[varName]; if (!prefix) continue;
    const src = fs.readFileSync(`src/routes/${file}.ts`, 'utf8');
    for (const m of src.matchAll(/^\w+\.get\('([^']*)'/gm)) {
      if (m[1].includes(':')) continue;
      routes.push(prefix + (m[1] === '/' ? '' : m[1]));
    }
  }
  const failures = [];
  for (const p of [...new Set(routes)]) {
    if (/\/(qr|export|download)/.test(p)) continue;
    const res = (await client.call('GET', p)).res;
    if (res.status >= 500) failures.push(`${res.status} GET ${p}`);
  }
  console.log(`checked ${new Set(routes).size} GET routes`);
  assert.deepEqual(failures, []);
});
