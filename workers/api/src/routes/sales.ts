import { Hono } from 'hono';
import { z } from 'zod';
import { type Env, generateId, now, today } from '../lib/db';
import { authMiddleware } from '../middleware/auth';

// Milk customers, sales, dispatch and receipts.
// A sale can never exceed the saleable milk for that date. Milk from cows under an
// active veterinary withholding period is excluded from "saleable".

const sales = new Hono<Env>();
sales.use('*', authMiddleware);

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

async function availability(db: D1Database, companyId: string, date: string, excludeSaleId?: string) {
  const produced = await db
    .prepare(
      `SELECT COALESCE(SUM(m.morning_qty + m.evening_qty - m.rejected_qty), 0) AS q FROM milk_records m
       WHERE m.company_id = ? AND m.collection_date = ?`,
    )
    .bind(companyId, date)
    .first<{ q: number }>();
  const withheld = await db
    .prepare(
      `SELECT COALESCE(SUM(m.morning_qty + m.evening_qty - m.rejected_qty), 0) AS q FROM milk_records m
       WHERE m.company_id = ? AND m.collection_date = ?
         AND EXISTS (SELECT 1 FROM milk_withholding w
                     WHERE w.cow_id = m.cow_id AND w.status = 'active'
                       AND w.start_date <= ? AND w.release_date >= ?
                       AND (w.actual_release_date IS NULL OR w.actual_release_date > ?))`,
    )
    .bind(companyId, date, date, date, date)
    .first<{ q: number }>();
  let soldSql = `SELECT COALESCE(SUM(quantity_litres), 0) AS q FROM milk_sales WHERE company_id = ? AND sale_date = ? AND status = 'dispatched'`;
  const soldBinds: unknown[] = [companyId, date];
  if (excludeSaleId) { soldSql += ` AND id != ?`; soldBinds.push(excludeSaleId); }
  const sold = await db.prepare(soldSql).bind(...soldBinds).first<{ q: number }>();
  const producedQ = Number(produced?.q ?? 0);
  const withheldQ = Number(withheld?.q ?? 0);
  const soldQ = Number(sold?.q ?? 0);
  return {
    date,
    produced_litres: producedQ,
    withheld_litres: withheldQ,
    saleable_litres: Math.max(0, producedQ - withheldQ),
    sold_litres: soldQ,
    available_litres: Math.max(0, producedQ - withheldQ - soldQ),
  };
}

sales.get('/availability', async (c) => {
  try {
    const user = c.get('user');
    const date = c.req.query('date') ?? today();
    if (!DATE_RE.test(date)) return c.json({ success: false, error: 'Invalid date' }, 400);
    return c.json({ success: true, data: await availability(c.env.DB, user.company_id, date) });
  } catch (err) {
    console.error('GET /sales/availability error:', err);
    return c.json({ success: false, error: 'Failed to compute availability' }, 500);
  }
});

// ── Customers (shared customers table, dairy) ─────────────────────────────────

const CustomerSchema = z.object({
  name: z.string().min(1),
  phone: z.string().optional(),
  address: z.string().optional(),
  notes: z.string().optional(),
});

sales.get('/customers', async (c) => {
  try {
    const user = c.get('user');
    const rows = await c.env.DB
      .prepare(
        `SELECT cu.id, cu.name, cu.phone, cu.address, cu.notes,
           COALESCE((SELECT SUM(s.total_amount) FROM milk_sales s WHERE s.customer_id = cu.id AND s.status = 'dispatched'), 0) AS billed,
           COALESCE((SELECT SUM(r.amount) FROM milk_sale_receipts r JOIN milk_sales s ON s.id = r.sale_id WHERE s.customer_id = cu.id), 0) AS received
         FROM customers cu WHERE cu.company_id = ? AND cu.deleted_at IS NULL AND cu.is_active = 1 ORDER BY cu.name LIMIT 200`,
      )
      .bind(user.company_id)
      .all<any>();
    return c.json({ success: true, data: rows.results.map((r) => ({ ...r, outstanding: r.billed - r.received })) });
  } catch (err) {
    console.error('GET /sales/customers error:', err);
    return c.json({ success: false, error: 'Failed to load customers' }, 500);
  }
});

sales.post('/customers', async (c) => {
  try {
    const user = c.get('user');
    const p = CustomerSchema.safeParse(await c.req.json());
    if (!p.success) return c.json({ success: false, error: p.error.issues[0].message }, 400);
    const id = generateId();
    await c.env.DB
      .prepare(`INSERT INTO customers (id, company_id, name, phone, address, industry, category, notes) VALUES (?,?,?,?,?, 'dairy', 'milk', ?)`)
      .bind(id, user.company_id, p.data.name, p.data.phone ?? null, p.data.address ?? null, p.data.notes ?? null)
      .run();
    return c.json({ success: true, data: { id } }, 201);
  } catch (err) {
    console.error('POST /sales/customers error:', err);
    return c.json({ success: false, error: 'Failed to create customer' }, 500);
  }
});

// ── Sales ─────────────────────────────────────────────────────────────────────

const SaleSchema = z.object({
  customer_id: z.string().min(1),
  sale_date: z.string().regex(DATE_RE).optional(),
  session: z.enum(['morning', 'evening', 'other']).optional().default('morning'),
  quantity_litres: z.number().positive(),
  rate_per_litre: z.number().nonnegative(),
  notes: z.string().optional(),
});

sales.get('/', async (c) => {
  try {
    const user = c.get('user');
    const { date_from, date_to, customer_id } = c.req.query();
    let sql = `SELECT s.*, cu.name AS customer_name,
        COALESCE((SELECT SUM(r.amount) FROM milk_sale_receipts r WHERE r.sale_id = s.id), 0) AS received
      FROM milk_sales s JOIN customers cu ON cu.id = s.customer_id WHERE s.company_id = ?`;
    const binds: unknown[] = [user.company_id];
    if (date_from) { sql += ` AND s.sale_date >= ?`; binds.push(date_from); }
    if (date_to) { sql += ` AND s.sale_date <= ?`; binds.push(date_to); }
    if (customer_id) { sql += ` AND s.customer_id = ?`; binds.push(customer_id); }
    sql += ` ORDER BY s.sale_date DESC, s.created_at DESC LIMIT 300`;
    const rows = await c.env.DB.prepare(sql).bind(...binds).all<any>();
    return c.json({ success: true, data: rows.results.map((r) => ({ ...r, outstanding: r.status === 'cancelled' ? 0 : r.total_amount - r.received })) });
  } catch (err) {
    console.error('GET /sales error:', err);
    return c.json({ success: false, error: 'Failed to load sales' }, 500);
  }
});

sales.post('/', async (c) => {
  try {
    const user = c.get('user');
    const p = SaleSchema.safeParse(await c.req.json());
    if (!p.success) return c.json({ success: false, error: p.error.issues[0].message }, 400);
    const d = p.data;
    const db = c.env.DB;
    const date = d.sale_date ?? today();
    const cust = await db.prepare(`SELECT id FROM customers WHERE id = ? AND company_id = ? AND deleted_at IS NULL`).bind(d.customer_id, user.company_id).first();
    if (!cust) return c.json({ success: false, error: 'Customer not found' }, 404);
    const av = await availability(db, user.company_id, date);
    if (d.quantity_litres > av.available_litres + 1e-9) {
      return c.json({
        success: false,
        error: `Only ${av.available_litres.toFixed(1)} L is available to sell on ${date} (produced ${av.produced_litres.toFixed(1)} L, withheld ${av.withheld_litres.toFixed(1)} L, already sold ${av.sold_litres.toFixed(1)} L)`,
        availability: av,
      }, 422);
    }
    const id = generateId();
    const total = Math.round(d.quantity_litres * d.rate_per_litre * 100) / 100;
    await db
      .prepare(`INSERT INTO milk_sales (id, company_id, customer_id, sale_date, session, quantity_litres, rate_per_litre, total_amount, notes, created_by) VALUES (?,?,?,?,?,?,?,?,?,?)`)
      .bind(id, user.company_id, d.customer_id, date, d.session, d.quantity_litres, d.rate_per_litre, total, d.notes ?? null, user.id)
      .run();
    return c.json({ success: true, data: { id, total_amount: total } }, 201);
  } catch (err) {
    console.error('POST /sales error:', err);
    return c.json({ success: false, error: 'Failed to record sale' }, 500);
  }
});

sales.patch('/:id/cancel', async (c) => {
  try {
    const user = c.get('user');
    const db = c.env.DB;
    const received = await db.prepare(`SELECT COALESCE(SUM(amount),0) AS r FROM milk_sale_receipts WHERE sale_id = ?`).bind(c.req.param('id')).first<{ r: number }>();
    if (Number(received?.r ?? 0) > 0) return c.json({ success: false, error: 'A sale with receipts cannot be cancelled' }, 422);
    const res = await db.prepare(`UPDATE milk_sales SET status = 'cancelled' WHERE id = ? AND company_id = ? AND status = 'dispatched'`).bind(c.req.param('id'), user.company_id).run();
    if (!res.meta.changes) return c.json({ success: false, error: 'Sale not found or already cancelled' }, 409);
    return c.json({ success: true });
  } catch (err) {
    console.error('PATCH /sales cancel error:', err);
    return c.json({ success: false, error: 'Failed to cancel sale' }, 500);
  }
});

const ReceiptSchema = z.object({
  amount: z.number().positive(),
  received_date: z.string().regex(DATE_RE).optional(),
  method: z.enum(['cash', 'bank', 'upi', 'other']).optional().default('cash'),
  notes: z.string().optional(),
});

sales.post('/:id/receipts', async (c) => {
  try {
    const user = c.get('user');
    const db = c.env.DB;
    const p = ReceiptSchema.safeParse(await c.req.json());
    if (!p.success) return c.json({ success: false, error: p.error.issues[0].message }, 400);
    const sale = await db
      .prepare(`SELECT s.total_amount, s.status, COALESCE((SELECT SUM(amount) FROM milk_sale_receipts WHERE sale_id = s.id),0) AS received FROM milk_sales s WHERE s.id = ? AND s.company_id = ?`)
      .bind(c.req.param('id'), user.company_id).first<any>();
    if (!sale) return c.json({ success: false, error: 'Sale not found' }, 404);
    if (sale.status === 'cancelled') return c.json({ success: false, error: 'Sale is cancelled' }, 422);
    const outstanding = sale.total_amount - sale.received;
    if (p.data.amount > outstanding + 0.005) return c.json({ success: false, error: `Receipt exceeds outstanding amount of ${outstanding.toFixed(2)}` }, 422);
    const id = generateId();
    await db
      .prepare(`INSERT INTO milk_sale_receipts (id, company_id, sale_id, amount, received_date, method, notes, created_by) VALUES (?,?,?,?,?,?,?,?)`)
      .bind(id, user.company_id, c.req.param('id'), p.data.amount, p.data.received_date ?? today(), p.data.method, p.data.notes ?? null, user.id)
      .run();
    return c.json({ success: true, data: { id, outstanding: outstanding - p.data.amount } }, 201);
  } catch (err) {
    console.error('POST /sales receipts error:', err);
    return c.json({ success: false, error: 'Failed to record receipt' }, 500);
  }
});

export default sales;
