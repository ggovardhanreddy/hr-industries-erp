import { test, before } from 'node:test';
import assert from 'node:assert/strict';
import { makeD1, makeR2, migrate, seedAdmins, makeClient, TEST_ADMINS } from './harness.mjs';

let app, env, d1, a, pub, calls = 0, reply;
before(async () => {
  d1 = makeD1(); migrate(d1);
  d1.raw.exec(`INSERT INTO users (id,email,password_hash,full_name) VALUES ('u1','o@x.in','x','Owner');
    INSERT INTO partners (id,company_id,user_id,name,email,role,capital_share,permissions,status,created_at,updated_at) VALUES ('p1','comp-hrind-001','u1','Owner','o@x.in','owner',100,'[]','active','2026-01-01','2026-01-01');`);
  env = { DB: d1, STORAGE: makeR2(), COMPANY_ID: 'comp-hrind-001' };
  ({ default: app } = await import('../../.test-build/index.js'));
  await seedAdmins(d1, (await import('../../.test-build/lib/admin.js')).hashAdminPassword);
  pub = makeClient(app, env); a = makeClient(app, env);
  await a.login('Govardhan', TEST_ADMINS.Govardhan);
});
const M = '/api/v1/medicines';
const OCR = 'TERRAMYCIN LA Oxytetracycline Injection 200 mg/ml Batch OT2291B';

test('without an AI binding the assist reports unavailable and the OCR path still works', async () => {
  const r = await a.call('POST', `${M}/scan-assist`, { ocr_text: OCR });
  assert.equal(r.status, 200); assert.equal(r.json.data.available, false);
});

test('status and settings are admin only; public cannot read or change them', async () => {
  assert.equal((await pub.call('GET', `${M}/ai/status`)).status, 403);
  assert.notEqual((await pub.call('PUT', `${M}/ai/settings`, { enabled: true, daily_limit: 5 })).status, 200);
  const s = await a.call('PUT', `${M}/ai/settings`, { enabled: true, daily_limit: 2 });
  assert.equal(s.status, 200); assert.equal(s.json.data.enabled, true);
});

test('with a binding: only text present in the OCR is kept, usage is logged and the daily limit holds', async () => {
  env.AI = { run: async () => { calls++; return { response: 'Here: {"name":"Terramycin LA","strength":"999 mg/ml","dosage_form":"Injection","manufacturer":"Invented Pharma"}' }; } };
  const r = await a.call('POST', `${M}/scan-assist`, { ocr_text: OCR });
  assert.equal(r.status, 200); assert.equal(r.json.data.available, true);
  assert.deepEqual(r.json.data.suggestions, { name: 'Terramycin LA', dosage_form: 'Injection' }); // invented values dropped
  assert.equal((await a.call('POST', `${M}/scan-assist`, { ocr_text: OCR })).status, 200);
  const over = await a.call('POST', `${M}/scan-assist`, { ocr_text: OCR });
  assert.equal(over.status, 429); assert.equal(over.json.code, 'ai_quota'); assert.equal(calls, 2);
  const st = await a.call('GET', `${M}/ai/status`);
  assert.equal(st.json.data.used_today, 2); assert.equal(st.json.data.available, true);
  const log = d1.raw.prepare(`SELECT * FROM ai_usage_log`).all();
  assert.ok(log.every(x => !JSON.stringify(x).includes('OT2291B')), 'no label text in the usage log');
});

test('a failing AI call degrades gracefully and the toggle disables it', async () => {
  await a.call('PUT', `${M}/ai/settings`, { enabled: true, daily_limit: 50 });
  env.AI = { run: async () => { throw new Error('boom'); } };
  const r = await a.call('POST', `${M}/scan-assist`, { ocr_text: OCR });
  assert.equal(r.status, 200); assert.equal(r.json.data.available, false);
  await a.call('PUT', `${M}/ai/settings`, { enabled: false, daily_limit: 50 });
  assert.equal((await a.call('POST', `${M}/scan-assist`, { ocr_text: OCR })).json.data.available, false);
  assert.equal((await a.call('POST', `${M}/scan-assist`, { ocr_text: 'x' })).status, 400);
});
