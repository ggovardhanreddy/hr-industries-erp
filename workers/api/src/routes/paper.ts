import { Hono } from 'hono';
import { z } from 'zod';
import { type Env, generateId, now } from '../lib/db';
import { authMiddleware } from '../middleware/auth';

const paper = new Hono<Env>();
paper.use('*', authMiddleware);

// ── Zod Schemas ────────────────────────────────────────────────────────────────

const MachineSchema = z.object({
  machine_id: z.string().min(1),
  machine_name: z.string().min(1),
  manufacturer: z.string().optional(),
  model: z.string().optional(),
  serial_number: z.string().optional(),
  purchase_value: z.number().nonnegative().optional(),
  installation_date: z.string().optional(),
  location: z.string().optional(),
  department: z.string().optional(),
  operator_name: z.string().optional(),
  status: z.enum(['active', 'idle', 'maintenance', 'breakdown']).optional(),
  notes: z.string().optional(),
});

const ProductionSchema = z.object({
  production_date: z.string(),
  shift: z.enum(['morning', 'evening', 'night', 'full_day']).optional(),
  target_output: z.number().nonnegative().optional(),
  actual_output: z.number().nonnegative().optional(),
  unit: z.string().optional().default('kg'),
  wastage: z.number().nonnegative().optional().default(0),
  quality_result: z.string().optional(),
  production_cost: z.number().nonnegative().optional(),
  notes: z.string().optional(),
});

const MaintenanceSchema = z.object({
  event_type: z.enum(['breakdown', 'scheduled', 'repair', 'inspection']),
  start_time: z.string(),
  end_time: z.string().optional(),
  reason: z.string().optional(),
  technician_name: z.string().optional(),
  repair_details: z.string().optional(),
  cost: z.number().nonnegative().optional().default(0),
  bill_id: z.string().optional(),
  status: z.enum(['open', 'in_progress', 'resolved']).optional().default('open'),
});

// ── Machines ──────────────────────────────────────────────────────────────────

paper.get('/machines', async (c) => {
  try {
    const user = c.get('user');
    const db = c.env.DB;
    const { status } = c.req.query();

    let query = `SELECT * FROM paper_machines WHERE company_id = ? AND deleted_at IS NULL`;
    const binds: unknown[] = [user.company_id];
    if (status) { query += ` AND status = ?`; binds.push(status); }
    query += ` ORDER BY created_at DESC`;

    const rows = await db.prepare(query).bind(...binds).all<Record<string, unknown>>();
    return c.json({ success: true, data: rows.results, count: rows.results.length });
  } catch (err) {
    return c.json({ success: false, error: 'Failed to fetch machines' }, 500);
  }
});

paper.post('/machines', async (c) => {
  try {
    const user = c.get('user');
    const db = c.env.DB;
    const body = await c.req.json();
    const parsed = MachineSchema.safeParse(body);
    if (!parsed.success) return c.json({ success: false, error: parsed.error.flatten() }, 400);

    const d = parsed.data;
    const id = generateId();
    const ts = now();

    await db
      .prepare(
        `INSERT INTO paper_machines (id, company_id, machine_id, machine_name, manufacturer,
           model, serial_number, purchase_value, installation_date, location, department,
           operator_name, status, notes, created_at, updated_at)
         VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
      )
      .bind(
        id, user.company_id, d.machine_id, d.machine_name, d.manufacturer ?? null,
        d.model ?? null, d.serial_number ?? null, d.purchase_value ?? null,
        d.installation_date ?? null, d.location ?? null, d.department ?? null,
        d.operator_name ?? null, d.status ?? 'active', d.notes ?? null, ts, ts,
      )
      .run();

    const row = await db.prepare(`SELECT * FROM paper_machines WHERE id = ?`).bind(id).first();
    return c.json({ success: true, data: row }, 201);
  } catch (err) {
    return c.json({ success: false, error: 'Failed to create machine' }, 500);
  }
});

paper.get('/machines/:id', async (c) => {
  try {
    const user = c.get('user');
    const db = c.env.DB;
    const row = await db
      .prepare(`SELECT * FROM paper_machines WHERE id = ? AND company_id = ? AND deleted_at IS NULL`)
      .bind(c.req.param('id'), user.company_id)
      .first();
    if (!row) return c.json({ success: false, error: 'Machine not found' }, 404);
    return c.json({ success: true, data: row });
  } catch (err) {
    return c.json({ success: false, error: 'Failed to fetch machine' }, 500);
  }
});

paper.patch('/machines/:id', async (c) => {
  try {
    const user = c.get('user');
    const db = c.env.DB;
    const id = c.req.param('id');
    const body = await c.req.json();
    const parsed = MachineSchema.partial().safeParse(body);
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
      .prepare(`UPDATE paper_machines SET ${fields.join(', ')} WHERE id = ? AND company_id = ?`)
      .bind(...vals)
      .run();

    const row = await db.prepare(`SELECT * FROM paper_machines WHERE id = ?`).bind(id).first();
    return c.json({ success: true, data: row });
  } catch (err) {
    return c.json({ success: false, error: 'Failed to update machine' }, 500);
  }
});

// ── Production ────────────────────────────────────────────────────────────────

paper.get('/machines/:id/production', async (c) => {
  try {
    const user = c.get('user');
    const db = c.env.DB;
    const machineId = c.req.param('id');
    const rows = await db
      .prepare(
        `SELECT * FROM paper_production
         WHERE company_id = ? AND machine_id = ?
         ORDER BY production_date DESC LIMIT 90`,
      )
      .bind(user.company_id, machineId)
      .all<Record<string, unknown>>();
    return c.json({ success: true, data: rows.results });
  } catch (err) {
    return c.json({ success: false, error: 'Failed to fetch production records' }, 500);
  }
});

paper.post('/machines/:id/production', async (c) => {
  try {
    const user = c.get('user');
    const db = c.env.DB;
    const machineId = c.req.param('id');
    const body = await c.req.json();
    const parsed = ProductionSchema.safeParse(body);
    if (!parsed.success) return c.json({ success: false, error: parsed.error.flatten() }, 400);

    const d = parsed.data;
    const id = generateId();
    const ts = now();

    await db
      .prepare(
        `INSERT INTO paper_production (id, company_id, machine_id, production_date,
           shift, target_output, actual_output, unit, wastage, quality_result,
           production_cost, recorded_by, notes, created_at)
         VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
      )
      .bind(
        id, user.company_id, machineId, d.production_date, d.shift ?? null,
        d.target_output ?? null, d.actual_output ?? null, d.unit,
        d.wastage, d.quality_result ?? null, d.production_cost ?? null,
        user.id, d.notes ?? null, ts,
      )
      .run();

    const row = await db.prepare(`SELECT * FROM paper_production WHERE id = ?`).bind(id).first();
    return c.json({ success: true, data: row }, 201);
  } catch (err) {
    return c.json({ success: false, error: 'Failed to record production' }, 500);
  }
});

// ── Maintenance ───────────────────────────────────────────────────────────────

paper.get('/machines/:id/maintenance', async (c) => {
  try {
    const user = c.get('user');
    const db = c.env.DB;
    const machineId = c.req.param('id');
    const rows = await db
      .prepare(
        `SELECT *,
           CASE
             WHEN end_time IS NOT NULL THEN
               (JULIANDAY(end_time) - JULIANDAY(start_time)) * 24
             ELSE
               (JULIANDAY('now') - JULIANDAY(start_time)) * 24
           END AS downtime_hours
         FROM machine_maintenance
         WHERE company_id = ? AND machine_id = ?
         ORDER BY start_time DESC`,
      )
      .bind(user.company_id, machineId)
      .all<Record<string, unknown>>();
    return c.json({ success: true, data: rows.results });
  } catch (err) {
    return c.json({ success: false, error: 'Failed to fetch maintenance records' }, 500);
  }
});

paper.post('/machines/:id/maintenance', async (c) => {
  try {
    const user = c.get('user');
    const db = c.env.DB;
    const machineId = c.req.param('id');
    const body = await c.req.json();
    const parsed = MaintenanceSchema.safeParse(body);
    if (!parsed.success) return c.json({ success: false, error: parsed.error.flatten() }, 400);

    const d = parsed.data;
    const id = generateId();
    const ts = now();

    // Update machine status if breakdown
    if (d.event_type === 'breakdown' || d.event_type === 'repair') {
      await db
        .prepare(`UPDATE paper_machines SET status = 'breakdown', updated_at = ? WHERE id = ? AND company_id = ?`)
        .bind(ts, machineId, user.company_id)
        .run();
    } else if (d.event_type === 'scheduled' || d.event_type === 'inspection') {
      await db
        .prepare(`UPDATE paper_machines SET status = 'maintenance', updated_at = ? WHERE id = ? AND company_id = ?`)
        .bind(ts, machineId, user.company_id)
        .run();
    }

    await db
      .prepare(
        `INSERT INTO machine_maintenance (id, company_id, machine_id, event_type,
           start_time, end_time, reason, technician_name, repair_details, cost,
           bill_id, status, created_at, updated_at)
         VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
      )
      .bind(
        id, user.company_id, machineId, d.event_type, d.start_time,
        d.end_time ?? null, d.reason ?? null, d.technician_name ?? null,
        d.repair_details ?? null, d.cost, d.bill_id ?? null, d.status, ts, ts,
      )
      .run();

    const row = await db
      .prepare(`SELECT * FROM machine_maintenance WHERE id = ?`)
      .bind(id)
      .first();
    return c.json({ success: true, data: row }, 201);
  } catch (err) {
    return c.json({ success: false, error: 'Failed to create maintenance record' }, 500);
  }
});

// ── Production Summary ────────────────────────────────────────────────────────

paper.get('/production/summary', async (c) => {
  try {
    const user = c.get('user');
    const db = c.env.DB;
    const { from, to } = c.req.query();

    let query = `
      SELECT
        m.machine_name,
        pp.machine_id,
        COUNT(*) AS records,
        COALESCE(SUM(pp.actual_output), 0) AS total_output,
        COALESCE(SUM(pp.target_output), 0) AS total_target,
        COALESCE(SUM(pp.wastage), 0) AS total_wastage,
        COALESCE(SUM(pp.production_cost), 0) AS total_cost
      FROM paper_production pp
      JOIN paper_machines m ON m.id = pp.machine_id
      WHERE pp.company_id = ?`;
    const binds: unknown[] = [user.company_id];

    if (from) { query += ` AND pp.production_date >= ?`; binds.push(from); }
    if (to)   { query += ` AND pp.production_date <= ?`; binds.push(to); }

    query += ` GROUP BY pp.machine_id, m.machine_name ORDER BY total_output DESC`;

    const rows = await db.prepare(query).bind(...binds).all<Record<string, unknown>>();
    return c.json({ success: true, data: rows.results });
  } catch (err) {
    return c.json({ success: false, error: 'Failed to fetch production summary' }, 500);
  }
});

export default paper;
