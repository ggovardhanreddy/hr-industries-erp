// Delete / archive across modules: admin-only, archive keeps history, logs are snapshotted, posted records are protected.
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
  assert.equal((await a.login('Lohitha', TEST_ADMINS.Lohitha)).status, 200);
});

/** Insert a minimal valid row by reading NOT NULL columns from the live schema. */
function seedRow(table, extra = {}) {
  const cols = d1.raw.prepare(`PRAGMA table_info(${table})`).all();
  const row = { ...extra };
  for (const c of cols) {
    if (c.name in row) continue;
    if (c.name === 'company_id') row[c.name] = 'comp-hrind-001';
    else if (c.name === 'id') row[c.name] = crypto.randomUUID();
    else if (c.notnull && c.dflt_value == null && !c.pk) row[c.name] = /INT|REAL|NUM/i.test(c.type) ? 1 : /date/i.test(c.name) ? '2026-01-01' : 'x';
  }
  const names = Object.keys(row);
  d1.raw.prepare(`INSERT INTO ${table} (${names.join(',')}) VALUES (${names.map(() => '?').join(',')})`).run(...Object.values(row));
  return row.id;
}

test('public and unauthenticated callers cannot delete, archive or restore anything', async () => {
  for (const [m, p] of [['DELETE', '/api/v1/records/suppliers/x'], ['POST', '/api/v1/records/suppliers/x/restore'], ['DELETE', '/api/v1/records/milk-records/x'], ['GET', '/api/v1/records/suppliers/archived']]) {
    assert.equal((await pub.call(m, p)).status, 401, `${m} ${p}`);
  }
});

const SOFT = [
  ['employees', 'employees', '/api/v1/employees', {}],
  ['suppliers', 'suppliers', '/api/v1/purchasing/suppliers', {}],
  ['customers', 'customers', '/api/v1/finance/customers', {}],
  ['paper-machines', 'paper_machines', '/api/v1/paper/machines', {}],
  ['poultry-batches', 'poultry_batches', '/api/v1/poultry/batches', {}],
  ['calves', 'calves', '/api/v1/dairy/calves', {}],
];
for (const [kind, table, list, extra] of SOFT) {
  test(`archive ${kind}: leaves the list, keeps the row, appears in archive, restores`, async () => {
    const id = seedRow(table, extra);
    const inList = async () => { const r = await a.call('GET', list); assert.equal(r.status, 200, `${list} ${JSON.stringify(r.json)}`); return JSON.stringify(r.json).includes(id); };
    assert.equal(await inList(), true, 'visible before');
    assert.equal((await a.call('DELETE', `/api/v1/records/${kind}/${id}`)).status, 200);
    assert.equal(await inList(), false, `${list} must hide archived rows`);
    assert.equal(d1.raw.prepare(`SELECT COUNT(*) n FROM ${table} WHERE id = ?`).get(id).n, 1, 'row preserved');
    assert.ok(JSON.stringify((await a.call('GET', `/api/v1/records/${kind}/archived`)).json).includes(id));
    assert.equal((await a.call('POST', `/api/v1/records/${kind}/${id}/restore`)).status, 200);
    assert.equal(await inList(), true, 'visible after restore');
  });
}

// Columns with CHECK constraints need valid enum values.
const OVERRIDES = {
  cow_health_records: { record_type: 'examination' },
  cow_breeding_records: { event_type: 'heat' },
  health_observations: { entity_type: 'cow', severity: 'mild', symptom: 'cough' },
};
const LOGS = [['milk-records', 'milk_records'], ['egg-collections', 'egg_collections'], ['cleaning-logs', 'cleaning_logs'], ['dung-collections', 'dung_collections'],
  ['health-observations', 'health_observations'], ['tasks', 'tasks'], ['facility-logs', 'water_facility_logs'], ['paper-production', 'paper_production'],
  ['poultry-feed-records', 'poultry_feed_records'], ['poultry-bird-counts', 'poultry_bird_counts'], ['cow-health-records', 'cow_health_records'],
  ['breeding-records', 'cow_breeding_records'], ['calf-weights', 'calf_weights'], ['calf-milk-feeding', 'calf_milk_feeding']];
for (const [kind, table] of LOGS) {
  test(`remove ${kind}: needs confirmation header, snapshots the row to the audit log first`, async () => {
    d1.raw.exec('PRAGMA foreign_keys = OFF');
    const id = seedRow(table, OVERRIDES[table] ?? {});
    d1.raw.exec('PRAGMA foreign_keys = ON');
    const noConfirm = await a.call('DELETE', `/api/v1/records/${kind}/${id}`);
    assert.equal(noConfirm.status, 422); assert.equal(noConfirm.json.code, 'confirmation_required');
    assert.equal(d1.raw.prepare(`SELECT COUNT(*) n FROM ${table} WHERE id = ?`).get(id).n, 1, 'still there');
    const ok = await a.call('DELETE', `/api/v1/records/${kind}/${id}`, undefined, { 'x-confirm-delete': 'delete' });
    assert.equal(ok.status, 200, JSON.stringify(ok.json));
    assert.equal(d1.raw.prepare(`SELECT COUNT(*) n FROM ${table} WHERE id = ?`).get(id).n, 0);
    const snap = d1.raw.prepare(`SELECT old_data FROM admin_audit_log WHERE action = 'DELETE_SNAPSHOT' AND record_id = ?`).get(id);
    assert.ok(snap && JSON.parse(snap.old_data).id === id, 'full row recoverable from the audit log');
    assert.equal((await a.call('DELETE', `/api/v1/records/${kind}/${id}`, undefined, { 'x-confirm-delete': 'delete' })).status, 404);
  });
}

test('posted financial and stock records cannot be deleted (405, use reversal)', async () => {
  for (const k of ['payments', 'bills', 'invoices', 'journal-entries', 'inventory-transactions', 'feed-transactions', 'goods-receipts', 'milk-sales']) {
    const r = await a.call('DELETE', `/api/v1/records/${k}/anything`, undefined, { 'x-confirm-delete': 'delete' });
    assert.equal(r.status, 405, k); assert.equal(r.json.code, 'use_reversal');
  }
  assert.equal((await a.call('DELETE', '/api/v1/records/not-a-kind/x')).status, 404);
});

test('records are company scoped', async () => {
  d1.raw.exec(`INSERT INTO companies (id,name) VALUES ('other','Other')`);
  const id = seedRow('suppliers', { company_id: 'other' });
  assert.equal((await a.call('DELETE', `/api/v1/records/suppliers/${id}`)).status, 404);
});
