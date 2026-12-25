import { Hono } from 'hono';
import { z } from 'zod';
import { type Env, generateId, now, today } from '../lib/db';
import { authMiddleware } from '../middleware/auth';

const cleaning = new Hono<Env>();
cleaning.use('*', authMiddleware);

// ── Zod Schemas ────────────────────────────────────────────────────────────────

const CleaningTaskSchema = z.object({
  title: z.string().min(1),
  task_type: z.string().min(1),
  entity_type: z.string().optional(),
  entity_id: z.string().optional(),
  entity_label: z.string().optional(),
  recurrence: z.enum(['daily', 'weekly', 'monthly', 'custom']).optional().default('daily'),
  scheduled_time: z.string().optional(),
  assigned_to: z.string().optional(),
  is_active: z.boolean().optional().default(true),
});

const CleaningLogSchema = z.object({
  task_id: z.string().optional(),
  task_type: z.string().optional(),
  entity_type: z.string().optional(),
  entity_id: z.string().optional(),
  entity_label: z.string().optional(),
  log_date: z.string(),
  scheduled_time: z.string().optional(),
  actual_start: z.string().optional(),
  actual_finish: z.string().optional(),
  worker_id: z.string().optional(),
  materials_used: z.array(z.unknown()).optional(),
  status: z
    .enum(['pending', 'in_progress', 'completed', 'skipped', 'missed'])
    .optional()
    .default('pending'),
  verified_by: z.string().optional(),
  verified_at: z.string().optional(),
  photos: z.array(z.string()).optional(),
});

const CleaningLogUpdateSchema = z.object({
  actual_start: z.string().optional(),
  actual_finish: z.string().optional(),
  worker_id: z.string().optional(),
  materials_used: z.array(z.unknown()).optional(),
  status: z.enum(['pending', 'in_progress', 'completed', 'skipped', 'missed']).optional(),
  verified_by: z.string().optional(),
  verified_at: z.string().optional(),
  photos: z.array(z.string()).optional(),
  notes: z.string().optional(),
});

// ── Cleaning Tasks ─────────────────────────────────────────────────────────────

cleaning.get('/tasks', async (c) => {
  try {
    const user = c.get('user');
    const db = c.env.DB;
    const { task_type, is_active } = c.req.query();

    let query = `SELECT * FROM cleaning_tasks WHERE company_id = ?`;
    const binds: unknown[] = [user.company_id];

    if (task_type) {
      query += ` AND task_type = ?`;
      binds.push(task_type);
    }
    if (is_active !== undefined) {
      query += ` AND is_active = ?`;
      binds.push(is_active === 'true' ? 1 : 0);
    }
    query += ` ORDER BY created_at DESC`;

    const rows = await db.prepare(query).bind(...binds).all<Record<string, unknown>>();
    return c.json({ success: true, data: rows.results, count: rows.results.length });
  } catch (err) {
    console.error('GET /cleaning/tasks error:', err);
    return c.json({ success: false, error: 'Failed to fetch cleaning tasks' }, 500);
  }
});

cleaning.post('/tasks', async (c) => {
  try {
    const user = c.get('user');
    const db = c.env.DB;
    const body = await c.req.json();
    const parsed = CleaningTaskSchema.safeParse(body);
    if (!parsed.success) return c.json({ success: false, error: parsed.error.flatten() }, 400);

    const d = parsed.data;
    const id = generateId();
    const ts = now();

    await db
      .prepare(
        `INSERT INTO cleaning_tasks
           (id, company_id, title, task_type, entity_type, entity_id, entity_label,
            recurrence, scheduled_time, assigned_to, is_active, created_at, updated_at)
         VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)`,
      )
      .bind(
        id, user.company_id, d.title, d.task_type,
        d.entity_type ?? null, d.entity_id ?? null, d.entity_label ?? null,
        d.recurrence ?? 'daily', d.scheduled_time ?? null, d.assigned_to ?? null,
        d.is_active !== false ? 1 : 0, ts, ts,
      )
      .run();

    const row = await db.prepare(`SELECT * FROM cleaning_tasks WHERE id = ?`).bind(id).first();
    return c.json({ success: true, data: row }, 201);
  } catch (err) {
    console.error('POST /cleaning/tasks error:', err);
    return c.json({ success: false, error: 'Failed to create cleaning task' }, 500);
  }
});

cleaning.patch('/tasks/:id', async (c) => {
  try {
    const user = c.get('user');
    const db = c.env.DB;
    const id = c.req.param('id');
    const body = await c.req.json();
    const parsed = CleaningTaskSchema.partial().safeParse(body);
    if (!parsed.success) return c.json({ success: false, error: parsed.error.flatten() }, 400);

    const d = parsed.data;
    const ts = now();
    const fields: string[] = [];
    const vals: unknown[] = [];

    for (const [k, v] of Object.entries(d)) {
      if (v !== undefined) {
        fields.push(`${k} = ?`);
        vals.push(typeof v === 'boolean' ? (v ? 1 : 0) : v);
      }
    }
    if (fields.length === 0) return c.json({ success: false, error: 'No fields to update' }, 400);

    fields.push('updated_at = ?');
    vals.push(ts, id, user.company_id);

    await db
      .prepare(`UPDATE cleaning_tasks SET ${fields.join(', ')} WHERE id = ? AND company_id = ?`)
      .bind(...vals)
      .run();

    const row = await db.prepare(`SELECT * FROM cleaning_tasks WHERE id = ?`).bind(id).first();
    return c.json({ success: true, data: row });
  } catch (err) {
    return c.json({ success: false, error: 'Failed to update cleaning task' }, 500);
  }
});

// ── Cleaning Logs ──────────────────────────────────────────────────────────────

// NOTE: /logs/today and /logs/overdue must be registered BEFORE any /logs/:id

cleaning.get('/logs/today', async (c) => {
  try {
    const user = c.get('user');
    const db = c.env.DB;
    const dateStr = today();

    const rows = await db
      .prepare(
        `SELECT status, COUNT(*) AS count
         FROM cleaning_logs
         WHERE company_id = ? AND log_date = ?
         GROUP BY status`,
      )
      .bind(user.company_id, dateStr)
      .all<Record<string, unknown>>();

    const summary: Record<string, number> = {
      pending: 0,
      in_progress: 0,
      completed: 0,
      skipped: 0,
      missed: 0,
    };
    for (const r of rows.results) {
      summary[r.status as string] = r.count as number;
    }
    const total = Object.values(summary).reduce((a, b) => a + b, 0);
    const completion_rate =
      total > 0 ? Math.round(((summary.completed ?? 0) / total) * 100) : 0;

    return c.json({
      success: true,
      data: { date: dateStr, ...summary, total, completion_rate },
    });
  } catch (err) {
    return c.json({ success: false, error: "Failed to fetch today's cleaning status" }, 500);
  }
});

cleaning.get('/logs/overdue', async (c) => {
  try {
    const user = c.get('user');
    const db = c.env.DB;
    const dateStr = today();

    const rows = await db
      .prepare(
        `SELECT * FROM cleaning_logs
         WHERE company_id = ?
           AND log_date < ?
           AND status IN ('pending', 'in_progress')
         ORDER BY log_date ASC`,
      )
      .bind(user.company_id, dateStr)
      .all<Record<string, unknown>>();
    return c.json({ success: true, data: rows.results, count: rows.results.length });
  } catch (err) {
    return c.json({ success: false, error: 'Failed to fetch overdue logs' }, 500);
  }
});

cleaning.get('/logs', async (c) => {
  try {
    const user = c.get('user');
    const db = c.env.DB;
    const { date, status, worker_id } = c.req.query();

    let query = `SELECT * FROM cleaning_logs WHERE company_id = ?`;
    const binds: unknown[] = [user.company_id];

    if (date) {
      query += ` AND log_date = ?`;
      binds.push(date);
    }
    if (status) {
      query += ` AND status = ?`;
      binds.push(status);
    }
    if (worker_id) {
      query += ` AND worker_id = ?`;
      binds.push(worker_id);
    }
    query += ` ORDER BY log_date DESC, created_at DESC`;

    const rows = await db.prepare(query).bind(...binds).all<Record<string, unknown>>();
    return c.json({ success: true, data: rows.results, count: rows.results.length });
  } catch (err) {
    return c.json({ success: false, error: 'Failed to fetch cleaning logs' }, 500);
  }
});

cleaning.post('/logs', async (c) => {
  try {
    const user = c.get('user');
    const db = c.env.DB;
    const body = await c.req.json();
    const parsed = CleaningLogSchema.safeParse(body);
    if (!parsed.success) return c.json({ success: false, error: parsed.error.flatten() }, 400);

    const d = parsed.data;
    const id = generateId();
    const ts = now();

    await db
      .prepare(
        `INSERT INTO cleaning_logs
           (id, company_id, task_id, task_type, entity_type, entity_id, entity_label,
            log_date, scheduled_time, actual_start, actual_finish, worker_id,
            materials_used, status, verified_by, verified_at, photos, created_at, updated_at)
         VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
      )
      .bind(
        id, user.company_id, d.task_id ?? null, d.task_type ?? null,
        d.entity_type ?? null, d.entity_id ?? null, d.entity_label ?? null,
        d.log_date, d.scheduled_time ?? null,
        d.actual_start ?? null, d.actual_finish ?? null, d.worker_id ?? null,
        JSON.stringify(d.materials_used ?? []), d.status ?? 'pending',
        d.verified_by ?? null, d.verified_at ?? null,
        JSON.stringify(d.photos ?? []), ts, ts,
      )
      .run();

    const row = await db.prepare(`SELECT * FROM cleaning_logs WHERE id = ?`).bind(id).first();
    return c.json({ success: true, data: row }, 201);
  } catch (err) {
    console.error('POST /cleaning/logs error:', err);
    return c.json({ success: false, error: 'Failed to create cleaning log' }, 500);
  }
});

cleaning.patch('/logs/:id', async (c) => {
  try {
    const user = c.get('user');
    const db = c.env.DB;
    const id = c.req.param('id');
    const body = await c.req.json();
    const parsed = CleaningLogUpdateSchema.safeParse(body);
    if (!parsed.success) return c.json({ success: false, error: parsed.error.flatten() }, 400);

    const d = parsed.data;
    const ts = now();
    const fields: string[] = [];
    const vals: unknown[] = [];

    // Auto-transition status based on fields provided
    if (d.actual_start && !d.status) {
      fields.push('status = ?');
      vals.push('in_progress');
    }
    if (d.actual_finish && !d.status) {
      fields.push('status = ?');
      vals.push('completed');
    }

    for (const [k, v] of Object.entries(d)) {
      if (v !== undefined) {
        if (k === 'materials_used' || k === 'photos') {
          fields.push(`${k} = ?`);
          vals.push(JSON.stringify(v));
        } else {
          fields.push(`${k} = ?`);
          vals.push(v);
        }
      }
    }
    if (fields.length === 0) return c.json({ success: false, error: 'No fields to update' }, 400);

    // Deduplicate status field (auto-set vs explicit)
    const seen = new Set<string>();
    const dedupFields: string[] = [];
    const dedupVals: unknown[] = [];
    for (let i = 0; i < fields.length; i++) {
      const col = fields[i].split(' ')[0];
      if (!seen.has(col)) {
        seen.add(col);
        dedupFields.push(fields[i]);
        dedupVals.push(vals[i]);
      }
    }

    dedupFields.push('updated_at = ?');
    dedupVals.push(ts, id, user.company_id);

    await db
      .prepare(
        `UPDATE cleaning_logs SET ${dedupFields.join(', ')} WHERE id = ? AND company_id = ?`,
      )
      .bind(...dedupVals)
      .run();

    const row = await db.prepare(`SELECT * FROM cleaning_logs WHERE id = ?`).bind(id).first();
    return c.json({ success: true, data: row });
  } catch (err) {
    return c.json({ success: false, error: 'Failed to update cleaning log' }, 500);
  }
});

export default cleaning;
