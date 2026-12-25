import { Hono } from 'hono';
import { z } from 'zod';
import { type Env, generateId, now, today } from '../lib/db';
import { authMiddleware } from '../middleware/auth';

const schedules = new Hono<Env>();
schedules.use('*', authMiddleware);

// ── Types ──────────────────────────────────────────────────────────────────────

interface MedicineScheduleRow {
  id: string;
  company_id: string;
  medicine_id: string;
  entity_type: string;
  entity_id: string;
  start_date: string;
  end_date: string | null;
  scheduled_times: string; // JSON array of HH:MM
  total_doses: number | null;
  doses_given: number;
  doses_missed: number;
  status: string;
  dose_amount?: number;
  dose_unit?: string;
  prescription_item_id?: string | null;
}

// ── Zod Schemas ────────────────────────────────────────────────────────────────

const ScheduleSchema = z.object({
  prescription_item_id: z.string().optional(),
  medicine_id: z.string().min(1),
  entity_type: z.enum(['cow', 'calf']),
  entity_id: z.string().min(1),
  schedule_type: z.enum(['one_time', 'daily', 'twice_daily', 'thrice_daily', 'every_x_hours', 'custom']),
  times_per_day: z.number().int().positive().optional(),
  scheduled_times: z.array(z.string()).min(1),
  dose_amount: z.number().positive(),
  dose_unit: z.string().min(1),
  route: z.string().optional(),
  start_date: z.string(),
  end_date: z.string().optional(),
  total_doses: z.number().int().positive().optional(),
  instructions: z.string().optional(),
});

const GiveDoseSchema = z.object({
  actual_datetime: z.string(),
  quantity_given: z.number().positive(),
  administered_by: z.string(),
  notes: z.string().optional(),
});

const SkipDoseSchema = z.object({
  skip_reason: z.string().min(1),
});

// ── Helper: Generate Dose Log ──────────────────────────────────────────────────

async function generateDoseLog(
  db: D1Database,
  companyId: string,
  schedule: MedicineScheduleRow,
): Promise<void> {
  const start = new Date(schedule.start_date);
  const end = schedule.end_date
    ? new Date(schedule.end_date)
    : new Date(start.getTime() + 30 * 86400000);
  const times: string[] = JSON.parse(schedule.scheduled_times);
  const inserts: D1PreparedStatement[] = [];
  const ts = now();

  for (const d = new Date(start); d <= end; d.setDate(d.getDate() + 1)) {
    const dateStr = d.toISOString().slice(0, 10);
    for (const time of times) {
      inserts.push(
        db
          .prepare(
            `INSERT OR IGNORE INTO medicine_dose_log
               (id, company_id, schedule_id, medicine_id, entity_type, entity_id,
                scheduled_date, scheduled_time, status, dose_amount, dose_unit, created_at)
             VALUES (?,?,?,?,?,?,?,?,?,?,?,?)`,
          )
          .bind(
            generateId(), companyId, schedule.id, schedule.medicine_id,
            schedule.entity_type, schedule.entity_id,
            dateStr, time, 'pending',
            schedule.dose_amount ?? null,
            schedule.dose_unit ?? null,
            ts,
          ),
      );
    }
  }

  // D1 batch max 100 at a time
  for (let i = 0; i < inserts.length; i += 100) {
    await db.batch(inserts.slice(i, i + 100));
  }
}

// ── Schedules CRUD ─────────────────────────────────────────────────────────────

schedules.get('/', async (c) => {
  try {
    const user = c.get('user');
    const db = c.env.DB;
    const { entity_type, entity_id, status, date } = c.req.query();

    let query = `
      SELECT ms.*, mi.name AS medicine_name, mi.unit
      FROM medicine_schedules ms
      JOIN medicine_items mi ON mi.id = ms.medicine_id
      WHERE ms.company_id = ?
    `;
    const binds: unknown[] = [user.company_id];

    if (entity_type) { query += ` AND ms.entity_type = ?`; binds.push(entity_type); }
    if (entity_id)   { query += ` AND ms.entity_id = ?`;   binds.push(entity_id); }
    if (status)      { query += ` AND ms.status = ?`;      binds.push(status); }
    if (date) {
      query += ` AND ms.start_date <= ? AND (ms.end_date IS NULL OR ms.end_date >= ?)`;
      binds.push(date, date);
    }
    query += ` ORDER BY ms.created_at DESC`;

    const rows = await db.prepare(query).bind(...binds).all<Record<string, unknown>>();
    return c.json({ success: true, data: rows.results, count: rows.results.length });
  } catch (err) {
    console.error('GET /schedules error:', err);
    return c.json({ success: false, error: 'Failed to fetch schedules' }, 500);
  }
});

schedules.post('/', async (c) => {
  try {
    const user = c.get('user');
    const db = c.env.DB;
    const body = await c.req.json();
    const parsed = ScheduleSchema.safeParse(body);
    if (!parsed.success) return c.json({ success: false, error: parsed.error.flatten() }, 400);

    const d = parsed.data;

    const med = await db
      .prepare(`SELECT id FROM medicine_items WHERE id = ? AND company_id = ?`)
      .bind(d.medicine_id, user.company_id)
      .first();
    if (!med) return c.json({ success: false, error: 'Medicine not found' }, 404);

    const id = generateId();
    const ts = now();
    const timesJson = JSON.stringify(d.scheduled_times);

    await db
      .prepare(
        `INSERT INTO medicine_schedules
           (id, company_id, prescription_item_id, medicine_id, entity_type, entity_id,
            schedule_type, times_per_day, scheduled_times, dose_amount, dose_unit, route,
            start_date, end_date, total_doses, doses_given, doses_missed,
            status, instructions, created_at, updated_at)
         VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
      )
      .bind(
        id, user.company_id, d.prescription_item_id ?? null,
        d.medicine_id, d.entity_type, d.entity_id,
        d.schedule_type, d.times_per_day ?? d.scheduled_times.length, timesJson,
        d.dose_amount, d.dose_unit, d.route ?? null,
        d.start_date, d.end_date ?? null, d.total_doses ?? null, 0, 0,
        'active', d.instructions ?? null, ts, ts,
      )
      .run();

    const schedule = await db
      .prepare(`SELECT * FROM medicine_schedules WHERE id = ?`)
      .bind(id)
      .first<MedicineScheduleRow>();

    if (schedule) {
      await generateDoseLog(db, user.company_id, schedule);
    }

    const row = await db.prepare(`SELECT * FROM medicine_schedules WHERE id = ?`).bind(id).first();
    return c.json({ success: true, data: row }, 201);
  } catch (err) {
    console.error('POST /schedules error:', err);
    return c.json({ success: false, error: 'Failed to create schedule' }, 500);
  }
});

schedules.get('/:id', async (c) => {
  try {
    const user = c.get('user');
    const db = c.env.DB;
    const id = c.req.param('id');

    const schedule = await db
      .prepare(`SELECT * FROM medicine_schedules WHERE id = ? AND company_id = ?`)
      .bind(id, user.company_id)
      .first<Record<string, unknown>>();
    if (!schedule) return c.json({ success: false, error: 'Schedule not found' }, 404);

    const doseLogs = await db
      .prepare(
        `SELECT * FROM medicine_dose_log
         WHERE schedule_id = ? AND company_id = ?
         ORDER BY scheduled_date ASC, scheduled_time ASC`,
      )
      .bind(id, user.company_id)
      .all<Record<string, unknown>>();

    return c.json({ success: true, data: { ...schedule, dose_log: doseLogs.results } });
  } catch (err) {
    return c.json({ success: false, error: 'Failed to fetch schedule' }, 500);
  }
});

schedules.patch('/:id', async (c) => {
  try {
    const user = c.get('user');
    const db = c.env.DB;
    const id = c.req.param('id');
    const body = await c.req.json();

    const UpdateSchema = z.object({
      status: z.enum(['active', 'paused', 'cancelled', 'completed']).optional(),
      instructions: z.string().optional(),
      end_date: z.string().optional(),
    });
    const parsed = UpdateSchema.safeParse(body);
    if (!parsed.success) return c.json({ success: false, error: parsed.error.flatten() }, 400);

    const d = parsed.data;
    const ts = now();
    const fields: string[] = [];
    const vals: unknown[] = [];

    if (d.status       !== undefined) { fields.push('status = ?');       vals.push(d.status); }
    if (d.instructions !== undefined) { fields.push('instructions = ?'); vals.push(d.instructions); }
    if (d.end_date     !== undefined) { fields.push('end_date = ?');     vals.push(d.end_date); }

    if (fields.length === 0) return c.json({ success: false, error: 'No fields to update' }, 400);

    fields.push('updated_at = ?');
    vals.push(ts, id, user.company_id);

    await db
      .prepare(`UPDATE medicine_schedules SET ${fields.join(', ')} WHERE id = ? AND company_id = ?`)
      .bind(...vals)
      .run();

    const row = await db.prepare(`SELECT * FROM medicine_schedules WHERE id = ?`).bind(id).first();
    return c.json({ success: true, data: row });
  } catch (err) {
    return c.json({ success: false, error: 'Failed to update schedule' }, 500);
  }
});

// ── Dose Actions  (static paths before dynamic :doseId) ───────────────────────

schedules.get('/doses/due', async (c) => {
  try {
    const user = c.get('user');
    const db = c.env.DB;

    const rows = await db
      .prepare(
        `SELECT dl.*, ms.entity_type, ms.entity_id, mi.name AS medicine_name, mi.unit
         FROM medicine_dose_log dl
         JOIN medicine_schedules ms ON ms.id = dl.schedule_id
         JOIN medicine_items mi ON mi.id = dl.medicine_id
         WHERE dl.company_id = ?
           AND dl.status = 'pending'
           AND dl.scheduled_date = ?
         ORDER BY dl.scheduled_time ASC`,
      )
      .bind(user.company_id, today())
      .all<Record<string, unknown>>();

    return c.json({ success: true, data: rows.results, count: rows.results.length });
  } catch (err) {
    return c.json({ success: false, error: 'Failed to fetch due doses' }, 500);
  }
});

schedules.get('/doses/overdue', async (c) => {
  try {
    const user = c.get('user');
    const db = c.env.DB;

    const rows = await db
      .prepare(
        `SELECT dl.*, ms.entity_type, ms.entity_id, mi.name AS medicine_name, mi.unit
         FROM medicine_dose_log dl
         JOIN medicine_schedules ms ON ms.id = dl.schedule_id
         JOIN medicine_items mi ON mi.id = dl.medicine_id
         WHERE dl.company_id = ?
           AND dl.status = 'pending'
           AND dl.scheduled_date < ?
         ORDER BY dl.scheduled_date DESC, dl.scheduled_time DESC`,
      )
      .bind(user.company_id, today())
      .all<Record<string, unknown>>();

    return c.json({ success: true, data: rows.results, count: rows.results.length });
  } catch (err) {
    return c.json({ success: false, error: 'Failed to fetch overdue doses' }, 500);
  }
});

schedules.patch('/doses/:doseId/give', async (c) => {
  try {
    const user = c.get('user');
    const db = c.env.DB;
    const doseId = c.req.param('doseId');
    const body = await c.req.json();
    const parsed = GiveDoseSchema.safeParse(body);
    if (!parsed.success) return c.json({ success: false, error: parsed.error.flatten() }, 400);

    const d = parsed.data;

    const dose = await db
      .prepare(`SELECT * FROM medicine_dose_log WHERE id = ? AND company_id = ?`)
      .bind(doseId, user.company_id)
      .first<Record<string, unknown>>();
    if (!dose) return c.json({ success: false, error: 'Dose log entry not found' }, 404);

    if (dose.status === 'given') {
      return c.json({ success: false, error: 'Dose already marked as given (immutable)' }, 409);
    }

    const ts = now();
    const adminId = generateId();
    const scheduleId = dose.schedule_id as string;
    const medicineId = dose.medicine_id as string;

    const schedule = await db
      .prepare(`SELECT * FROM medicine_schedules WHERE id = ? AND company_id = ?`)
      .bind(scheduleId, user.company_id)
      .first<Record<string, unknown>>();
    if (!schedule) return c.json({ success: false, error: 'Schedule not found' }, 404);

    const dosesGivenAfter = (schedule.doses_given as number) + 1;
    const totalDoses = schedule.total_doses as number | null;
    const newScheduleStatus =
      totalDoses != null && dosesGivenAfter >= totalDoses ? 'completed' : (schedule.status as string);

    await db.batch([
      // 1. Mark dose as given (immutable after this)
      db
        .prepare(
          `UPDATE medicine_dose_log
           SET status = 'given', actual_datetime = ?, quantity_given = ?,
               administered_by = ?, stock_deducted = 1,
               administration_id = ?, notes = ?, updated_at = ?
           WHERE id = ? AND company_id = ? AND status != 'given'`,
        )
        .bind(d.actual_datetime, d.quantity_given, d.administered_by,
              adminId, d.notes ?? null, ts, doseId, user.company_id),

      // 2. Deduct medicine stock
      db
        .prepare(
          `UPDATE medicine_items
           SET current_stock = current_stock - ?, updated_at = ?
           WHERE id = ? AND company_id = ?`,
        )
        .bind(d.quantity_given, ts, medicineId, user.company_id),

      // 3. Insert administration record
      db
        .prepare(
          `INSERT INTO medicine_administrations
             (id, company_id, prescription_item_id, medicine_id, entity_type, entity_id,
              administered_by, admin_date, admin_time, quantity_used, created_at)
           VALUES (?,?,?,?,?,?,?,?,?,?,?)`,
        )
        .bind(
          adminId, user.company_id,
          schedule.prescription_item_id ?? null,
          medicineId,
          dose.entity_type, dose.entity_id,
          d.administered_by,
          d.actual_datetime.slice(0, 10),
          d.actual_datetime.slice(11, 16),
          d.quantity_given, ts,
        ),

      // 4. Increment doses_given; possibly complete schedule
      db
        .prepare(
          `UPDATE medicine_schedules
           SET doses_given = doses_given + 1, status = ?, updated_at = ?
           WHERE id = ? AND company_id = ?`,
        )
        .bind(newScheduleStatus, ts, scheduleId, user.company_id),
    ]);

    const updatedDose = await db
      .prepare(`SELECT * FROM medicine_dose_log WHERE id = ?`)
      .bind(doseId)
      .first();
    return c.json({ success: true, data: updatedDose });
  } catch (err) {
    console.error('PATCH /doses/:doseId/give error:', err);
    return c.json({ success: false, error: 'Failed to record dose' }, 500);
  }
});

schedules.patch('/doses/:doseId/skip', async (c) => {
  try {
    const user = c.get('user');
    const db = c.env.DB;
    const doseId = c.req.param('doseId');
    const body = await c.req.json();
    const parsed = SkipDoseSchema.safeParse(body);
    if (!parsed.success) return c.json({ success: false, error: parsed.error.flatten() }, 400);

    const dose = await db
      .prepare(`SELECT * FROM medicine_dose_log WHERE id = ? AND company_id = ?`)
      .bind(doseId, user.company_id)
      .first<Record<string, unknown>>();
    if (!dose) return c.json({ success: false, error: 'Dose log entry not found' }, 404);
    if (dose.status === 'given') {
      return c.json({ success: false, error: 'Cannot skip a dose already given' }, 409);
    }

    const ts = now();
    await db.batch([
      db
        .prepare(
          `UPDATE medicine_dose_log
           SET status = 'skipped', skip_reason = ?, updated_at = ?
           WHERE id = ? AND company_id = ?`,
        )
        .bind(parsed.data.skip_reason, ts, doseId, user.company_id),
      db
        .prepare(
          `UPDATE medicine_schedules
           SET doses_missed = doses_missed + 1, updated_at = ?
           WHERE id = ? AND company_id = ?`,
        )
        .bind(ts, dose.schedule_id as string, user.company_id),
    ]);

    const updatedDose = await db
      .prepare(`SELECT * FROM medicine_dose_log WHERE id = ?`)
      .bind(doseId)
      .first();
    return c.json({ success: true, data: updatedDose });
  } catch (err) {
    return c.json({ success: false, error: 'Failed to skip dose' }, 500);
  }
});

schedules.patch('/doses/:doseId/miss', async (c) => {
  try {
    const user = c.get('user');
    const db = c.env.DB;
    const doseId = c.req.param('doseId');

    const dose = await db
      .prepare(`SELECT * FROM medicine_dose_log WHERE id = ? AND company_id = ?`)
      .bind(doseId, user.company_id)
      .first<Record<string, unknown>>();
    if (!dose) return c.json({ success: false, error: 'Dose log entry not found' }, 404);
    if (dose.status === 'given') {
      return c.json({ success: false, error: 'Cannot mark a given dose as missed' }, 409);
    }

    const ts = now();
    await db.batch([
      db
        .prepare(
          `UPDATE medicine_dose_log
           SET status = 'missed', updated_at = ?
           WHERE id = ? AND company_id = ?`,
        )
        .bind(ts, doseId, user.company_id),
      db
        .prepare(
          `UPDATE medicine_schedules
           SET doses_missed = doses_missed + 1, updated_at = ?
           WHERE id = ? AND company_id = ?`,
        )
        .bind(ts, dose.schedule_id as string, user.company_id),
    ]);

    const updatedDose = await db
      .prepare(`SELECT * FROM medicine_dose_log WHERE id = ?`)
      .bind(doseId)
      .first();
    return c.json({ success: true, data: updatedDose });
  } catch (err) {
    return c.json({ success: false, error: 'Failed to mark dose as missed' }, 500);
  }
});

export default schedules;
