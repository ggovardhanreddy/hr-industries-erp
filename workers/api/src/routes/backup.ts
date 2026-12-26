import { Hono } from 'hono';
import { type Env, generateId, now } from '../lib/db';
import { authMiddleware } from '../middleware/auth';

// Company data backup to R2 (JSON snapshot of every company-scoped table).
// A backup is only marked "verified" after it has been read back from R2 and the row counts match
// what was exported. Restoring is deliberately NOT automatic: it is destructive, so the snapshot can be
// downloaded and applied by an administrator. D1's own point-in-time restore (Time Travel) is separate.

const backup = new Hono<Env>();
backup.use('*', authMiddleware);

const EXCLUDE = new Set(['users', 'push_tokens', 'backup_log']);
const SAFE_NAME = /^[a-z_][a-z0-9_]*$/;
const ROW_LIMIT = 100000;

const isAdmin = (role: string) => role === 'owner' || role === 'partner';

backup.get('/', async (c) => {
  try {
    const user = c.get('user');
    if (!isAdmin(user.role)) return c.json({ success: false, error: 'Owner or partner only' }, 403);
    const rows = await c.env.DB.prepare(`SELECT id, r2_key, bytes, status, error, created_at, verified_at, tables_json FROM backup_log WHERE company_id = ? ORDER BY created_at DESC LIMIT 50`).bind(user.company_id).all<any>();
    return c.json({ success: true, data: rows.results.map((r) => ({ ...r, tables: JSON.parse(r.tables_json || '{}'), tables_json: undefined })) });
  } catch (err) {
    console.error('GET /backups error:', err);
    return c.json({ success: false, error: 'Failed to list backups' }, 500);
  }
});

/** Writes one verified snapshot. Used by the manual route and by the scheduled run. Never deletes anything. */
export async function createBackup(env: Env['Bindings'], companyId: string, userId: string | null) {
  const db = env.DB;
  const id = generateId();
  const key = `backups/${companyId}/${now().replace(/[:.]/g, '-')}-${id}.json`;
  try {
    const tbls = await db.prepare(`SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%' AND name NOT LIKE '_cf_%' ORDER BY name`).all<{ name: string }>();
    const data: Record<string, unknown[]> = {};
    const counts: Record<string, number> = {};
    for (const { name } of tbls.results) {
      if (EXCLUDE.has(name) || !SAFE_NAME.test(name)) continue;
      const cols = await db.prepare(`PRAGMA table_info(${name})`).all<{ name: string }>();
      if (!cols.results.some((x) => x.name === 'company_id')) continue;
      const rows = await db.prepare(`SELECT * FROM ${name} WHERE company_id = ? LIMIT ${ROW_LIMIT}`).bind(companyId).all();
      data[name] = rows.results;
      counts[name] = rows.results.length;
    }
    const body = JSON.stringify({ exported_at: now(), company_id: companyId, counts, data });
    await env.STORAGE.put(key, body, { httpMetadata: { contentType: 'application/json' } });
    await db.prepare(`INSERT INTO backup_log (id, company_id, r2_key, tables_json, bytes, status, created_by) VALUES (?,?,?,?,?, 'written', ?)`)
      .bind(id, companyId, key, JSON.stringify(counts), body.length, userId).run();
    const obj = await env.STORAGE.get(key);
    let verified = false;
    let problem: string | null = null;
    if (!obj) problem = 'Object not found in storage after write';
    else {
      const parsed = JSON.parse(await obj.text()) as { counts: Record<string, number>; data: Record<string, unknown[]> };
      verified = Object.keys(counts).every((t) => parsed.data[t]?.length === counts[t]);
      if (!verified) problem = 'Row counts read back from storage do not match the export';
    }
    await db.prepare(`UPDATE backup_log SET status = ?, error = ?, verified_at = ? WHERE id = ?`).bind(verified ? 'verified' : 'failed', problem, verified ? now() : null, id).run();
    return { id, verified, problem, tables: Object.keys(counts).length, rows: Object.values(counts).reduce((x, y) => x + y, 0) };
  } catch (err) {
    console.error('backup failed:', err);
    await db.prepare(`INSERT OR REPLACE INTO backup_log (id, company_id, r2_key, status, error, created_by) VALUES (?,?,?, 'failed', ?, ?)`)
      .bind(id, companyId, key, err instanceof Error ? err.message : 'unknown error', userId).run().catch(() => undefined);
    return { id, verified: false, problem: 'Backup failed', tables: 0, rows: 0 };
  }
}

backup.post('/', async (c) => {
  const user = c.get('user');
  if (!isAdmin(user.role)) return c.json({ success: false, error: 'Owner or partner only' }, 403);
  const r = await createBackup(c.env, user.company_id, user.id);
  return c.json({ success: r.verified, data: { id: r.id, status: r.verified ? 'verified' : 'failed', tables: r.tables, rows: r.rows }, error: r.problem ?? undefined }, r.verified ? 201 : 500);
});

// ── Restore: additive only ─────────────────────────────────────────────────────────────
// A snapshot can put back rows that have gone missing. It never overwrites a row that exists, never deletes
// anything and never touches users. Preview first (GET /:id/diff), then confirm (POST /:id/restore-missing).
async function loadSnapshot(c: any, id: string) {
  const user = c.get('user');
  const row = await c.env.DB.prepare(`SELECT r2_key, status FROM backup_log WHERE id = ? AND company_id = ?`).bind(id, user.company_id).first();
  if (!row) return { error: c.json({ success: false, error: 'Backup not found' }, 404) };
  if (row.status !== 'verified') return { error: c.json({ success: false, error: 'Only a verified backup can be used' }, 409) };
  const obj = await c.env.STORAGE.get(row.r2_key);
  if (!obj) return { error: c.json({ success: false, error: 'Backup file missing from storage' }, 404) };
  const snap = JSON.parse(await obj.text()) as { company_id: string; data: Record<string, Record<string, unknown>[]> };
  if (snap.company_id !== user.company_id) return { error: c.json({ success: false, error: 'Backup belongs to another company' }, 403) };
  return { snap };
}
async function missingRows(db: D1Database, companyId: string, table: string, rows: Record<string, unknown>[]) {
  if (!SAFE_NAME.test(table) || rows.length === 0 || !('id' in rows[0])) return null;
  const live = await db.prepare(`SELECT id FROM ${table} WHERE company_id = ?`).bind(companyId).all<{ id: string }>();
  const have = new Set(live.results.map((r) => r.id));
  return { missing: rows.filter((r) => !have.has(r.id as string)), live: live.results.length };
}

backup.get('/:id/diff', async (c) => {
  const user = c.get('user');
  if (!isAdmin(user.role)) return c.json({ success: false, error: 'Owner or partner only' }, 403);
  const { snap, error } = await loadSnapshot(c, c.req.param('id'));
  if (error) return error;
  const out: { table: string; in_backup: number; live: number; missing: number }[] = [];
  for (const [table, rows] of Object.entries(snap!.data)) {
    if (EXCLUDE.has(table)) continue;
    const m = await missingRows(c.env.DB, user.company_id, table, rows);
    if (m) out.push({ table, in_backup: rows.length, live: m.live, missing: m.missing.length });
  }
  return c.json({ success: true, data: out.filter((t) => t.missing > 0 || t.live !== t.in_backup) });
});

const MAX_RESTORE_ROWS = 1000;
backup.post('/:id/restore-missing', async (c) => {
  const user = c.get('user');
  if (!isAdmin(user.role)) return c.json({ success: false, error: 'Owner or partner only' }, 403);
  const b: any = await c.req.json().catch(() => ({}));
  if (b?.confirm !== 'RESTORE') return c.json({ success: false, error: 'Send {"confirm":"RESTORE","tables":[...]} to restore missing rows' }, 400);
  const tables: string[] = Array.isArray(b.tables) ? b.tables.filter((t: unknown) => typeof t === 'string') : [];
  if (tables.length === 0) return c.json({ success: false, error: 'Name the tables to restore (see /diff)' }, 400);
  const { snap, error } = await loadSnapshot(c, c.req.param('id'));
  if (error) return error;
  const stmts: D1PreparedStatement[] = [c.env.DB.prepare('PRAGMA defer_foreign_keys = true')];
  const restored: Record<string, number> = {};
  let total = 0;
  for (const t of tables) {
    if (EXCLUDE.has(t) || !SAFE_NAME.test(t) || !snap!.data[t]) return c.json({ success: false, error: `Table "${t}" cannot be restored` }, 400);
    const m = await missingRows(c.env.DB, user.company_id, t, snap!.data[t]);
    if (!m) continue;
    const cols = await c.env.DB.prepare(`PRAGMA table_info(${t})`).all<{ name: string }>();
    const known = new Set(cols.results.map((x) => x.name));
    for (const row of m.missing) {
      const keys = Object.keys(row).filter((k) => known.has(k) && SAFE_NAME.test(k));
      stmts.push(c.env.DB.prepare(`INSERT OR IGNORE INTO ${t} (${keys.join(',')}) VALUES (${keys.map(() => '?').join(',')})`).bind(...keys.map((k) => row[k] ?? null)));
    }
    restored[t] = m.missing.length; total += m.missing.length;
  }
  if (total > MAX_RESTORE_ROWS) return c.json({ success: false, error: `That would restore ${total} rows; the limit is ${MAX_RESTORE_ROWS} per request. Restore fewer tables at a time.` }, 413);
  if (total === 0) return c.json({ success: true, data: { restored, total } });
  await c.env.DB.batch(stmts);
  return c.json({ success: true, data: { restored, total } });
});

backup.get('/:id/download', async (c) => {
  try {
    const user = c.get('user');
    if (!isAdmin(user.role)) return c.json({ success: false, error: 'Owner or partner only' }, 403);
    const row = await c.env.DB.prepare(`SELECT r2_key FROM backup_log WHERE id = ? AND company_id = ?`).bind(c.req.param('id'), user.company_id).first<{ r2_key: string }>();
    if (!row) return c.json({ success: false, error: 'Backup not found' }, 404);
    const obj = await c.env.STORAGE.get(row.r2_key);
    if (!obj) return c.json({ success: false, error: 'Backup file missing from storage' }, 404);
    return new Response(obj.body, { headers: { 'Content-Type': 'application/json', 'Content-Disposition': `attachment; filename="hr-farms-backup-${c.req.param('id')}.json"` } });
  } catch (err) {
    console.error('GET /backups download error:', err);
    return c.json({ success: false, error: 'Failed to download backup' }, 500);
  }
});

export default backup;
