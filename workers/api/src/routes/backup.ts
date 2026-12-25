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

backup.post('/', async (c) => {
  const user = c.get('user');
  if (!isAdmin(user.role)) return c.json({ success: false, error: 'Owner or partner only' }, 403);
  const db = c.env.DB;
  const id = generateId();
  const key = `backups/${user.company_id}/${now().replace(/[:.]/g, '-')}-${id}.json`;
  try {
    const tbls = await db.prepare(`SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%' AND name NOT LIKE '_cf_%' ORDER BY name`).all<{ name: string }>();
    const data: Record<string, unknown[]> = {};
    const counts: Record<string, number> = {};
    for (const { name } of tbls.results) {
      if (EXCLUDE.has(name) || !SAFE_NAME.test(name)) continue;
      const cols = await db.prepare(`PRAGMA table_info(${name})`).all<{ name: string }>();
      if (!cols.results.some((x) => x.name === 'company_id')) continue;
      const rows = await db.prepare(`SELECT * FROM ${name} WHERE company_id = ? LIMIT ${ROW_LIMIT}`).bind(user.company_id).all();
      data[name] = rows.results;
      counts[name] = rows.results.length;
    }
    const body = JSON.stringify({ exported_at: now(), company_id: user.company_id, counts, data });
    await c.env.STORAGE.put(key, body, { httpMetadata: { contentType: 'application/json' } });
    await db.prepare(`INSERT INTO backup_log (id, company_id, r2_key, tables_json, bytes, status, created_by) VALUES (?,?,?,?,?, 'written', ?)`)
      .bind(id, user.company_id, key, JSON.stringify(counts), body.length, user.id).run();

    // Verify by reading the object back and comparing row counts.
    const obj = await c.env.STORAGE.get(key);
    let verified = false;
    let problem: string | null = null;
    if (!obj) problem = 'Object not found in storage after write';
    else {
      const parsed = JSON.parse(await obj.text()) as { counts: Record<string, number>; data: Record<string, unknown[]> };
      verified = Object.keys(counts).every((t) => parsed.data[t]?.length === counts[t]);
      if (!verified) problem = 'Row counts read back from storage do not match the export';
    }
    await db.prepare(`UPDATE backup_log SET status = ?, error = ?, verified_at = ? WHERE id = ?`).bind(verified ? 'verified' : 'failed', problem, verified ? now() : null, id).run();
    return c.json({ success: verified, data: { id, status: verified ? 'verified' : 'failed', tables: Object.keys(counts).length, rows: Object.values(counts).reduce((a, b) => a + b, 0) }, error: problem ?? undefined }, verified ? 201 : 500);
  } catch (err) {
    console.error('POST /backups error:', err);
    await db.prepare(`INSERT OR REPLACE INTO backup_log (id, company_id, r2_key, status, error, created_by) VALUES (?,?,?, 'failed', ?, ?)`)
      .bind(id, user.company_id, key, err instanceof Error ? err.message : 'unknown error', user.id).run().catch(() => undefined);
    return c.json({ success: false, error: 'Backup failed' }, 500);
  }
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
