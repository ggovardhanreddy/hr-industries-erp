import { Hono } from 'hono';
import { z } from 'zod';
import { type Env, generateId, now, today } from '../lib/db';
import { authMiddleware } from '../middleware/auth';

const tasks = new Hono<Env>();
tasks.use('*', authMiddleware);

const TaskSchema = z.object({
  title: z.string().min(1),
  description: z.string().optional(),
  industry: z.enum(['dairy', 'poultry', 'paper', 'shared']).default('shared'),
  entity_type: z.string().optional(),
  entity_id: z.string().optional(),
  task_type: z.enum(['one_time', 'daily', 'weekly', 'monthly', 'custom']).default('one_time'),
  priority: z.enum(['low', 'medium', 'high', 'urgent']).default('medium'),
  status: z.enum(['pending', 'in_progress', 'completed', 'rejected', 'overdue']).optional(),
  assigned_to: z.string().optional(),
  start_time: z.string().optional(),
  due_time: z.string().optional(),
  photo_url: z.string().url().optional(),
  notes: z.string().optional(),
  recurrence_rule: z.string().optional(),
  parent_task_id: z.string().optional(),
});

const TaskUpdateSchema = TaskSchema.partial();

/** GET / — list tasks */
tasks.get('/', async (c) => {
  try {
    const user = c.get('user');
    const db = c.env.DB;
    const { status, priority, industry, assigned_to } = c.req.query();

    let query = `SELECT * FROM tasks WHERE company_id = ?`;
    const binds: unknown[] = [user.company_id];

    if (status)      { query += ` AND status = ?`;      binds.push(status); }
    if (priority)    { query += ` AND priority = ?`;    binds.push(priority); }
    if (industry)    { query += ` AND industry = ?`;    binds.push(industry); }
    if (assigned_to) { query += ` AND assigned_to = ?`; binds.push(assigned_to); }

    query += ` ORDER BY
      CASE priority WHEN 'urgent' THEN 1 WHEN 'high' THEN 2 WHEN 'medium' THEN 3 ELSE 4 END,
      due_time ASC NULLS LAST,
      created_at DESC
      LIMIT 200`;

    const rows = await db.prepare(query).bind(...binds).all<Record<string, unknown>>();
    return c.json({ success: true, data: rows.results, count: rows.results.length });
  } catch (err) {
    return c.json({ success: false, error: 'Failed to fetch tasks' }, 500);
  }
});

/** POST / — create task */
tasks.post('/', async (c) => {
  try {
    const user = c.get('user');
    const db = c.env.DB;
    const body = await c.req.json();
    const parsed = TaskSchema.safeParse(body);
    if (!parsed.success) return c.json({ success: false, error: parsed.error.flatten() }, 400);

    const d = parsed.data;
    const id = generateId();
    const ts = now();

    await db
      .prepare(
        `INSERT INTO tasks (id, company_id, title, description, industry, entity_type,
           entity_id, task_type, priority, status, assigned_to, start_time, due_time,
           photo_url, notes, recurrence_rule, parent_task_id, created_by, created_at, updated_at)
         VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
      )
      .bind(
        id, user.company_id, d.title, d.description ?? null, d.industry,
        d.entity_type ?? null, d.entity_id ?? null, d.task_type, d.priority,
        d.status ?? 'pending', d.assigned_to ?? null, d.start_time ?? null,
        d.due_time ?? null, d.photo_url ?? null, d.notes ?? null,
        d.recurrence_rule ?? null, d.parent_task_id ?? null, user.id, ts, ts,
      )
      .run();

    const row = await db.prepare(`SELECT * FROM tasks WHERE id = ?`).bind(id).first();
    return c.json({ success: true, data: row }, 201);
  } catch (err) {
    return c.json({ success: false, error: 'Failed to create task' }, 500);
  }
});

/** PATCH /:id — update task */
tasks.patch('/:id', async (c) => {
  try {
    const user = c.get('user');
    const db = c.env.DB;
    const id = c.req.param('id');
    const body = await c.req.json();
    const parsed = TaskUpdateSchema.safeParse(body);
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
      .prepare(`UPDATE tasks SET ${fields.join(', ')} WHERE id = ? AND company_id = ?`)
      .bind(...vals)
      .run();

    const row = await db.prepare(`SELECT * FROM tasks WHERE id = ?`).bind(id).first();
    return c.json({ success: true, data: row });
  } catch (err) {
    return c.json({ success: false, error: 'Failed to update task' }, 500);
  }
});

/** PATCH /:id/complete — mark task complete */
tasks.patch('/:id/complete', async (c) => {
  try {
    const user = c.get('user');
    const db = c.env.DB;
    const id = c.req.param('id');
    const ts = now();

    const existing = await db
      .prepare(`SELECT id, status FROM tasks WHERE id = ? AND company_id = ?`)
      .bind(id, user.company_id)
      .first<{ status: string }>();

    if (!existing) return c.json({ success: false, error: 'Task not found' }, 404);
    if (existing.status === 'completed') {
      return c.json({ success: false, error: 'Task already completed' }, 400);
    }

    await db
      .prepare(
        `UPDATE tasks SET status = 'completed', completed_at = ?, verified_by = ?, updated_at = ?
         WHERE id = ? AND company_id = ?`,
      )
      .bind(ts, user.id, ts, id, user.company_id)
      .run();

    const row = await db.prepare(`SELECT * FROM tasks WHERE id = ?`).bind(id).first();
    return c.json({ success: true, data: row });
  } catch (err) {
    return c.json({ success: false, error: 'Failed to complete task' }, 500);
  }
});

/** GET /overdue — tasks past due_time and not completed */
tasks.get('/overdue', async (c) => {
  try {
    const user = c.get('user');
    const db = c.env.DB;

    const rows = await db
      .prepare(
        `SELECT * FROM tasks
         WHERE company_id = ?
           AND status NOT IN ('completed', 'rejected')
           AND due_time IS NOT NULL
           AND due_time < datetime('now')
         ORDER BY due_time ASC LIMIT 100`,
      )
      .bind(user.company_id)
      .all<Record<string, unknown>>();

    return c.json({ success: true, data: rows.results, count: rows.results.length });
  } catch (err) {
    return c.json({ success: false, error: 'Failed to fetch overdue tasks' }, 500);
  }
});

/** GET /today — tasks due today */
tasks.get('/today', async (c) => {
  try {
    const user = c.get('user');
    const db = c.env.DB;
    const dateStr = today();

    const rows = await db
      .prepare(
        `SELECT * FROM tasks
         WHERE company_id = ?
           AND status NOT IN ('completed', 'rejected')
           AND (
             date(due_time) = ?
             OR (task_type = 'daily' AND status IN ('pending', 'in_progress'))
           )
         ORDER BY
           CASE priority WHEN 'urgent' THEN 1 WHEN 'high' THEN 2 WHEN 'medium' THEN 3 ELSE 4 END,
           due_time ASC`,
      )
      .bind(user.company_id, dateStr)
      .all<Record<string, unknown>>();

    return c.json({ success: true, data: rows.results, count: rows.results.length, date: dateStr });
  } catch (err) {
    return c.json({ success: false, error: 'Failed to fetch today\'s tasks' }, 500);
  }
});

export default tasks;
