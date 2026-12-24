import { Hono } from 'hono';
import { z } from 'zod';
import { type Env, generateId, now, today } from '../lib/db';
import { authMiddleware } from '../middleware/auth';

const dairy = new Hono<Env>();
dairy.use('*', authMiddleware);

// ── Zod Schemas ────────────────────────────────────────────────────────────────

const CowSchema = z.object({
  cow_id: z.string().min(1),
  ear_tag: z.string().optional(),
  name: z.string().optional(),
  breed: z.string().optional(),
  birth_date: z.string().optional(),
  purchase_date: z.string().optional(),
  purchase_price: z.number().nonnegative().optional(),
  seller_id: z.string().optional(),
  shed: z.string().optional(),
  section: z.string().optional(),
  lactation_no: z.number().int().nonnegative().optional(),
  status: z.enum(['active', 'dry', 'pregnant', 'sold', 'dead']).optional(),
  photo_url: z.string().url().optional(),
  notes: z.string().optional(),
});

const MilkRecordSchema = z.object({
  collection_date: z.string(),
  morning_qty: z.number().nonnegative(),
  evening_qty: z.number().nonnegative(),
  rejected_qty: z.number().nonnegative().optional().default(0),
  fat_percent: z.number().optional(),
  snf_percent: z.number().optional(),
  notes: z.string().optional(),
});

const HealthRecordSchema = z.object({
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

const BreedingRecordSchema = z.object({
  event_type: z.enum(['heat', 'insemination', 'pregnancy_check', 'calving', 'abortion']),
  event_date: z.string(),
  bull_name: z.string().optional(),
  semen_type: z.string().optional(),
  pregnancy_confirmed: z.boolean().optional(),
  expected_calving: z.string().optional(),
  actual_calving: z.string().optional(),
  calf_id: z.string().optional(),
  outcome: z.string().optional(),
  notes: z.string().optional(),
});

// ── Cows ──────────────────────────────────────────────────────────────────────

dairy.get('/cows', async (c) => {
  try {
    const user = c.get('user');
    const db = c.env.DB;
    const { status, shed } = c.req.query();

    let query = `SELECT * FROM cows WHERE company_id = ? AND deleted_at IS NULL`;
    const binds: unknown[] = [user.company_id];

    if (status) {
      query += ` AND status = ?`;
      binds.push(status);
    }
    if (shed) {
      query += ` AND shed = ?`;
      binds.push(shed);
    }
    query += ` ORDER BY created_at DESC`;

    const rows = await db.prepare(query).bind(...binds).all<Record<string, unknown>>();
    return c.json({ success: true, data: rows.results, count: rows.results.length });
  } catch (err) {
    console.error('GET /cows error:', err);
    return c.json({ success: false, error: 'Failed to fetch cows' }, 500);
  }
});

dairy.post('/cows', async (c) => {
  try {
    const user = c.get('user');
    const db = c.env.DB;
    const body = await c.req.json();
    const parsed = CowSchema.safeParse(body);
    if (!parsed.success) return c.json({ success: false, error: parsed.error.flatten() }, 400);

    const d = parsed.data;
    const id = generateId();
    const ts = now();

    await db
      .prepare(
        `INSERT INTO cows (id, company_id, cow_id, ear_tag, name, breed, birth_date,
           purchase_date, purchase_price, seller_id, shed, section, lactation_no,
           status, photo_url, notes, created_at, updated_at)
         VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
      )
      .bind(
        id, user.company_id, d.cow_id, d.ear_tag ?? null, d.name ?? null,
        d.breed ?? null, d.birth_date ?? null, d.purchase_date ?? null,
        d.purchase_price ?? null, d.seller_id ?? null, d.shed ?? null,
        d.section ?? null, d.lactation_no ?? 0, d.status ?? 'active',
        d.photo_url ?? null, d.notes ?? null, ts, ts,
      )
      .run();

    const row = await db.prepare(`SELECT * FROM cows WHERE id = ?`).bind(id).first();
    return c.json({ success: true, data: row }, 201);
  } catch (err) {
    console.error('POST /cows error:', err);
    return c.json({ success: false, error: 'Failed to create cow' }, 500);
  }
});

dairy.get('/cows/:id', async (c) => {
  try {
    const user = c.get('user');
    const db = c.env.DB;
    const row = await db
      .prepare(`SELECT * FROM cows WHERE id = ? AND company_id = ? AND deleted_at IS NULL`)
      .bind(c.req.param('id'), user.company_id)
      .first();
    if (!row) return c.json({ success: false, error: 'Cow not found' }, 404);
    return c.json({ success: true, data: row });
  } catch (err) {
    return c.json({ success: false, error: 'Failed to fetch cow' }, 500);
  }
});

dairy.patch('/cows/:id', async (c) => {
  try {
    const user = c.get('user');
    const db = c.env.DB;
    const id = c.req.param('id');
    const body = await c.req.json();
    const parsed = CowSchema.partial().safeParse(body);
    if (!parsed.success) return c.json({ success: false, error: parsed.error.flatten() }, 400);

    const d = parsed.data;
    const ts = now();
    const fields: string[] = [];
    const vals: unknown[] = [];

    for (const [k, v] of Object.entries(d)) {
      if (v !== undefined) {
        fields.push(`${k} = ?`);
        vals.push(v);
      }
    }
    if (fields.length === 0) return c.json({ success: false, error: 'No fields to update' }, 400);

    fields.push('updated_at = ?');
    vals.push(ts, id, user.company_id);

    await db
      .prepare(`UPDATE cows SET ${fields.join(', ')} WHERE id = ? AND company_id = ?`)
      .bind(...vals)
      .run();

    const row = await db.prepare(`SELECT * FROM cows WHERE id = ?`).bind(id).first();
    return c.json({ success: true, data: row });
  } catch (err) {
    return c.json({ success: false, error: 'Failed to update cow' }, 500);
  }
});

dairy.delete('/cows/:id', async (c) => {
  try {
    const user = c.get('user');
    const db = c.env.DB;
    const id = c.req.param('id');
    const ts = now();
    await db
      .prepare(
        `UPDATE cows SET deleted_at = ?, status = 'sold', updated_at = ?
         WHERE id = ? AND company_id = ?`,
      )
      .bind(ts, ts, id, user.company_id)
      .run();
    return c.json({ success: true, message: 'Cow soft-deleted' });
  } catch (err) {
    return c.json({ success: false, error: 'Failed to delete cow' }, 500);
  }
});

// ── Milk Records ──────────────────────────────────────────────────────────────

dairy.get('/cows/:id/milk', async (c) => {
  try {
    const user = c.get('user');
    const db = c.env.DB;
    const cowId = c.req.param('id');
    const rows = await db
      .prepare(
        `SELECT *, morning_qty + evening_qty AS total_qty
         FROM milk_records
         WHERE company_id = ? AND cow_id = ?
         ORDER BY collection_date DESC LIMIT 90`,
      )
      .bind(user.company_id, cowId)
      .all<Record<string, unknown>>();
    return c.json({ success: true, data: rows.results });
  } catch (err) {
    return c.json({ success: false, error: 'Failed to fetch milk records' }, 500);
  }
});

dairy.post('/cows/:id/milk', async (c) => {
  try {
    const user = c.get('user');
    const db = c.env.DB;
    const cowId = c.req.param('id');
    const body = await c.req.json();
    const parsed = MilkRecordSchema.safeParse(body);
    if (!parsed.success) return c.json({ success: false, error: parsed.error.flatten() }, 400);

    const d = parsed.data;
    const id = generateId();
    const ts = now();

    await db
      .prepare(
        `INSERT INTO milk_records (id, company_id, cow_id, collection_date,
           morning_qty, evening_qty, rejected_qty, fat_percent, snf_percent,
           recorded_by, notes, created_at)
         VALUES (?,?,?,?,?,?,?,?,?,?,?,?)`,
      )
      .bind(
        id, user.company_id, cowId, d.collection_date,
        d.morning_qty, d.evening_qty, d.rejected_qty,
        d.fat_percent ?? null, d.snf_percent ?? null,
        user.id, d.notes ?? null, ts,
      )
      .run();

    const row = await db
      .prepare(`SELECT *, morning_qty + evening_qty AS total_qty FROM milk_records WHERE id = ?`)
      .bind(id)
      .first();
    return c.json({ success: true, data: row }, 201);
  } catch (err) {
    return c.json({ success: false, error: 'Failed to record milk' }, 500);
  }
});

// ── Health Records ────────────────────────────────────────────────────────────

dairy.get('/cows/:id/health', async (c) => {
  try {
    const user = c.get('user');
    const db = c.env.DB;
    const cowId = c.req.param('id');
    const rows = await db
      .prepare(
        `SELECT * FROM cow_health_records
         WHERE company_id = ? AND cow_id = ?
         ORDER BY record_date DESC`,
      )
      .bind(user.company_id, cowId)
      .all<Record<string, unknown>>();
    return c.json({ success: true, data: rows.results });
  } catch (err) {
    return c.json({ success: false, error: 'Failed to fetch health records' }, 500);
  }
});

dairy.post('/cows/:id/health', async (c) => {
  try {
    const user = c.get('user');
    const db = c.env.DB;
    const cowId = c.req.param('id');
    const body = await c.req.json();
    const parsed = HealthRecordSchema.safeParse(body);
    if (!parsed.success) return c.json({ success: false, error: parsed.error.flatten() }, 400);

    const d = parsed.data;
    const id = generateId();
    const ts = now();

    await db
      .prepare(
        `INSERT INTO cow_health_records (id, company_id, cow_id, record_type,
           record_date, symptoms, diagnosis, treatment, medicines, dosage,
           vet_name, vet_contact, next_visit_date, cost, bill_id, notes, created_at)
         VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
      )
      .bind(
        id, user.company_id, cowId, d.record_type, d.record_date,
        d.symptoms ?? null, d.diagnosis ?? null, d.treatment ?? null,
        JSON.stringify(d.medicines ?? []), d.dosage ?? null,
        d.vet_name ?? null, d.vet_contact ?? null, d.next_visit_date ?? null,
        d.cost, d.bill_id ?? null, d.notes ?? null, ts,
      )
      .run();

    const row = await db.prepare(`SELECT * FROM cow_health_records WHERE id = ?`).bind(id).first();
    return c.json({ success: true, data: row }, 201);
  } catch (err) {
    return c.json({ success: false, error: 'Failed to create health record' }, 500);
  }
});

// ── Breeding Records ──────────────────────────────────────────────────────────

dairy.get('/cows/:id/breeding', async (c) => {
  try {
    const user = c.get('user');
    const db = c.env.DB;
    const cowId = c.req.param('id');
    const rows = await db
      .prepare(
        `SELECT * FROM cow_breeding_records
         WHERE company_id = ? AND cow_id = ?
         ORDER BY event_date DESC`,
      )
      .bind(user.company_id, cowId)
      .all<Record<string, unknown>>();
    return c.json({ success: true, data: rows.results });
  } catch (err) {
    return c.json({ success: false, error: 'Failed to fetch breeding records' }, 500);
  }
});

dairy.post('/cows/:id/breeding', async (c) => {
  try {
    const user = c.get('user');
    const db = c.env.DB;
    const cowId = c.req.param('id');
    const body = await c.req.json();
    const parsed = BreedingRecordSchema.safeParse(body);
    if (!parsed.success) return c.json({ success: false, error: parsed.error.flatten() }, 400);

    const d = parsed.data;
    const id = generateId();
    const ts = now();

    await db
      .prepare(
        `INSERT INTO cow_breeding_records (id, company_id, cow_id, event_type,
           event_date, bull_name, semen_type, pregnancy_confirmed, expected_calving,
           actual_calving, calf_id, outcome, notes, created_at)
         VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
      )
      .bind(
        id, user.company_id, cowId, d.event_type, d.event_date,
        d.bull_name ?? null, d.semen_type ?? null,
        d.pregnancy_confirmed != null ? (d.pregnancy_confirmed ? 1 : 0) : null,
        d.expected_calving ?? null, d.actual_calving ?? null,
        d.calf_id ?? null, d.outcome ?? null, d.notes ?? null, ts,
      )
      .run();

    const row = await db
      .prepare(`SELECT * FROM cow_breeding_records WHERE id = ?`)
      .bind(id)
      .first();
    return c.json({ success: true, data: row }, 201);
  } catch (err) {
    return c.json({ success: false, error: 'Failed to create breeding record' }, 500);
  }
});

// ── Milk Summary ──────────────────────────────────────────────────────────────

dairy.get('/milk/today', async (c) => {
  try {
    const user = c.get('user');
    const db = c.env.DB;
    const dateStr = today();
    const row = await db
      .prepare(
        `SELECT
           COUNT(DISTINCT cow_id) AS cows_milked,
           COALESCE(SUM(morning_qty), 0) AS morning_total,
           COALESCE(SUM(evening_qty), 0) AS evening_total,
           COALESCE(SUM(morning_qty + evening_qty), 0) AS total_milk,
           COALESCE(SUM(rejected_qty), 0) AS rejected_total
         FROM milk_records
         WHERE company_id = ? AND collection_date = ?`,
      )
      .bind(user.company_id, dateStr)
      .first<Record<string, number>>();
    return c.json({ success: true, data: row, date: dateStr });
  } catch (err) {
    return c.json({ success: false, error: 'Failed to fetch today\'s milk' }, 500);
  }
});

dairy.get('/milk/summary', async (c) => {
  try {
    const user = c.get('user');
    const db = c.env.DB;
    const rows = await db
      .prepare(
        `SELECT
           collection_date,
           COUNT(DISTINCT cow_id) AS cows_milked,
           COALESCE(SUM(morning_qty + evening_qty), 0) AS total_milk,
           COALESCE(SUM(rejected_qty), 0) AS rejected_qty,
           COALESCE(AVG(fat_percent), 0) AS avg_fat,
           COALESCE(AVG(snf_percent), 0) AS avg_snf
         FROM milk_records
         WHERE company_id = ?
           AND collection_date >= date('now', '-30 days')
         GROUP BY collection_date
         ORDER BY collection_date DESC`,
      )
      .bind(user.company_id)
      .all<Record<string, unknown>>();
    return c.json({ success: true, data: rows.results });
  } catch (err) {
    return c.json({ success: false, error: 'Failed to fetch milk summary' }, 500);
  }
});

export default dairy;
