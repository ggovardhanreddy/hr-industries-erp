import { Hono } from 'hono';
import { z } from 'zod';
import { type Env, generateId, now, today } from '../lib/db';
import { authMiddleware } from '../middleware/auth';

const calves = new Hono<Env>();
calves.use('*', authMiddleware);

// ── Zod Schemas ────────────────────────────────────────────────────────────────

const CalfSchema = z.object({
  calf_id: z.string().min(1),
  name: z.string().optional(),
  mother_id: z.string().optional(),
  birth_date: z.string(),
  sex: z.enum(['male', 'female']),
  breed: z.string().optional(),
  birth_weight_kg: z.number().nonnegative().optional(),
  photo_url: z.string().url().optional(),
  additional_photos: z.array(z.string()).optional(),
  shed: z.string().optional(),
  status: z.enum(['active', 'weaned', 'sold', 'dead']).optional().default('active'),
  health_status: z.enum(['healthy', 'sick', 'under_treatment', 'recovering']).optional(),
  qr_code: z.string().optional(),
  notes: z.string().optional(),
});

const WeightSchema = z.object({
  weigh_date: z.string(),
  weight_kg: z.number().positive(),
  notes: z.string().optional(),
});

const FeedingSchema = z.object({
  feed_date: z.string(),
  morning_qty: z.number().nonnegative().default(0),
  evening_qty: z.number().nonnegative().default(0),
  feed_type: z.string().optional(),
  notes: z.string().optional(),
});

const CalfHealthSchema = z.object({
  record_type: z.enum(['examination', 'vaccination', 'treatment', 'surgery', 'deworming']),
  record_date: z.string(),
  symptoms: z.string().optional(),
  diagnosis: z.string().optional(),
  treatment: z.string().optional(),
  medicines: z.array(z.unknown()).optional(),
  dosage: z.string().optional(),
  vet_name: z.string().optional(),
  vet_contact: z.string().optional(),
  next_visit_date: z.string().optional(),
  cost: z.number().nonnegative().optional().default(0),
  bill_id: z.string().optional(),
  notes: z.string().optional(),
});

// ── List Calves ────────────────────────────────────────────────────────────────

calves.get('/', async (c) => {
  try {
    const user = c.get('user');
    const db = c.env.DB;
    const { status, mother_id, shed } = c.req.query();

    let query = `
      SELECT ca.*, co.name AS mother_name
      FROM calves ca
      LEFT JOIN cows co ON co.id = ca.mother_id
      WHERE ca.company_id = ? AND ca.deleted_at IS NULL
    `;
    const binds: unknown[] = [user.company_id];

    if (status) {
      query += ` AND ca.status = ?`;
      binds.push(status);
    }
    if (mother_id) {
      query += ` AND ca.mother_id = ?`;
      binds.push(mother_id);
    }
    if (shed) {
      query += ` AND ca.shed = ?`;
      binds.push(shed);
    }
    query += ` ORDER BY ca.created_at DESC`;

    const rows = await db.prepare(query).bind(...binds).all<Record<string, unknown>>();
    return c.json({ success: true, data: rows.results, count: rows.results.length });
  } catch (err) {
    console.error('GET /calves error:', err);
    return c.json({ success: false, error: 'Failed to fetch calves' }, 500);
  }
});

// ── Create Calf ────────────────────────────────────────────────────────────────

calves.post('/', async (c) => {
  try {
    const user = c.get('user');
    const db = c.env.DB;
    const body = await c.req.json();
    const parsed = CalfSchema.safeParse(body);
    if (!parsed.success) return c.json({ success: false, error: parsed.error.flatten() }, 400);

    const d = parsed.data;
    const id = generateId();
    const ts = now();

    await db
      .prepare(
        `INSERT INTO calves
           (id, company_id, calf_id, name, mother_id, birth_date, sex,
            breed, birth_weight_kg, photo_url, additional_photos,
            shed, status, health_status, qr_code, notes,
            created_at, updated_at)
         VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
      )
      .bind(
        id,
        user.company_id,
        d.calf_id,
        d.name ?? null,
        d.mother_id ?? null,
        d.birth_date,
        d.sex,
        d.breed ?? null,
        d.birth_weight_kg ?? null,
        d.photo_url ?? null,
        JSON.stringify(d.additional_photos ?? []),
        d.shed ?? null,
        d.status ?? 'active',
        d.health_status ?? 'healthy',
        d.qr_code ?? null,
        d.notes ?? null,
        ts,
        ts,
      )
      .run();

    const row = await db
      .prepare(
        `SELECT ca.*, co.name AS mother_name
         FROM calves ca LEFT JOIN cows co ON co.id = ca.mother_id
         WHERE ca.id = ?`,
      )
      .bind(id)
      .first();
    return c.json({ success: true, data: row }, 201);
  } catch (err) {
    console.error('POST /calves error:', err);
    return c.json({ success: false, error: 'Failed to create calf' }, 500);
  }
});

// ── Get Calf ───────────────────────────────────────────────────────────────────

calves.get('/:id', async (c) => {
  try {
    const user = c.get('user');
    const db = c.env.DB;
    const row = await db
      .prepare(
        `SELECT ca.*, co.name AS mother_name
         FROM calves ca
         LEFT JOIN cows co ON co.id = ca.mother_id
         WHERE ca.id = ? AND ca.company_id = ? AND ca.deleted_at IS NULL`,
      )
      .bind(c.req.param('id'), user.company_id)
      .first();
    if (!row) return c.json({ success: false, error: 'Calf not found' }, 404);
    return c.json({ success: true, data: row });
  } catch (err) {
    return c.json({ success: false, error: 'Failed to fetch calf' }, 500);
  }
});

// ── Update Calf ────────────────────────────────────────────────────────────────

calves.patch('/:id', async (c) => {
  try {
    const user = c.get('user');
    const db = c.env.DB;
    const id = c.req.param('id');
    const body = await c.req.json();
    const parsed = CalfSchema.partial().safeParse(body);
    if (!parsed.success) return c.json({ success: false, error: parsed.error.flatten() }, 400);

    const d = parsed.data;
    const ts = now();
    const fields: string[] = [];
    const vals: unknown[] = [];

    for (const [k, v] of Object.entries(d)) {
      if (v !== undefined) {
        fields.push(`${k} = ?`);
        vals.push(k === 'additional_photos' ? JSON.stringify(v) : v);
      }
    }
    if (fields.length === 0) return c.json({ success: false, error: 'No fields to update' }, 400);

    fields.push('updated_at = ?');
    vals.push(ts, id, user.company_id);

    await db
      .prepare(`UPDATE calves SET ${fields.join(', ')} WHERE id = ? AND company_id = ?`)
      .bind(...vals)
      .run();

    const row = await db
      .prepare(
        `SELECT ca.*, co.name AS mother_name
         FROM calves ca LEFT JOIN cows co ON co.id = ca.mother_id
         WHERE ca.id = ?`,
      )
      .bind(id)
      .first();
    return c.json({ success: true, data: row });
  } catch (err) {
    return c.json({ success: false, error: 'Failed to update calf' }, 500);
  }
});

// ── Soft Delete Calf ───────────────────────────────────────────────────────────

calves.delete('/:id', async (c) => {
  try {
    const user = c.get('user');
    const db = c.env.DB;
    const id = c.req.param('id');
    const ts = now();
    await db
      .prepare(
        `UPDATE calves SET deleted_at = ?, updated_at = ?
         WHERE id = ? AND company_id = ?`,
      )
      .bind(ts, ts, id, user.company_id)
      .run();
    return c.json({ success: true, message: 'Calf soft-deleted' });
  } catch (err) {
    return c.json({ success: false, error: 'Failed to delete calf' }, 500);
  }
});

// ── Weight Records ─────────────────────────────────────────────────────────────

calves.get('/:id/weights', async (c) => {
  try {
    const user = c.get('user');
    const db = c.env.DB;
    const calfId = c.req.param('id');
    const rows = await db
      .prepare(
        `SELECT * FROM calf_weights
         WHERE company_id = ? AND calf_id = ?
         ORDER BY weigh_date DESC`,
      )
      .bind(user.company_id, calfId)
      .all<Record<string, unknown>>();
    return c.json({ success: true, data: rows.results });
  } catch (err) {
    return c.json({ success: false, error: 'Failed to fetch weight records' }, 500);
  }
});

calves.post('/:id/weights', async (c) => {
  try {
    const user = c.get('user');
    const db = c.env.DB;
    const calfId = c.req.param('id');
    const body = await c.req.json();
    const parsed = WeightSchema.safeParse(body);
    if (!parsed.success) return c.json({ success: false, error: parsed.error.flatten() }, 400);

    const d = parsed.data;
    const id = generateId();
    const ts = now();

    await db
      .prepare(
        `INSERT INTO calf_weights
           (id, company_id, calf_id, weigh_date, weight_kg, recorded_by, notes, created_at)
         VALUES (?,?,?,?,?,?,?,?)`,
      )
      .bind(id, user.company_id, calfId, d.weigh_date, d.weight_kg, null, d.notes ?? null, ts)
      .run();

    const row = await db.prepare(`SELECT * FROM calf_weights WHERE id = ?`).bind(id).first();
    return c.json({ success: true, data: row }, 201);
  } catch (err) {
    return c.json({ success: false, error: 'Failed to record weight' }, 500);
  }
});

// ── Milk Feeding Records ───────────────────────────────────────────────────────

calves.get('/:id/feeding', async (c) => {
  try {
    const user = c.get('user');
    const db = c.env.DB;
    const calfId = c.req.param('id');
    const rows = await db
      .prepare(
        `SELECT *, morning_qty + evening_qty AS total_qty
         FROM calf_milk_feeding
         WHERE company_id = ? AND calf_id = ?
         ORDER BY feed_date DESC LIMIT 90`,
      )
      .bind(user.company_id, calfId)
      .all<Record<string, unknown>>();
    return c.json({ success: true, data: rows.results });
  } catch (err) {
    return c.json({ success: false, error: 'Failed to fetch feeding records' }, 500);
  }
});

calves.post('/:id/feeding', async (c) => {
  try {
    const user = c.get('user');
    const db = c.env.DB;
    const calfId = c.req.param('id');
    const body = await c.req.json();
    const parsed = FeedingSchema.safeParse(body);
    if (!parsed.success) return c.json({ success: false, error: parsed.error.flatten() }, 400);

    const d = parsed.data;
    const id = generateId();
    const ts = now();

    await db
      .prepare(
        `INSERT INTO calf_milk_feeding
           (id, company_id, calf_id, feed_date, morning_qty, evening_qty,
            feed_type, recorded_by, notes, created_at)
         VALUES (?,?,?,?,?,?,?,?,?,?)`,
      )
      .bind(
        id, user.company_id, calfId, d.feed_date,
        d.morning_qty, d.evening_qty,
        d.feed_type ?? null, null, d.notes ?? null, ts,
      )
      .run();

    const row = await db
      .prepare(
        `SELECT *, morning_qty + evening_qty AS total_qty FROM calf_milk_feeding WHERE id = ?`,
      )
      .bind(id)
      .first();
    return c.json({ success: true, data: row }, 201);
  } catch (err) {
    return c.json({ success: false, error: 'Failed to record feeding' }, 500);
  }
});

// ── Health Records (reuses cow_health_records table) ──────────────────────────

calves.get('/:id/health', async (c) => {
  try {
    const user = c.get('user');
    const db = c.env.DB;
    const calfId = c.req.param('id');
    const rows = await db
      .prepare(
        `SELECT * FROM cow_health_records
         WHERE company_id = ? AND cow_id = ?
         ORDER BY record_date DESC`,
      )
      .bind(user.company_id, calfId)
      .all<Record<string, unknown>>();
    return c.json({ success: true, data: rows.results });
  } catch (err) {
    return c.json({ success: false, error: 'Failed to fetch health records' }, 500);
  }
});

calves.post('/:id/health', async (c) => {
  try {
    const user = c.get('user');
    const db = c.env.DB;
    const calfId = c.req.param('id');
    const body = await c.req.json();
    const parsed = CalfHealthSchema.safeParse(body);
    if (!parsed.success) return c.json({ success: false, error: parsed.error.flatten() }, 400);

    const d = parsed.data;
    const id = generateId();
    const ts = now();

    await db
      .prepare(
        `INSERT INTO cow_health_records
           (id, company_id, cow_id, record_type, record_date,
            symptoms, diagnosis, treatment, medicines, dosage,
            vet_name, vet_contact, next_visit_date, cost, bill_id,
            notes, created_at)
         VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
      )
      .bind(
        id, user.company_id, calfId, d.record_type, d.record_date,
        d.symptoms ?? null, d.diagnosis ?? null, d.treatment ?? null,
        JSON.stringify(d.medicines ?? []), d.dosage ?? null,
        d.vet_name ?? null, d.vet_contact ?? null, d.next_visit_date ?? null,
        d.cost, d.bill_id ?? null, d.notes ?? null, ts,
      )
      .run();

    const row = await db
      .prepare(`SELECT * FROM cow_health_records WHERE id = ?`)
      .bind(id)
      .first();
    return c.json({ success: true, data: row }, 201);
  } catch (err) {
    return c.json({ success: false, error: 'Failed to create health record' }, 500);
  }
});

export default calves;
