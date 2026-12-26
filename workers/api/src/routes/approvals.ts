import { Hono } from 'hono';
import { z } from 'zod';
import { type Env, generateId, now, today } from '../lib/db';

/**
 * General approval workflow. draft -> submitted -> approved | rejected; draft/submitted -> cancelled.
 * Only draft items can be edited. Every transition writes a history row. Administrator session is enforced globally
 * (reads are private too: this prefix is in PRIVATE_GET_PREFIXES).
 */
const a = new Hono<Env>();

const Body = z.object({
  title: z.string().min(1).max(200),
  approval_type: z.string().min(1).max(60).default('other'),
  module: z.string().max(60).optional(),
  description: z.string().max(2000).optional(),
  amount: z.number().nonnegative().optional(),
  attachments: z.array(z.string()).max(20).optional(),
});
const Decision = z.object({ remarks: z.string().max(500).optional() });

type Row = { id: string; status: string; requested_by: string; [k: string]: unknown };
const actorOf = (c: any) => c.get('admin')?.display_name ?? c.get('admin')?.username ?? 'admin';

async function log(db: D1Database, itemId: string, action: string, from: string | null, to: string | null, actor: string, remarks?: string | null) {
  await db.prepare(`INSERT INTO approval_item_history (id,item_id,action,from_status,to_status,actor,remarks,created_at) VALUES (?,?,?,?,?,?,?,?)`)
    .bind(generateId(), itemId, action, from, to, actor, remarks ?? null, now()).run();
}
async function load(c: any): Promise<Row | null> {
  return c.env.DB.prepare(`SELECT * FROM approval_items WHERE id = ? AND company_id = ?`).bind(c.req.param('id'), c.get('user').company_id).first();
}

a.get('/', async (c) => {
  const { status, type, module, q } = c.req.query();
  let sql = `SELECT * FROM approval_items WHERE company_id = ?`;
  const b: unknown[] = [c.get('user').company_id];
  if (status) { sql += ` AND status = ?`; b.push(status); }
  if (type) { sql += ` AND approval_type = ?`; b.push(type); }
  if (module) { sql += ` AND module = ?`; b.push(module); }
  if (q) { sql += ` AND (title LIKE ? OR description LIKE ? OR requested_by LIKE ?)`; b.push(`%${q}%`, `%${q}%`, `%${q}%`); }
  const rows = await c.env.DB.prepare(sql + ` ORDER BY created_at DESC LIMIT 500`).bind(...b).all();
  return c.json({ success: true, data: rows.results });
});

a.get('/:id', async (c) => {
  const row = await load(c);
  if (!row) return c.json({ success: false, error: 'Approval not found' }, 404);
  const hist = await c.env.DB.prepare(`SELECT * FROM approval_item_history WHERE item_id = ? ORDER BY created_at, rowid`).bind(row.id).all();
  return c.json({ success: true, data: { ...row, attachments: row.attachments ? JSON.parse(row.attachments as string) : [], history: hist.results } });
});

a.post('/', async (c) => {
  const p = Body.safeParse(await c.req.json().catch(() => ({})));
  if (!p.success) return c.json({ success: false, error: p.error.flatten() }, 400);
  const id = generateId(), ts = now(), who = actorOf(c);
  await c.env.DB.prepare(`INSERT INTO approval_items (id,company_id,title,approval_type,module,description,amount,requested_by,request_date,status,attachments,created_at,updated_at) VALUES (?,?,?,?,?,?,?,?,?,'draft',?,?,?)`)
    .bind(id, c.get('user').company_id, p.data.title, p.data.approval_type, p.data.module ?? null, p.data.description ?? null, p.data.amount ?? null, who, today(), p.data.attachments ? JSON.stringify(p.data.attachments) : null, ts, ts).run();
  await log(c.env.DB, id, 'created', null, 'draft', who);
  return c.json({ success: true, data: { id } }, 201);
});

const edit = async (c: any) => {
  const row = await load(c);
  if (!row) return c.json({ success: false, error: 'Approval not found' }, 404);
  if (row.status !== 'draft') return c.json({ success: false, error: 'Only draft approvals can be edited', code: 'not_draft' }, 409);
  const p = Body.partial().safeParse(await c.req.json().catch(() => ({})));
  if (!p.success) return c.json({ success: false, error: p.error.flatten() }, 400);
  const d = p.data;
  await c.env.DB.prepare(`UPDATE approval_items SET title=COALESCE(?,title), approval_type=COALESCE(?,approval_type), module=COALESCE(?,module), description=COALESCE(?,description), amount=COALESCE(?,amount), attachments=COALESCE(?,attachments), updated_at=? WHERE id=?`)
    .bind(d.title ?? null, d.approval_type ?? null, d.module ?? null, d.description ?? null, d.amount ?? null, d.attachments ? JSON.stringify(d.attachments) : null, now(), row.id).run();
  await log(c.env.DB, row.id, 'edited', 'draft', 'draft', actorOf(c));
  return c.json({ success: true });
};
a.put('/:id', edit);
a.patch('/:id', edit);

async function transition(c: any, action: string, from: string[], to: string, decide: boolean, needRemarks = false) {
  const row = await load(c);
  if (!row) return c.json({ success: false, error: 'Approval not found' }, 404);
  if (!from.includes(row.status)) return c.json({ success: false, error: `Cannot ${action} an approval that is ${row.status}`, code: 'invalid_transition' }, 409);
  const p = Decision.safeParse(await c.req.json().catch(() => ({})));
  const remarks = p.success ? p.data.remarks : undefined;
  if (needRemarks && !remarks?.trim()) return c.json({ success: false, error: 'Remarks are required' }, 400);
  const who = actorOf(c);
  await c.env.DB.prepare(`UPDATE approval_items SET status=?, approver=?, decision_date=?, remarks=COALESCE(?,remarks), updated_at=? WHERE id=?`)
    .bind(to, decide ? who : row.approver ?? null, decide ? today() : row.decision_date ?? null, remarks ?? null, now(), row.id).run();
  await log(c.env.DB, row.id, action, row.status, to, who, remarks);
  return c.json({ success: true, data: { status: to } });
}
a.post('/:id/submit', (c) => transition(c, 'submit', ['draft'], 'submitted', false));
a.post('/:id/approve', (c) => transition(c, 'approve', ['submitted'], 'approved', true));
a.post('/:id/reject', (c) => transition(c, 'reject', ['submitted'], 'rejected', true, true));
a.post('/:id/cancel', (c) => transition(c, 'cancel', ['draft', 'submitted'], 'cancelled', false));

export default a;
