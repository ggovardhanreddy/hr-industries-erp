// Inventory must show the authoritative medicine / feed ledgers, never a second copy.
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

test('a medicine and a feed item added in their own modules show in Inventory with live stock', async () => {
  d1.raw.exec(`INSERT INTO medicine_items (id,company_id,name,category,unit,current_stock,reorder_level) VALUES ('m1','comp-hrind-001','Oxytetracycline','antibiotic','ml',250,50);
    INSERT INTO feed_items (id,company_id,name,category,unit,current_stock,reorder_level) VALUES ('f1','comp-hrind-001','Cattle feed','cattle_feed','kg',900,100);`);
  const rows = (await pub.call('GET', '/api/v1/inventory/items')).json.data;
  const m = rows.find((r) => r.id === 'm1'), f = rows.find((r) => r.id === 'f1');
  assert.equal(m.current_stock, 250); assert.equal(m.source, 'medicines'); assert.equal(f.current_stock, 900);
  d1.raw.exec(`UPDATE medicine_items SET current_stock = 200 WHERE id='m1'`);
  assert.equal((await pub.call('GET', '/api/v1/inventory/items')).json.data.find((r) => r.id === 'm1').current_stock, 200, 'changes follow the ledger immediately');
});

test('inventory cannot create a second copy of medicines or feed', async () => {
  const r = await a.call('POST', '/api/v1/inventory/items', { item_name: 'Dup', category: 'medicine', industry: 'dairy', unit: 'ml' });
  assert.equal(r.status, 409); assert.equal(r.json.code, 'use_authoritative_ledger');
  assert.equal((await a.call('POST', '/api/v1/inventory/items', { item_name: 'Bolt', category: 'spares', industry: 'paper', unit: 'nos' })).status, 201);
});
