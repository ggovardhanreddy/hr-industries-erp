import { Hono } from 'hono';
import { z } from 'zod';
import { type Env, generateId, now, today } from '../lib/db';

/**
 * Bills (we owe a supplier: "whom we paid") and invoices (a customer owes us: "who paid us").
 * Money moves through `settlements` rows, so partial payments and reversals keep a full history.
 * paid_amount and status on the bill/invoice are recomputed from the posted settlements every time.
 */
const b = new Hono<Env>();
const who = (c: any) => c.get('admin')?.display_name ?? c.get('admin')?.username ?? 'admin';
const TABLE = { bill: 'bills', invoice: 'invoices' } as const;
type Kind = keyof typeof TABLE;
const Pay = z.object({ amount: z.number().positive(), paid_on: z.string().min(8).optional(), method: z.string().max(40).optional(), reference: z.string().max(120).optional(), notes: z.string().max(500).optional() });

async function recompute(db: D1Database, kind: Kind, id: string) {
  const t = TABLE[kind];
  const sum = await db.prepare(`SELECT COALESCE(SUM(amount),0) s FROM settlements WHERE doc_type=? AND doc_id=? AND status='posted'`).bind(kind, id).first<{ s: number }>();
  const doc = await db.prepare(`SELECT total_amount, due_date, status FROM ${t} WHERE id=?`).bind(id).first<{ total_amount: number; due_date: string | null; status: string }>();
  const paid = sum?.s ?? 0;
  let status = paid <= 0 ? 'pending' : paid >= (doc?.total_amount ?? 0) ? 'paid' : 'partial';
  if (status === 'pending' && doc?.due_date && doc.due_date < today()) status = 'overdue';
  await db.prepare(`UPDATE ${t} SET paid_amount=?, status=?, updated_at=? WHERE id=?`).bind(paid, status, now(), id).run();
  return { paid, status, balance: (doc?.total_amount ?? 0) - paid };
}

/** GET /overview — one list of payables (whom we pay) and receivables (who pays us) with balances. */
b.get('/overview', async (c) => {
  const cid = c.get('user').company_id;
  const bills = await c.env.DB.prepare(`SELECT b.id, b.bill_number AS number, s.name AS party, b.bill_date AS doc_date, b.due_date, b.total_amount, b.paid_amount, b.status, 'bill' AS kind, 'payable' AS direction
      FROM bills b JOIN suppliers s ON s.id=b.supplier_id WHERE b.company_id=? AND b.status<>'cancelled' ORDER BY b.bill_date DESC LIMIT 500`).bind(cid).all<any>();
  const invs = await c.env.DB.prepare(`SELECT i.id, i.invoice_number AS number, cu.name AS party, i.invoice_date AS doc_date, i.due_date, i.total_amount, i.paid_amount, i.status, 'invoice' AS kind, 'receivable' AS direction
      FROM invoices i JOIN customers cu ON cu.id=i.customer_id WHERE i.company_id=? AND i.status<>'cancelled' ORDER BY i.invoice_date DESC LIMIT 500`).bind(cid).all<any>();
  const rows = [...bills.results, ...invs.results].map((r) => ({ ...r, balance: r.total_amount - r.paid_amount }));
  const sum = (dir: string, f: (r: any) => number) => rows.filter((r) => r.direction === dir).reduce((a, r) => a + f(r), 0);
  return c.json({ success: true, data: { rows, totals: {
    payable_total: sum('payable', (r) => r.total_amount), paid_out: sum('payable', (r) => r.paid_amount), still_to_pay: sum('payable', (r) => r.balance),
    receivable_total: sum('receivable', (r) => r.total_amount), received: sum('receivable', (r) => r.paid_amount), still_to_receive: sum('receivable', (r) => r.balance) } } });
});

b.get('/:kind/:id/settlements', async (c) => {
  const kind = c.req.param('kind') as Kind;
  if (!TABLE[kind]) return c.json({ success: false, error: 'Unknown document kind' }, 404);
  const r = await c.env.DB.prepare(`SELECT * FROM settlements WHERE company_id=? AND doc_type=? AND doc_id=? ORDER BY paid_on DESC, created_at DESC`).bind(c.get('user').company_id, kind, c.req.param('id')).all();
  return c.json({ success: true, data: r.results });
});

/** POST /:kind/:id/settle — record a (possibly partial) payment made (bill) or received (invoice). */
b.post('/:kind/:id/settle', async (c) => {
  const kind = c.req.param('kind') as Kind, id = c.req.param('id');
  if (!TABLE[kind]) return c.json({ success: false, error: 'Unknown document kind' }, 404);
  const p = Pay.safeParse(await c.req.json().catch(() => ({})));
  if (!p.success) return c.json({ success: false, error: p.error.flatten() }, 400);
  const cid = c.get('user').company_id;
  const doc = await c.env.DB.prepare(`SELECT total_amount, paid_amount, status FROM ${TABLE[kind]} WHERE id=? AND company_id=?`).bind(id, cid).first<{ total_amount: number; paid_amount: number; status: string }>();
  if (!doc) return c.json({ success: false, error: `${kind} not found` }, 404);
  if (doc.status === 'cancelled' || doc.status === 'draft') return c.json({ success: false, error: `A ${doc.status} ${kind} cannot take payments`, code: 'not_payable' }, 409);
  const balance = Math.round((doc.total_amount - doc.paid_amount) * 100) / 100;
  if (p.data.amount > balance + 0.001) return c.json({ success: false, error: `Amount exceeds the balance of ${balance}`, code: 'overpayment' }, 422);
  await c.env.DB.prepare(`INSERT INTO settlements (id,company_id,doc_type,doc_id,amount,paid_on,method,reference,notes,status,admin_name,created_at) VALUES (?,?,?,?,?,?,?,?,?,'posted',?,?)`)
    .bind(generateId(), cid, kind, id, p.data.amount, p.data.paid_on ?? today(), p.data.method ?? null, p.data.reference ?? null, p.data.notes ?? null, who(c), now()).run();
  return c.json({ success: true, data: await recompute(c.env.DB, kind, id) }, 201);
});

/** POST /settlements/:id/reverse — undo a payment entry (kept in history, reason required). */
b.post('/settlements/:id/reverse', async (c) => {
  const reason = ((await c.req.json().catch(() => ({}))) as { reason?: string }).reason?.trim();
  if (!reason) return c.json({ success: false, error: 'A reason is required' }, 400);
  const s = await c.env.DB.prepare(`SELECT * FROM settlements WHERE id=? AND company_id=?`).bind(c.req.param('id'), c.get('user').company_id).first<any>();
  if (!s) return c.json({ success: false, error: 'Settlement not found' }, 404);
  if (s.status === 'reversed') return c.json({ success: false, error: 'Already reversed' }, 409);
  await c.env.DB.prepare(`UPDATE settlements SET status='reversed', reversed_reason=?, reversed_at=? WHERE id=?`).bind(reason, now(), s.id).run();
  return c.json({ success: true, data: await recompute(c.env.DB, s.doc_type, s.doc_id) });
});

export default b;
