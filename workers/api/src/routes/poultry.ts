import { Hono } from 'hono';
import { z } from 'zod';
import { type Env, generateId, now, today } from '../lib/db';
import { authMiddleware } from '../middleware/auth';

const poultry = new Hono<Env>();
poultry.use('*', authMiddleware);

// ── Zod Schemas ────────────────────────────────────────────────────────────────

const BatchSchema = z.object({
  batch_id: z.string().min(1),
  batch_name: z.string().min(1),
  breed: z.string().optional(),
  bird_type: z.enum(['broiler', 'layer', 'breeder', 'other']).optional(),
  supplier_id: z.string().optional(),
  arrival_date: z.string(),
  initial_quantity: z.number().int().positive(),
  purchase_rate: z.number().nonnegative().optional(),
  house_location: z.string().optional(),
  expected_cycle_days: z.number().int().optional(),
  status: z.enum(['active', 'closed', 'sold']).optional(),
  notes: z.string().optional(),
});

const BirdCountSchema = z.object({
  record_date: z.string(),
  opening_count: z.number().int().nonnegative(),
  birds_received: z.number().int().nonnegative().optional().default(0),
  mortality: z.number().int().nonnegative().optional().default(0),
  mortality_reason: z.string().optional(),
  birds_sold: z.number().int().nonnegative().optional().default(0),
  birds_transferred: z.number().int().nonnegative().optional().default(0),
});

const EggSchema = z.object({
  collection_date: z.string(),
  morning_count: z.number().int().nonnegative(),
  evening_count: z.number().int().nonnegative(),
  damaged_eggs: z.number().int().nonnegative().optional().default(0),
  rejected_eggs: z.number().int().nonnegative().optional().default(0),
  dispatched_eggs: z.number().int().nonnegative().optional().default(0),
  customer_id: z.string().optional(),
});

const FeedSchema = z.object({
  feed_date: z.string(),
  feed_type: z.string(),
  quantity_kg: z.number().positive(),
  unit_cost: z.number().nonnegative().optional(),
  supplier_id: z.string().optional(),
  notes: z.string().optional(),
});

// ── Batches ───────────────────────────────────────────────────────────────────

poultry.get('/batches', async (c) => {
  try {
    const user = c.get('user');
    const db = c.env.DB;
    const { status } = c.req.query();

    let query = `SELECT * FROM poultry_batches WHERE company_id = ? AND deleted_at IS NULL`;
    const binds: unknown[] = [user.company_id];

    if (status) { query += ` AND status = ?`; binds.push(status); }
    query += ` ORDER BY created_at DESC`;

    const rows = await db.prepare(query).bind(...binds).all<Record<string, unknown>>();
    return c.json({ success: true, data: rows.results, count: rows.results.length });
  } catch (err) {
    return c.json({ success: false, error: 'Failed to fetch batches' }, 500);
  }
});

poultry.post('/batches', async (c) => {
  try {
    const user = c.get('user');
    const db = c.env.DB;
    const body = await c.req.json();
    const parsed = BatchSchema.safeParse(body);
    if (!parsed.success) return c.json({ success: false, error: parsed.error.flatten() }, 400);

    const d = parsed.data;
    const id = generateId();
    const ts = now();

    await db
      .prepare(
        `INSERT INTO poultry_batches (id, company_id, batch_id, batch_name, breed, bird_type,
           supplier_id, arrival_date, initial_quantity, purchase_rate, house_location,
           expected_cycle_days, status, notes, created_at, updated_at)
         VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
      )
      .bind(
        id, user.company_id, d.batch_id, d.batch_name, d.breed ?? null,
        d.bird_type ?? null, d.supplier_id ?? null, d.arrival_date,
        d.initial_quantity, d.purchase_rate ?? null, d.house_location ?? null,
        d.expected_cycle_days ?? null, d.status ?? 'active', d.notes ?? null, ts, ts,
      )
      .run();

    const row = await db.prepare(`SELECT * FROM poultry_batches WHERE id = ?`).bind(id).first();
    return c.json({ success: true, data: row }, 201);
  } catch (err) {
    return c.json({ success: false, error: 'Failed to create batch' }, 500);
  }
});

poultry.get('/batches/:id', async (c) => {
  try {
    const user = c.get('user');
    const db = c.env.DB;
    const row = await db
      .prepare(`SELECT * FROM poultry_batches WHERE id = ? AND company_id = ? AND deleted_at IS NULL`)
      .bind(c.req.param('id'), user.company_id)
      .first();
    if (!row) return c.json({ success: false, error: 'Batch not found' }, 404);
    return c.json({ success: true, data: row });
  } catch (err) {
    return c.json({ success: false, error: 'Failed to fetch batch' }, 500);
  }
});

poultry.patch('/batches/:id', async (c) => {
  try {
    const user = c.get('user');
    const db = c.env.DB;
    const id = c.req.param('id');
    const body = await c.req.json();
    const parsed = BatchSchema.partial().safeParse(body);
    if (!parsed.success) return c.json({ success: false, error: parsed.error.flatten() }, 400);

    const d = parsed.data;
    const ts = now();
    const fields: string[] = [];
    const vals: unknown[] = [];

    for (const [k, v] of Object.entries(d)) {
      if (v !== undefined) { fields.push(`${k} = ?`); vals.push(v); }
    }
    if (fields.length === 0) return c.json({ success: false, error: 'No fields to update' }, 400);

    fields.push('updated_at = ?');
    vals.push(ts, id, user.company_id);

    await db
      .prepare(`UPDATE poultry_batches SET ${fields.join(', ')} WHERE id = ? AND company_id = ?`)
      .bind(...vals)
      .run();

    const row = await db.prepare(`SELECT * FROM poultry_batches WHERE id = ?`).bind(id).first();
    return c.json({ success: true, data: row });
  } catch (err) {
    return c.json({ success: false, error: 'Failed to update batch' }, 500);
  }
});

// ── Bird Counts ───────────────────────────────────────────────────────────────

poultry.get('/batches/:id/birds', async (c) => {
  try {
    const user = c.get('user');
    const db = c.env.DB;
    const batchId = c.req.param('id');
    const rows = await db
      .prepare(
        `SELECT *,
           opening_count + birds_received - mortality - birds_sold - birds_transferred AS closing_count
         FROM poultry_bird_counts
         WHERE company_id = ? AND batch_id = ?
         ORDER BY record_date DESC LIMIT 60`,
      )
      .bind(user.company_id, batchId)
      .all<Record<string, unknown>>();
    return c.json({ success: true, data: rows.results });
  } catch (err) {
    return c.json({ success: false, error: 'Failed to fetch bird counts' }, 500);
  }
});

poultry.post('/batches/:id/birds', async (c) => {
  try {
    const user = c.get('user');
    const db = c.env.DB;
    const batchId = c.req.param('id');
    const body = await c.req.json();
    const parsed = BirdCountSchema.safeParse(body);
    if (!parsed.success) return c.json({ success: false, error: parsed.error.flatten() }, 400);

    const d = parsed.data;
    const id = generateId();
    const ts = now();

    await db
      .prepare(
        `INSERT INTO poultry_bird_counts (id, company_id, batch_id, record_date,
           opening_count, birds_received, mortality, mortality_reason, birds_sold,
           birds_transferred, recorded_by, created_at)
         VALUES (?,?,?,?,?,?,?,?,?,?,?,?)`,
      )
      .bind(
        id, user.company_id, batchId, d.record_date, d.opening_count,
        d.birds_received, d.mortality, d.mortality_reason ?? null,
        d.birds_sold, d.birds_transferred, user.id, ts,
      )
      .run();

    const row = await db
      .prepare(
        `SELECT *, opening_count + birds_received - mortality - birds_sold - birds_transferred AS closing_count
         FROM poultry_bird_counts WHERE id = ?`,
      )
      .bind(id)
      .first();
    return c.json({ success: true, data: row }, 201);
  } catch (err) {
    return c.json({ success: false, error: 'Failed to record bird count' }, 500);
  }
});

// ── Egg Collections ───────────────────────────────────────────────────────────

poultry.get('/batches/:id/eggs', async (c) => {
  try {
    const user = c.get('user');
    const db = c.env.DB;
    const batchId = c.req.param('id');
    const rows = await db
      .prepare(
        `SELECT *,
           morning_count + evening_count AS total_eggs,
           morning_count + evening_count - damaged_eggs - rejected_eggs AS saleable_eggs
         FROM egg_collections
         WHERE company_id = ? AND batch_id = ?
         ORDER BY collection_date DESC LIMIT 90`,
      )
      .bind(user.company_id, batchId)
      .all<Record<string, unknown>>();
    return c.json({ success: true, data: rows.results });
  } catch (err) {
    return c.json({ success: false, error: 'Failed to fetch egg collections' }, 500);
  }
});

poultry.post('/batches/:id/eggs', async (c) => {
  try {
    const user = c.get('user');
    const db = c.env.DB;
    const batchId = c.req.param('id');
    const body = await c.req.json();
    const parsed = EggSchema.safeParse(body);
    if (!parsed.success) return c.json({ success: false, error: parsed.error.flatten() }, 400);

    const d = parsed.data;
    const batchRow = await db.prepare(`SELECT id FROM poultry_batches WHERE id = ? AND company_id = ?`).bind(batchId, user.company_id).first();
    if (!batchRow) return c.json({ success: false, error: 'Batch not found' }, 404);
    const id = generateId();
    const ts = now();

    // One record per batch per day: a retry updates it rather than failing or duplicating.
    await db
      .prepare(
        `INSERT INTO egg_collections (id, company_id, batch_id, collection_date,
           morning_count, evening_count, damaged_eggs, rejected_eggs,
           dispatched_eggs, customer_id, recorded_by, created_at)
         VALUES (?,?,?,?,?,?,?,?,?,?,?,?)
         ON CONFLICT(company_id, batch_id, collection_date) DO UPDATE SET
           morning_count = excluded.morning_count, evening_count = excluded.evening_count,
           damaged_eggs = excluded.damaged_eggs, rejected_eggs = excluded.rejected_eggs,
           dispatched_eggs = excluded.dispatched_eggs, customer_id = excluded.customer_id`,
      )
      .bind(
        id, user.company_id, batchId, d.collection_date,
        d.morning_count, d.evening_count, d.damaged_eggs, d.rejected_eggs,
        d.dispatched_eggs, d.customer_id ?? null, user.id, ts,
      )
      .run();

    const row = await db
      .prepare(
        `SELECT *, morning_count + evening_count AS total_eggs,
           morning_count + evening_count - damaged_eggs - rejected_eggs AS saleable_eggs
         FROM egg_collections WHERE company_id = ? AND batch_id = ? AND collection_date = ?`,
      )
      .bind(user.company_id, batchId, d.collection_date)
      .first();
    return c.json({ success: true, data: row }, 201);
  } catch (err) {
    return c.json({ success: false, error: 'Failed to record egg collection' }, 500);
  }
});

// ── Feed Records ──────────────────────────────────────────────────────────────

poultry.get('/batches/:id/feed', async (c) => {
  try {
    const user = c.get('user');
    const db = c.env.DB;
    const batchId = c.req.param('id');
    const rows = await db
      .prepare(
        `SELECT * FROM poultry_feed_records
         WHERE company_id = ? AND batch_id = ?
         ORDER BY feed_date DESC`,
      )
      .bind(user.company_id, batchId)
      .all<Record<string, unknown>>();
    return c.json({ success: true, data: rows.results });
  } catch (err) {
    return c.json({ success: false, error: 'Failed to fetch feed records' }, 500);
  }
});

poultry.post('/batches/:id/feed', async (c) => {
  try {
    const user = c.get('user');
    const db = c.env.DB;
    const batchId = c.req.param('id');
    const body = await c.req.json();
    const parsed = FeedSchema.safeParse(body);
    if (!parsed.success) return c.json({ success: false, error: parsed.error.flatten() }, 400);

    const d = parsed.data;
    const id = generateId();
    const ts = now();

    await db
      .prepare(
        `INSERT INTO poultry_feed_records (id, company_id, batch_id, feed_date,
           feed_type, quantity_kg, unit_cost, supplier_id, recorded_by, notes, created_at)
         VALUES (?,?,?,?,?,?,?,?,?,?,?)`,
      )
      .bind(
        id, user.company_id, batchId, d.feed_date, d.feed_type,
        d.quantity_kg, d.unit_cost ?? null, d.supplier_id ?? null,
        user.id, d.notes ?? null, ts,
      )
      .run();

    const row = await db
      .prepare(`SELECT * FROM poultry_feed_records WHERE id = ?`)
      .bind(id)
      .first();
    return c.json({ success: true, data: row }, 201);
  } catch (err) {
    return c.json({ success: false, error: 'Failed to record feed' }, 500);
  }
});

// ── Egg Today ─────────────────────────────────────────────────────────────────

poultry.get('/eggs/today', async (c) => {
  try {
    const user = c.get('user');
    const db = c.env.DB;
    const dateStr = today();

    const row = await db
      .prepare(
        `SELECT
           COUNT(DISTINCT batch_id) AS batches,
           COALESCE(SUM(morning_count + evening_count), 0) AS total_eggs,
           COALESCE(SUM(damaged_eggs + rejected_eggs), 0) AS waste_eggs,
           COALESCE(SUM(morning_count + evening_count - damaged_eggs - rejected_eggs), 0) AS saleable_eggs,
           COALESCE(SUM(dispatched_eggs), 0) AS dispatched_eggs
         FROM egg_collections
         WHERE company_id = ? AND collection_date = ?`,
      )
      .bind(user.company_id, dateStr)
      .first<Record<string, number>>();

    return c.json({ success: true, data: row, date: dateStr });
  } catch (err) {
    return c.json({ success: false, error: 'Failed to fetch today\'s eggs' }, 500);
  }
});

export default poultry;
