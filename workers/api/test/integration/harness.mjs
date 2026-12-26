// A real SQLite-backed D1 shim and an in-memory R2 shim, plus migration loader.
import { DatabaseSync } from 'node:sqlite';
import fs from 'node:fs';
import path from 'node:path';

const norm = (v) => (v === undefined ? null : typeof v === 'boolean' ? (v ? 1 : 0) : v);

export function makeD1() {
  const db = new DatabaseSync(':memory:');
  db.exec('PRAGMA foreign_keys = ON');
  const stmt = (sql, args = []) => ({
    bind: (...a) => stmt(sql, a),
    first: async (col) => { const r = db.prepare(sql).get(...args.map(norm)); return r ? (col ? r[col] : { ...r }) : null; },
    all: async () => ({ results: db.prepare(sql).all(...args.map(norm)).map((r) => ({ ...r })), success: true, meta: {} }),
    run: async () => { const r = db.prepare(sql).run(...args.map(norm)); return { success: true, meta: { changes: r.changes, last_row_id: r.lastInsertRowid } }; },
    _sql: sql, _args: args,
  });
  return {
    raw: db,
    prepare: (sql) => stmt(sql),
    exec: async (sql) => db.exec(sql),
    batch: async (stmts) => {
      db.exec('BEGIN');
      try {
        const out = [];
        for (const s of stmts) {
          const st = db.prepare(s._sql); const a = s._args.map(norm);
          if (/^\s*(SELECT|WITH)/i.test(s._sql)) out.push({ success: true, results: st.all(...a).map((r) => ({ ...r })), meta: {} });
          else { const r = st.run(...a); out.push({ success: true, results: [], meta: { changes: r.changes } }); }
        }
        db.exec('COMMIT');
        return out;
      } catch (e) { db.exec('ROLLBACK'); throw e; }
    },
  };
}

export function makeR2() {
  const store = new Map();
  return {
    store,
    put: async (key, body, opts = {}) => {
      const buf = typeof body === 'string' ? new TextEncoder().encode(body).buffer : body instanceof ArrayBuffer ? body : body.arrayBuffer ? await body.arrayBuffer() : body;
      store.set(key, { buf, httpMetadata: opts.httpMetadata ?? {}, customMetadata: opts.customMetadata ?? {} });
    },
    get: async (key) => { const o = store.get(key); return o ? { body: new Response(o.buf).body, httpMetadata: o.httpMetadata, size: o.buf.byteLength, arrayBuffer: async () => o.buf, text: async () => new TextDecoder().decode(o.buf) } : null; },
    head: async (key) => { const o = store.get(key); return o ? { size: o.buf.byteLength, httpMetadata: o.httpMetadata } : null; },
    delete: async (key) => { store.delete(key); },
  };
}

/** Apply db/migrations/*.sql in order; D1 lacks ADD COLUMN IF NOT EXISTS, so mirror scripts/d1-migrate.py. */
export function migrate(d1, dir = path.resolve('../../db/migrations')) {
  const warnings = [];
  for (const f of fs.readdirSync(dir).filter((x) => x.endsWith('.sql')).sort()) {
    let sql = fs.readFileSync(path.join(dir, f), 'utf8');
    const alters = sql.match(/^\s*ALTER TABLE\s+\w+\s+ADD COLUMN IF NOT EXISTS[^;]*;/gim) ?? [];
    for (const a of alters) sql = sql.replace(a, '');
    try { d1.raw.exec(sql); } catch (e) { warnings.push(`${f}: ${e.message}`); }
    for (const a of alters) {
      try { d1.raw.exec(a.replace(/IF NOT EXISTS\s+/i, '')); }
      catch (e) { if (!/duplicate column/i.test(e.message)) warnings.push(`${f}: ${e.message}`); }
    }
  }
  return warnings;
}

/** TEST-ONLY admin accounts with throw-away passwords. Real passwords never appear in the repo. */
export const TEST_ADMINS = { Hemanth: 'test-pass-Hemanth-123', Govardhan: 'test-pass-Govardhan-123', Lohitha: 'test-pass-Lohitha-123' };

export async function seedAdmins(d1, hashAdminPassword) {
  for (const [u, pw] of Object.entries(TEST_ADMINS)) {
    d1.raw.prepare(`INSERT INTO admin_users (id, username, display_name, password_hash, must_change_password) VALUES (?,?,?,?,0)`)
      .run('adm-' + u.toLowerCase(), u, u, await hashAdminPassword(pw));
  }
}

/** Returns a fetch-like caller for the app. login() installs the session cookie + csrf token. */
export function makeClient(app, env) {
  const state = { cookie: null, csrf: null, bearer: null };
  async function call(method, path, body, headers = {}) {
    const init = { method, headers: { ...headers } };
    if (state.bearer) init.headers.authorization = `Bearer ${state.bearer}`;
    else if (state.cookie) { init.headers.cookie = state.cookie; if (!['GET', 'HEAD'].includes(method) && !('x-csrf-token' in init.headers)) init.headers['x-csrf-token'] = state.csrf; }
    if (body instanceof FormData) init.body = body;
    else if (body !== undefined) { init.body = JSON.stringify(body); init.headers['content-type'] = 'application/json'; }
    const res = await app.fetch(new Request('https://api.test' + path, init), env, { waitUntil() {}, passThroughOnException() {} });
    const ct = res.headers.get('content-type') || '';
    const json = ct.includes('json') ? await res.json() : null;
    return { status: res.status, json, res };
  }
  async function login(username, password, client) {
    const r = await call('POST', '/api/v1/auth/login', { username, password, ...(client ? { client } : {}) }, { 'cf-connecting-ip': state.ip ?? '10.0.0.1' });
    if (r.status === 200) {
      const sc = r.res.headers.get('set-cookie');
      if (client === 'mobile') { state.bearer = r.json.data.token; state.cookie = null; }
      else { state.cookie = sc.split(';')[0]; state.bearer = null; }
      state.csrf = r.json.data.csrf_token;
    }
    return r;
  }
  const logout = () => { state.cookie = null; state.csrf = null; state.bearer = null; };
  return { call, login, logout, state };
}
