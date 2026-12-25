import { Hono } from 'hono';
import { z } from 'zod';
import { type Env, generateId, now, today } from '../lib/db';
import { authMiddleware } from '../middleware/auth';

// Water and facility management on water_facility_logs (migration 0007).

const facilities = new Hono<Env>();
facilities.use('*', authMiddleware);

const LogSchema = z.object({
  log_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  log_type: z.enum(['check', 'cleaning', 'maintenance', 'issue', 'repair']),
  location: z.string().optional(),
  description: z.string().min(1),
  worker_id: z.string().optional(),
  status: z.enum(['open', 'resolved', 'ongoing']).optional().default('open'),
  cost: z.number().nonnegative().optional(),
  notes: z.string().optional(),
});

facilities.get('/', async (c) => {
  try {
    const user = c.get('user');
    const { status, log_type, date_from, date_to } = c.req.query();
    let sql = `SELECT l.*, e.full_name AS worker_name FROM water_facility_logs l LEFT JOIN employees e ON e.id = l.worker_id WHERE l.company_id = ?`;
    const binds: unknown[] = [user.company_id];
    if (status) { sql += ` AND l.status = ?`; binds.push(status); }
    if (log_type) { sql += ` AND l.log_type = ?`; binds.push(log_type); }
    if (date_from) { sql += ` AND l.log_date >= ?`; binds.push(date_from); }
    if (date_to) { sql += ` AND l.log_date <= ?`; binds.push(date_to); }
    sql += ` ORDER BY l.log_date DESC, l.created_at DESC LIMIT 300`;
    const rows = await c.env.DB.prepare(sql).bind(...binds).all();
    return c.json({ success: true, data: rows.results });
  } catch (err) {
    console.error('GET /facilities error:', err);
    return c.json({ success: false, error: 'Failed to load facility logs' }, 500);
  }
});

facilities.get('/summary', async (c) => {
  try {
    const user = c.get('user');
    const db = c.env.DB;
    const open = await db.prepare(`SELECT COUNT(*) AS n FROM water_facility_logs WHERE company_id = ? AND status IN ('open','ongoing') AND log_type IN ('issue','repair','maintenance')`).bind(user.company_id).first<{ n: number }>();
    const checksToday = await db.prepare(`SELECT COUNT(*) AS n FROM water_facility_logs WHERE company_id = ? AND log_date = ? AND log_type = 'check'`).bind(user.company_id, today()).first<{ n: number }>();
    const cost = await db.prepare(`SELECT COALESCE(SUM(cost),0) AS s FROM water_facility_logs WHERE company_id = ? AND log_date >= date('now','start of month')`).bind(user.company_id).first<{ s: number }>();
    return c.json({ success: true, data: { open_issues: Number(open?.n ?? 0), checks_today: Number(checksToday?.n ?? 0), month_cost: Number(cost?.s ?? 0) } });
  } catch (err) {
    console.error('GET /facilities/summary error:', err);
    return c.json({ success: false, error: 'Failed to load summary' }, 500);
  }
});

facilities.post('/', async (c) => {
  try {
    const user = c.get('user');
    const p = LogSchema.safeParse(await c.req.json());
    if (!p.success) return c.json({ success: false, error: p.error.issues[0].message }, 400);
    const d = p.data;
    const id = generateId();
    await c.env.DB
      .prepare(`INSERT INTO water_facility_logs (id, company_id, log_date, log_type, location, description, worker_id, status, cost, notes) VALUES (?,?,?,?,?,?,?,?,?,?)`)
      .bind(id, user.company_id, d.log_date ?? today(), d.log_type, d.location ?? null, d.description, d.worker_id ?? null, d.status, d.cost ?? 0, d.notes ?? null)
      .run();
    return c.json({ success: true, data: { id } }, 201);
  } catch (err) {
    console.error('POST /facilities error:', err);
    return c.json({ success: false, error: 'Failed to save facility log' }, 500);
  }
});

facilities.patch('/:id', async (c) => {
  try {
    const user = c.get('user');
    const p = z.object({ status: z.enum(['open', 'resolved', 'ongoing']).optional(), cost: z.number().nonnegative().optional(), notes: z.string().optional() }).safeParse(await c.req.json());
    if (!p.success) return c.json({ success: false, error: p.error.issues[0].message }, 400);
    const sets: string[] = []; const binds: unknown[] = [];
    for (const k of ['status', 'cost', 'notes'] as const) if (p.data[k] !== undefined) { sets.push(`${k} = ?`); binds.push(p.data[k]); }
    if (!sets.length) return c.json({ success: false, error: 'Nothing to update' }, 400);
    const res = await c.env.DB.prepare(`UPDATE water_facility_logs SET ${sets.join(', ')} WHERE id = ? AND company_id = ?`).bind(...binds, c.req.param('id'), user.company_id).run();
    if (!res.meta.changes) return c.json({ success: false, error: 'Log not found' }, 404);
    return c.json({ success: true });
  } catch (err) {
    console.error('PATCH /facilities error:', err);
    return c.json({ success: false, error: 'Failed to update log' }, 500);
  }
});

export default facilities;
