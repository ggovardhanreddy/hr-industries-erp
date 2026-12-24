import { Hono } from 'hono';
import { authMiddleware } from '../middleware/auth';
import { type Env } from '../lib/db';
import { paginate } from '../lib/db';

const activities = new Hono<Env>();

/**
 * GET /api/v1/activities
 * Returns a unified activity feed synthesised from multiple tables,
 * ordered by most recent first.  Also includes entries from audit_logs if any exist.
 *
 * Query params: page, limit (default 50), module (filter: dairy|poultry|paper|finance|tasks|all)
 */
activities.get('/', authMiddleware, async (c) => {
  const db = c.env.DB;
  const companyId = c.get('user').company_id;
  const { limit, offset } = paginate(
    Number(c.req.query('page') || 1),
    Number(c.req.query('limit') || 50),
  );
  const module = c.req.query('module') ?? 'all';

  const rows: Array<{
    id: string;
    module: string;
    action: string;
    description: string;
    entity_id: string | null;
    entity_name: string | null;
    actor: string | null;
    created_at: string;
  }> = [];

  try {
    // ── audit_logs (real entries if any) ──────────────────────────────────────
    if (module === 'all') {
      const auditRows = await db
        .prepare(
          `SELECT id, table_name as module, action, new_data as description,
                  record_id as entity_id, partner_name as actor, created_at
           FROM audit_logs WHERE company_id = ?
           ORDER BY created_at DESC LIMIT ?`,
        )
        .bind(companyId, limit)
        .all<Record<string, unknown>>();

      for (const r of auditRows.results ?? []) {
        rows.push({
          id: r.id as string,
          module: r.module as string,
          action: r.action as string,
          description: `${r.action} on ${r.module}`,
          entity_id: r.entity_id as string | null,
          entity_name: null,
          actor: (r.actor as string) ?? null,
          created_at: r.created_at as string,
        });
      }
    }

    // ── Dairy: recent milk records ────────────────────────────────────────────
    if (module === 'all' || module === 'dairy') {
      const milkRows = await db
        .prepare(
          `SELECT mr.id, mr.collection_date,
                  (mr.morning_qty + mr.evening_qty) AS total_qty,
                  c.name as cow_name, mr.created_at
           FROM milk_records mr
           JOIN cows c ON c.id = mr.cow_id
           WHERE mr.company_id = ?
           ORDER BY mr.created_at DESC LIMIT ?`,
        )
        .bind(companyId, 20)
        .all<Record<string, unknown>>();

      for (const r of milkRows.results ?? []) {
        rows.push({
          id: `milk-${r.id}`,
          module: 'dairy',
          action: 'MILK_RECORD',
          description: `Milk recorded — ${r.cow_name}: ${Number(r.total_qty).toFixed(1)} L on ${r.collection_date}`,
          entity_id: r.id as string,
          entity_name: r.cow_name as string,
          actor: null,
          created_at: r.created_at as string,
        });
      }
    }

    // ── Dairy: recent cow additions ───────────────────────────────────────────
    if (module === 'all' || module === 'dairy') {
      const cowRows = await db
        .prepare(
          `SELECT id, name, tag_number, breed, status, created_at
           FROM cows WHERE company_id = ?
           ORDER BY created_at DESC LIMIT ?`,
        )
        .bind(companyId, 10)
        .all<Record<string, unknown>>();

      for (const r of cowRows.results ?? []) {
        rows.push({
          id: `cow-${r.id}`,
          module: 'dairy',
          action: 'COW_ADDED',
          description: `Cow registered — ${r.name} (${r.tag_number ?? '—'}) [${r.breed ?? '—'}]`,
          entity_id: r.id as string,
          entity_name: r.name as string,
          actor: null,
          created_at: r.created_at as string,
        });
      }
    }

    // ── Poultry: recent batches ───────────────────────────────────────────────
    if (module === 'all' || module === 'poultry') {
      const batchRows = await db
        .prepare(
          `SELECT id, batch_name, breed, status, initial_quantity, created_at
           FROM poultry_batches WHERE company_id = ?
           ORDER BY created_at DESC LIMIT ?`,
        )
        .bind(companyId, 10)
        .all<Record<string, unknown>>();

      for (const r of batchRows.results ?? []) {
        rows.push({
          id: `batch-${r.id}`,
          module: 'poultry',
          action: 'BATCH_CREATED',
          description: `Poultry batch started — ${r.batch_name} · ${r.initial_quantity} birds (${r.breed ?? '—'}) · ${r.status}`,
          entity_id: r.id as string,
          entity_name: r.batch_name as string,
          actor: null,
          created_at: r.created_at as string,
        });
      }
    }

    // ── Finance: recent bills ─────────────────────────────────────────────────
    if (module === 'all' || module === 'finance') {
      const billRows = await db
        .prepare(
          `SELECT b.id, b.bill_number, b.total_amount, b.status, b.created_at,
                  s.name as supplier_name
           FROM bills b
           LEFT JOIN suppliers s ON s.id = b.supplier_id
           WHERE b.company_id = ?
           ORDER BY b.created_at DESC LIMIT ?`,
        )
        .bind(companyId, 10)
        .all<Record<string, unknown>>();

      for (const r of billRows.results ?? []) {
        rows.push({
          id: `bill-${r.id}`,
          module: 'finance',
          action: 'BILL_CREATED',
          description: `Bill ${r.bill_number} · ₹${Number(r.total_amount).toLocaleString('en-IN')} from ${r.supplier_name ?? 'unknown'} · ${r.status}`,
          entity_id: r.id as string,
          entity_name: r.bill_number as string,
          actor: null,
          created_at: r.created_at as string,
        });
      }
    }

    // ── Finance: recent payments ──────────────────────────────────────────────
    if (module === 'all' || module === 'finance') {
      const payRows = await db
        .prepare(
          `SELECT id, payment_number, amount, payment_type, status, created_at
           FROM payments WHERE company_id = ?
           ORDER BY created_at DESC LIMIT ?`,
        )
        .bind(companyId, 10)
        .all<Record<string, unknown>>();

      for (const r of payRows.results ?? []) {
        rows.push({
          id: `pay-${r.id}`,
          module: 'finance',
          action: 'PAYMENT',
          description: `Payment ${r.payment_number} · ₹${Number(r.amount).toLocaleString('en-IN')} · ${r.payment_type} · ${r.status}`,
          entity_id: r.id as string,
          entity_name: r.payment_number as string,
          actor: null,
          created_at: r.created_at as string,
        });
      }
    }

    // ── Tasks ─────────────────────────────────────────────────────────────────
    if (module === 'all' || module === 'tasks') {
      const taskRows = await db
        .prepare(
          `SELECT id, title, priority, status, created_at
           FROM tasks WHERE company_id = ?
           ORDER BY created_at DESC LIMIT ?`,
        )
        .bind(companyId, 10)
        .all<Record<string, unknown>>();

      for (const r of taskRows.results ?? []) {
        rows.push({
          id: `task-${r.id}`,
          module: 'tasks',
          action: 'TASK_CREATED',
          description: `Task created — "${r.title}" [${r.priority} · ${r.status}]`,
          entity_id: r.id as string,
          entity_name: r.title as string,
          actor: null,
          created_at: r.created_at as string,
        });
      }
    }

    // ── Paper: recent production runs ─────────────────────────────────────────
    if (module === 'all' || module === 'paper') {
      const paperRows = await db
        .prepare(
          `SELECT pp.id, pp.production_date, pp.actual_output, pp.unit,
                  m.name as machine_name, pp.created_at
           FROM paper_production pp
           JOIN paper_machines m ON m.id = pp.machine_id
           WHERE pp.company_id = ?
           ORDER BY pp.created_at DESC LIMIT ?`,
        )
        .bind(companyId, 10)
        .all<Record<string, unknown>>();

      for (const r of paperRows.results ?? []) {
        rows.push({
          id: `paper-${r.id}`,
          module: 'paper',
          action: 'PRODUCTION',
          description: `Paper produced — ${r.actual_output ?? '—'} ${r.unit} on ${r.production_date} [${r.machine_name}]`,
          entity_id: r.id as string,
          entity_name: r.machine_name as string,
          actor: null,
          created_at: r.created_at as string,
        });
      }
    }

    // Sort all rows by created_at descending, then slice
    rows.sort((a, b) => (a.created_at > b.created_at ? -1 : 1));
    const page = rows.slice(offset, offset + limit);

    return c.json({ success: true, data: page, total: rows.length });
  } catch (err) {
    console.error('Activities error:', err);
    return c.json({ success: false, error: 'Failed to load activities' }, 500);
  }
});

export default activities;
