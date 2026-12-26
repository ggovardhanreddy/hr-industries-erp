import { Hono } from 'hono';
import { type Env, now } from '../lib/db';
import { writeAudit, clientIp } from '../lib/admin';

/**
 * Admin-only delete / archive / restore for the business modules (the cow flow lives in dairy.ts).
 *
 *  - ARCHIVE kinds   : master and profile records. DELETE sets deleted_at (history and links are kept); restorable.
 *  - REMOVE kinds    : operational log lines with no money or stock effect. DELETE removes the row, but ONLY with the
 *                      explicit confirmation header, and the complete row is first written to the audit log. If other
 *                      records still point at it the database refuses and we answer 409.
 *  - Everything else (payments, bills, invoices, journal entries, stock movements, goods receipts, ...) is POSTED
 *    financial or inventory history. It is never deleted here: answer 405 and say it must be cancelled or reversed.
 * The global gate in middleware/access.ts already guarantees an administrator session for every call.
 */
const ARCHIVE: Record<string, string> = {
  calves: 'calves', customers: 'customers', employees: 'employees', 'paper-machines': 'paper_machines',
  'poultry-batches': 'poultry_batches', suppliers: 'suppliers', 'journal-notes': 'cow_journal',
};
const REMOVE: Record<string, string> = {
  'milk-records': 'milk_records', 'egg-collections': 'egg_collections', 'cleaning-logs': 'cleaning_logs',
  'dung-collections': 'dung_collections', 'health-observations': 'health_observations',
  'cow-health-records': 'cow_health_records', 'breeding-records': 'cow_breeding_records', tasks: 'tasks',
  'facility-logs': 'water_facility_logs', 'poultry-feed-records': 'poultry_feed_records',
  'poultry-bird-counts': 'poultry_bird_counts', 'paper-production': 'paper_production',
  'calf-weights': 'calf_weights', 'calf-milk-feeding': 'calf_milk_feeding',
};
const POSTED = new Set(['payments', 'bills', 'invoices', 'journal-entries', 'inventory-transactions', 'feed-transactions',
  'goods-receipts', 'purchase-orders', 'milk-sales', 'salary-payments', 'medicine-batches']);

const records = new Hono<Env>();

records.get('/kinds', (c) => c.json({ success: true, data: { archive: Object.keys(ARCHIVE), remove: Object.keys(REMOVE), never_deleted: [...POSTED] } }));

records.get('/:kind/archived', async (c) => {
  const table = ARCHIVE[c.req.param('kind')];
  if (!table) return c.json({ success: false, error: 'This record type has no archive' }, 404);
  const user = c.get('user');
  const rows = await c.env.DB.prepare(`SELECT * FROM ${table} WHERE company_id = ? AND deleted_at IS NOT NULL ORDER BY deleted_at DESC LIMIT 200`).bind(user.company_id).all();
  return c.json({ success: true, data: rows.results, count: rows.results.length });
});

records.delete('/:kind/:id', async (c) => {
  const kind = c.req.param('kind'); const id = c.req.param('id');
  const user = c.get('user'); const admin = c.get('admin'); const db = c.env.DB;

  if (POSTED.has(kind)) {
    return c.json({ success: false, error: 'Posted financial and stock records are never deleted. Cancel or reverse the entry so the audit trail stays complete.', code: 'use_reversal' }, 405);
  }
  if (ARCHIVE[kind]) {
    const table = ARCHIVE[kind];
    const row = await db.prepare(`SELECT id, deleted_at FROM ${table} WHERE id = ? AND company_id = ?`).bind(id, user.company_id).first<{ deleted_at: string | null }>();
    if (!row) return c.json({ success: false, error: 'Record not found' }, 404);
    if (!row.deleted_at) await db.prepare(`UPDATE ${table} SET deleted_at = ? WHERE id = ? AND company_id = ?`).bind(now(), id, user.company_id).run();
    return c.json({ success: true, archived: true, message: 'Archived. History is kept and it can be restored.' });
  }
  if (REMOVE[kind]) {
    const table = REMOVE[kind];
    const row = await db.prepare(`SELECT * FROM ${table} WHERE id = ? AND company_id = ?`).bind(id, user.company_id).first<Record<string, unknown>>();
    if (!row) return c.json({ success: false, error: 'Record not found' }, 404);
    if (c.req.header('X-Confirm-Delete') !== 'delete') {
      return c.json({ success: false, error: 'Confirmation required: send header X-Confirm-Delete: delete', code: 'confirmation_required' }, 422);
    }
    // The full row goes to the audit log BEFORE it is removed, so it can always be reconstructed.
    await writeAudit(db, { admin, action: 'DELETE_SNAPSHOT', module: kind, record_id: id, method: 'DELETE', path: c.req.path, http_status: 200, success: true, ip: clientIp(c.req.raw), old_data: row });
    try {
      await db.prepare(`DELETE FROM ${table} WHERE id = ? AND company_id = ?`).bind(id, user.company_id).run();
    } catch {
      return c.json({ success: false, error: 'Other records still depend on this one, so it cannot be deleted.', code: 'has_dependencies' }, 409);
    }
    return c.json({ success: true, deleted: true });
  }
  return c.json({ success: false, error: 'Unknown record type' }, 404);
});

records.post('/:kind/:id/restore', async (c) => {
  const table = ARCHIVE[c.req.param('kind')];
  if (!table) return c.json({ success: false, error: 'This record type has no archive' }, 404);
  const user = c.get('user');
  const r = await c.env.DB.prepare(`UPDATE ${table} SET deleted_at = NULL WHERE id = ? AND company_id = ? AND deleted_at IS NOT NULL`).bind(c.req.param('id'), user.company_id).run();
  if (!r.meta?.changes) return c.json({ success: false, error: 'Record not found or not archived' }, 404);
  return c.json({ success: true, message: 'Restored' });
});

export default records;
