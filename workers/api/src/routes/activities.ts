import { Hono } from 'hono';
import { authMiddleware } from '../middleware/auth';
import { type Env, paginate } from '../lib/db';

const activities = new Hono<Env>();

type ActivityRow = {
  id: string;
  module: string;
  action: string;
  description: string;
  entity_id: string | null;
  entity_name: string | null;
  actor: string | null;
  created_at: string;
};

/** Safely run one D1 query; returns [] on any error */
async function safe<T>(fn: () => Promise<{ results: T[] }>): Promise<T[]> {
  try {
    const r = await fn();
    return r.results ?? [];
  } catch {
    return [];
  }
}

/**
 * GET /api/v1/activities
 * Returns a unified activity feed from multiple modules, most-recent first.
 */
activities.get('/', authMiddleware, async (c) => {
  const db = c.env.DB;
  const companyId = c.get('user').company_id;
  const { limit, offset } = paginate(
    Number(c.req.query('page') ?? 1),
    Number(c.req.query('limit') ?? 50),
  );

  const rows: ActivityRow[] = [];

  // ── Cows ────────────────────────────────────────────────────────────────────
  const cows = await safe(() =>
    db.prepare(`SELECT id, name, tag_number, breed, created_at FROM cows WHERE company_id = ? ORDER BY created_at DESC LIMIT 15`)
      .bind(companyId).all<Record<string, unknown>>()
  );
  for (const r of cows) {
    rows.push({
      id: `cow-${r.id}`,
      module: 'dairy',
      action: 'COW_ADDED',
      description: `Cow registered — ${r.name} (${r.tag_number ?? '—'}) · ${r.breed ?? '—'}`,
      entity_id: String(r.id),
      entity_name: String(r.name),
      actor: null,
      created_at: String(r.created_at),
    });
  }

  // ── Milk records ─────────────────────────────────────────────────────────────
  const milk = await safe(() =>
    db.prepare(`SELECT mr.id, mr.collection_date, (mr.morning_qty + mr.evening_qty) AS qty, mr.cow_id, mr.created_at FROM milk_records mr WHERE mr.company_id = ? ORDER BY mr.created_at DESC LIMIT 20`)
      .bind(companyId).all<Record<string, unknown>>()
  );
  for (const r of milk) {
    rows.push({
      id: `milk-${r.id}`,
      module: 'dairy',
      action: 'MILK_RECORD',
      description: `Milk recorded — ${Number(r.qty ?? 0).toFixed(1)} L on ${r.collection_date}`,
      entity_id: String(r.id),
      entity_name: String(r.collection_date),
      actor: null,
      created_at: String(r.created_at),
    });
  }

  // ── Poultry batches ──────────────────────────────────────────────────────────
  const batches = await safe(() =>
    db.prepare(`SELECT id, batch_name, breed, initial_quantity, status, created_at FROM poultry_batches WHERE company_id = ? ORDER BY created_at DESC LIMIT 10`)
      .bind(companyId).all<Record<string, unknown>>()
  );
  for (const r of batches) {
    rows.push({
      id: `batch-${r.id}`,
      module: 'poultry',
      action: 'BATCH_CREATED',
      description: `Batch started — ${r.batch_name} · ${r.initial_quantity} birds · ${r.status}`,
      entity_id: String(r.id),
      entity_name: String(r.batch_name),
      actor: null,
      created_at: String(r.created_at),
    });
  }

  // ── Bills ────────────────────────────────────────────────────────────────────
  const bills = await safe(() =>
    db.prepare(`SELECT id, bill_number, total_amount, status, created_at FROM bills WHERE company_id = ? ORDER BY created_at DESC LIMIT 10`)
      .bind(companyId).all<Record<string, unknown>>()
  );
  for (const r of bills) {
    rows.push({
      id: `bill-${r.id}`,
      module: 'finance',
      action: 'BILL_CREATED',
      description: `Bill ${r.bill_number} · ₹${Number(r.total_amount ?? 0).toLocaleString('en-IN')} · ${r.status}`,
      entity_id: String(r.id),
      entity_name: String(r.bill_number),
      actor: null,
      created_at: String(r.created_at),
    });
  }

  // ── Payments ─────────────────────────────────────────────────────────────────
  const payments = await safe(() =>
    db.prepare(`SELECT id, payment_number, amount, payment_type, status, created_at FROM payments WHERE company_id = ? ORDER BY created_at DESC LIMIT 10`)
      .bind(companyId).all<Record<string, unknown>>()
  );
  for (const r of payments) {
    rows.push({
      id: `pay-${r.id}`,
      module: 'finance',
      action: 'PAYMENT',
      description: `Payment ${r.payment_number} · ₹${Number(r.amount ?? 0).toLocaleString('en-IN')} · ${r.payment_type} · ${r.status}`,
      entity_id: String(r.id),
      entity_name: String(r.payment_number),
      actor: null,
      created_at: String(r.created_at),
    });
  }

  // ── Tasks ─────────────────────────────────────────────────────────────────────
  const tasks = await safe(() =>
    db.prepare(`SELECT id, title, priority, status, created_at FROM tasks WHERE company_id = ? ORDER BY created_at DESC LIMIT 10`)
      .bind(companyId).all<Record<string, unknown>>()
  );
  for (const r of tasks) {
    rows.push({
      id: `task-${r.id}`,
      module: 'tasks',
      action: 'TASK_CREATED',
      description: `Task — "${r.title}" [${r.priority} · ${r.status}]`,
      entity_id: String(r.id),
      entity_name: String(r.title),
      actor: null,
      created_at: String(r.created_at),
    });
  }

  // ── Paper production ─────────────────────────────────────────────────────────
  const paper = await safe(() =>
    db.prepare(`SELECT id, production_date, actual_output, unit, machine_id, created_at FROM paper_production WHERE company_id = ? ORDER BY created_at DESC LIMIT 10`)
      .bind(companyId).all<Record<string, unknown>>()
  );
  for (const r of paper) {
    rows.push({
      id: `paper-${r.id}`,
      module: 'paper',
      action: 'PRODUCTION',
      description: `Paper produced — ${r.actual_output ?? '—'} ${r.unit ?? 'kg'} on ${r.production_date}`,
      entity_id: String(r.id),
      entity_name: String(r.production_date),
      actor: null,
      created_at: String(r.created_at),
    });
  }

  // Sort all combined rows newest first
  rows.sort((a, b) => (a.created_at > b.created_at ? -1 : 1));
  const page = rows.slice(offset, offset + limit);

  return c.json({ success: true, data: page, total: rows.length });
});

export default activities;
