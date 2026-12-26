import { Hono } from 'hono';
import { z } from 'zod';
import { type Env, generateId, now, today } from '../lib/db';
import { authMiddleware } from '../middleware/auth';

const dung = new Hono<Env>();
dung.use('*', authMiddleware);

// ── Zod Schemas ────────────────────────────────────────────────────────────────

const SHED_ENUM = z.enum(['HR', 'LR']);
const DungCollectionSchema = z.object({
  collection_date: z.string(),
  collection_time: z.string().optional(),
  source_type: z.enum(['cow', 'calf', 'shed']),
  source_id: z.string().optional(),
  source_label: z.string().optional(),
  quantity: z.number().positive(),
  unit: z.string().optional().default('kg'),
  worker_id: z.string().optional(),
  storage_location: z.string().optional(),
  processing_type: z.string().optional(), // e.g. 'biogas', 'compost', 'direct_sale'
});

const DungSaleSchema = z.object({
  shed: SHED_ENUM.optional(),
  sale_date: z.string(),
  customer_id: z.string().optional(),
  customer_name: z.string().optional(),
  quantity: z.number().positive(),
  unit: z.string().optional().default('kg'),
  rate_per_unit: z.number().positive(),
  total_amount: z.number().positive(),
  amount_received: z.number().nonnegative().optional().default(0),
});

// ── Dung Collections ───────────────────────────────────────────────────────────

dung.get('/collections', async (c) => {
  try {
    const user = c.get('user');
    const db = c.env.DB;
    const { date_from, date_to, source_type } = c.req.query();

    let query = `SELECT * FROM dung_collections WHERE company_id = ?`;
    const binds: unknown[] = [user.company_id];

    if (source_type) {
      query += ` AND source_type = ?`;
      binds.push(source_type);
    }
    if (date_from) {
      query += ` AND collection_date >= ?`;
      binds.push(date_from);
    }
    if (date_to) {
      query += ` AND collection_date <= ?`;
      binds.push(date_to);
    }
    query += ` ORDER BY collection_date DESC, collection_time DESC`;

    const rows = await db.prepare(query).bind(...binds).all<Record<string, unknown>>();
    return c.json({ success: true, data: rows.results, count: rows.results.length });
  } catch (err) {
    console.error('GET /dung/collections error:', err);
    return c.json({ success: false, error: 'Failed to fetch dung collections' }, 500);
  }
});

dung.post('/collections', async (c) => {
  try {
    const user = c.get('user');
    const db = c.env.DB;
    const body = await c.req.json();
    const parsed = DungCollectionSchema.safeParse(body);
    if (!parsed.success) return c.json({ success: false, error: parsed.error.flatten() }, 400);

    const d = parsed.data;
    const id = generateId();
    const ts = now();

    await db
      .prepare(
        `INSERT INTO dung_collections
           (id, company_id, collection_date, collection_time, source_type,
            source_id, source_label, quantity, unit, worker_id,
            storage_location, processing_type, created_at)
         VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)`,
      )
      .bind(
        id, user.company_id, d.collection_date, d.collection_time ?? null,
        d.source_type, d.source_id ?? null, d.source_label ?? null,
        d.quantity, d.unit ?? 'kg', d.worker_id ?? null,
        d.storage_location ?? null, d.processing_type ?? null, ts,
      )
      .run();

    const row = await db
      .prepare(`SELECT * FROM dung_collections WHERE id = ?`)
      .bind(id)
      .first();
    return c.json({ success: true, data: row }, 201);
  } catch (err) {
    console.error('POST /dung/collections error:', err);
    return c.json({ success: false, error: 'Failed to record dung collection' }, 500);
  }
});

// ── Dung Sales ─────────────────────────────────────────────────────────────────

dung.get('/sales', async (c) => {
  try {
    const user = c.get('user');
    const db = c.env.DB;
    const { date_from, date_to } = c.req.query();

    let query = `SELECT * FROM dung_sales WHERE company_id = ?`;
    const binds: unknown[] = [user.company_id];

    if (date_from) {
      query += ` AND sale_date >= ?`;
      binds.push(date_from);
    }
    if (date_to) {
      query += ` AND sale_date <= ?`;
      binds.push(date_to);
    }
    query += ` ORDER BY sale_date DESC`;

    const rows = await db.prepare(query).bind(...binds).all<Record<string, unknown>>();
    return c.json({ success: true, data: rows.results, count: rows.results.length });
  } catch (err) {
    return c.json({ success: false, error: 'Failed to fetch dung sales' }, 500);
  }
});

dung.post('/sales', async (c) => {
  try {
    const user = c.get('user');
    const db = c.env.DB;
    const body = await c.req.json();
    const parsed = DungSaleSchema.safeParse(body);
    if (!parsed.success) return c.json({ success: false, error: parsed.error.flatten() }, 400);

    const d = parsed.data;
    const id = generateId();
    const ts = now();

    await db
      .prepare(
        `INSERT INTO dung_sales
           (id, company_id, sale_date, customer_id, customer_name, quantity, unit,
            rate_per_unit, total_amount, amount_received, shed, created_at)
         VALUES (?,?,?,?,?,?,?,?,?,?,?,?)`,
      )
      .bind(
        id, user.company_id, d.sale_date, d.customer_id ?? null, d.customer_name ?? null,
        d.quantity, d.unit ?? 'kg', d.rate_per_unit, d.total_amount,
        d.amount_received ?? 0, d.shed ?? null, ts,
      )
      .run();

    const row = await db.prepare(`SELECT * FROM dung_sales WHERE id = ?`).bind(id).first();
    return c.json({ success: true, data: row }, 201);
  } catch (err) {
    console.error('POST /dung/sales error:', err);
    return c.json({ success: false, error: 'Failed to record dung sale' }, 500);
  }
});

// ── Summary ────────────────────────────────────────────────────────────────────

dung.get('/summary', async (c) => {
  try {
    const user = c.get('user');
    const dateStr = today();

    const [daily, monthly, salesMonthly] = await c.env.DB.batch<Record<string, unknown>>([
      // Today's collection totals
      c.env.DB
        .prepare(
          `SELECT
             COALESCE(SUM(quantity), 0) AS total_collected,
             COUNT(*) AS collection_count
           FROM dung_collections
           WHERE company_id = ? AND collection_date = ?`,
        )
        .bind(user.company_id, dateStr),
      // Monthly collection totals
      c.env.DB
        .prepare(
          `SELECT
             COALESCE(SUM(quantity), 0) AS total_collected,
             COUNT(*) AS collection_count
           FROM dung_collections
           WHERE company_id = ?
             AND collection_date >= date('now', '-30 days')`,
        )
        .bind(user.company_id),
      // Monthly sales totals
      c.env.DB
        .prepare(
          `SELECT
             COALESCE(SUM(quantity), 0) AS total_sold,
             COALESCE(SUM(total_amount), 0) AS total_revenue,
             COALESCE(SUM(amount_received), 0) AS total_received,
             COUNT(*) AS sale_count
           FROM dung_sales
           WHERE company_id = ?
             AND sale_date >= date('now', '-30 days')`,
        )
        .bind(user.company_id),
    ]);

    return c.json({
      success: true,
      data: {
        today: {
          total_collected: (daily.results[0]?.total_collected as number) ?? 0,
          collection_count: (daily.results[0]?.collection_count as number) ?? 0,
        },
        last_30_days: {
          total_collected: (monthly.results[0]?.total_collected as number) ?? 0,
          collection_count: (monthly.results[0]?.collection_count as number) ?? 0,
          total_sold: (salesMonthly.results[0]?.total_sold as number) ?? 0,
          total_revenue: (salesMonthly.results[0]?.total_revenue as number) ?? 0,
          total_received: (salesMonthly.results[0]?.total_received as number) ?? 0,
          sale_count: (salesMonthly.results[0]?.sale_count as number) ?? 0,
        },
      },
    });
  } catch (err) {
    return c.json({ success: false, error: 'Failed to fetch dung summary' }, 500);
  }
});


const KG: Record<string, number> = { kg: 1, tonne: 1000 };

/**
 * GET /dung/ledger?from=&to= — shed-wise stock in kg: opening + collected - sold - disposed = closing.
 * A collection belongs to a shed when source_type='shed' and source_id (or label) is HR / LR.
 * Quantities in units that cannot be converted to kg (bags, loads, trolley) are reported separately, never guessed.
 */
dung.get('/ledger', async (c) => {
  const user = c.get('user');
  const { from = '0000-01-01', to = '9999-12-31' } = c.req.query();
  const db = c.env.DB;
  const col = await db.prepare(`SELECT collection_date d, COALESCE(NULLIF(source_id,''), source_label) s, source_type t, quantity q, unit u, processing_type p FROM dung_collections WHERE company_id = ? AND collection_date <= ?`)
    .bind(user.company_id, to).all<{ d: string; s: string | null; t: string; q: number; u: string; p: string | null }>();
  const sales = await db.prepare(`SELECT sale_date d, shed s, quantity q, unit u FROM dung_sales WHERE company_id = ? AND sale_date <= ?`)
    .bind(user.company_id, to).all<{ d: string; s: string | null; q: number; u: string }>();
  const keys = ['HR', 'LR', 'UNASSIGNED'];
  const out: Record<string, any> = {};
  for (const k of keys) out[k] = { opening: 0, collected: 0, sold: 0, disposed: 0, closing: 0, unconverted_units: 0 };
  const shedOf = (t: string | null, s: string | null) => (t === 'shed' || t == null) && (s === 'HR' || s === 'LR') ? s : 'UNASSIGNED';
  const add = (k: string, d: string, field: 'collected' | 'sold' | 'disposed', kg: number | null) => {
    if (kg == null) { out[k].unconverted_units += 1; return; }
    if (d < from) out[k].opening += field === 'collected' ? kg : -kg; else out[k][field] += kg;
  };
  for (const r of col.results) {
    const k = shedOf(r.t, r.s), f = KG[r.u];
    add(k, r.d, 'collected', f ? r.q * f : null);
    if (r.p === 'disposed') add(k, r.d, 'disposed', f ? r.q * f : null);
    if (r.p === 'sold') { /* sold quantity is recorded through /sales; do not double count */ }
  }
  for (const r of sales.results) add(r.s === 'HR' || r.s === 'LR' ? r.s : 'UNASSIGNED', r.d, 'sold', KG[r.u] ? r.q * KG[r.u] : null);
  for (const k of keys) { const o = out[k]; o.closing = o.opening + o.collected - o.sold - o.disposed; }
  return c.json({ success: true, data: { unit: 'kg', from, to, sheds: out } });
});

export default dung;
