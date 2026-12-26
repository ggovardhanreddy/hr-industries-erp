import { Hono } from 'hono';
import { z } from 'zod';
import { type Env, generateId, now, today } from '../lib/db';
import { authMiddleware } from '../middleware/auth';

// Purchasing: suppliers, purchase requests, quotations, purchase orders, goods receipt.
// Rules enforced here (server-side):
//  - nothing is ordered without an authorised approval (owner / partner)
//  - pending purchase orders are NEVER counted as physical stock; stock only rises on a goods receipt
//  - a goods receipt cannot exceed the quantity still outstanding on the order line

const purchasing = new Hono<Env>();
purchasing.use('*', authMiddleware);

const CATEGORIES = ['medicine', 'feed', 'cleaning_material', 'veterinary', 'equipment', 'tools', 'spare_parts', 'other'] as const;
const isApprover = (role: string) => role === 'owner' || role === 'partner';

async function nextNumber(db: D1Database, table: string, col: string, companyId: string, prefix: string): Promise<string> {
  const row = await db.prepare(`SELECT COUNT(*) AS n FROM ${table} WHERE company_id = ?`).bind(companyId).first<{ n: number }>();
  const year = new Date().getFullYear();
  let n = Number(row?.n ?? 0) + 1;
  for (;;) {
    const candidate = `${prefix}-${year}-${String(n).padStart(4, '0')}`;
    const clash = await db.prepare(`SELECT 1 AS x FROM ${table} WHERE company_id = ? AND ${col} = ?`).bind(companyId, candidate).first();
    if (!clash) return candidate;
    n++;
  }
}

/** Quantity of an item already on approved-but-unreceived orders. Informational only, never added to stock. */
async function incomingQty(db: D1Database, companyId: string, category: string, itemId: string | null): Promise<number> {
  if (!itemId) return 0;
  const r = await db
    .prepare(
      `SELECT COALESCE(SUM(l.quantity_ordered - l.quantity_received), 0) AS q
       FROM purchase_order_lines l JOIN purchase_orders p ON p.id = l.po_id
       WHERE l.company_id = ? AND l.category = ? AND l.item_id = ? AND p.status IN ('approved','partially_received')`,
    )
    .bind(companyId, category, itemId)
    .first<{ q: number }>();
  return Number(r?.q ?? 0);
}

async function currentStock(db: D1Database, companyId: string, category: string, itemId: string | null) {
  if (!itemId) return { stock: 0, reorder: 0 };
  const table = category === 'medicine' ? 'medicine_items' : category === 'feed' ? 'feed_items' : null;
  if (table) {
    const r = await db.prepare(`SELECT current_stock AS s, reorder_level AS r FROM ${table} WHERE id = ? AND company_id = ?`).bind(itemId, companyId).first<{ s: number; r: number }>();
    return { stock: Number(r?.s ?? 0), reorder: Number(r?.r ?? 0) };
  }
  const r = await db
    .prepare(
      `SELECT COALESCE(SUM(CASE WHEN t.transaction_type IN ('consumption','waste') THEN -t.quantity ELSE t.quantity END),0) AS s, i.reorder_level AS r
       FROM inventory_items i LEFT JOIN inventory_transactions t ON t.item_id = i.id
       WHERE i.id = ? AND i.company_id = ?`,
    )
    .bind(itemId, companyId)
    .first<{ s: number; r: number }>();
  return { stock: Number(r?.s ?? 0), reorder: Number(r?.r ?? 0) };
}

// ── Suppliers ─────────────────────────────────────────────────────────────────

const SupplierSchema = z.object({
  name: z.string().min(1),
  code: z.string().optional(),
  phone: z.string().optional(),
  email: z.string().email().optional().or(z.literal('')),
  address: z.string().optional(),
  gst_number: z.string().optional(),
  category: z.string().optional(),
  notes: z.string().optional(),
});

purchasing.get('/suppliers', async (c) => {
  try {
    const user = c.get('user');
    const q = c.req.query('q');
    let sql = `SELECT s.*,
        COALESCE((SELECT SUM(b.total_amount - b.paid_amount) FROM bills b WHERE b.supplier_id = s.id AND b.status NOT IN ('cancelled','paid','draft')), 0) AS outstanding
      FROM suppliers s WHERE s.company_id = ? AND s.deleted_at IS NULL`;
    const binds: unknown[] = [user.company_id];
    if (q) { sql += ` AND (s.name LIKE ? OR s.phone LIKE ? OR s.code LIKE ?)`; binds.push(`%${q}%`, `%${q}%`, `%${q}%`); }
    sql += ` ORDER BY s.name LIMIT 200`;
    const rows = await c.env.DB.prepare(sql).bind(...binds).all();
    return c.json({ success: true, data: rows.results });
  } catch (err) {
    console.error('GET /purchasing/suppliers error:', err);
    return c.json({ success: false, error: 'Failed to load suppliers' }, 500);
  }
});

purchasing.post('/suppliers', async (c) => {
  try {
    const user = c.get('user');
    const p = SupplierSchema.safeParse(await c.req.json());
    if (!p.success) return c.json({ success: false, error: p.error.issues[0].message }, 400);
    const d = p.data;
    const id = generateId();
    await c.env.DB
      .prepare(`INSERT INTO suppliers (id, company_id, name, code, phone, email, address, gst_number, industry, category, notes) VALUES (?,?,?,?,?,?,?,?,'dairy',?,?)`)
      .bind(id, user.company_id, d.name, d.code ?? null, d.phone ?? null, d.email || null, d.address ?? null, d.gst_number ?? null, d.category ?? null, d.notes ?? null)
      .run();
    return c.json({ success: true, data: { id } }, 201);
  } catch (err) {
    console.error('POST /purchasing/suppliers error:', err);
    return c.json({ success: false, error: 'Failed to create supplier' }, 500);
  }
});

purchasing.patch('/suppliers/:id', async (c) => {
  try {
    const user = c.get('user');
    const p = SupplierSchema.partial().safeParse(await c.req.json());
    if (!p.success) return c.json({ success: false, error: p.error.issues[0].message }, 400);
    const allowed = ['name', 'code', 'phone', 'email', 'address', 'gst_number', 'category', 'notes'] as const;
    const sets: string[] = []; const binds: unknown[] = [];
    for (const k of allowed) if (p.data[k] !== undefined) { sets.push(`${k} = ?`); binds.push(p.data[k] === '' ? null : p.data[k]); }
    if (sets.length === 0) return c.json({ success: false, error: 'Nothing to update' }, 400);
    sets.push('updated_at = ?'); binds.push(now());
    const res = await c.env.DB.prepare(`UPDATE suppliers SET ${sets.join(', ')} WHERE id = ? AND company_id = ? AND deleted_at IS NULL`).bind(...binds, c.req.param('id'), user.company_id).run();
    if (!res.meta.changes) return c.json({ success: false, error: 'Supplier not found' }, 404);
    return c.json({ success: true });
  } catch (err) {
    console.error('PATCH /purchasing/suppliers error:', err);
    return c.json({ success: false, error: 'Failed to update supplier' }, 500);
  }
});

// ── Suggestions (stock vs reorder, net of incoming approved orders) ───────────

purchasing.get('/suggestions', async (c) => {
  try {
    const user = c.get('user');
    const db = c.env.DB;
    const out: Record<string, unknown>[] = [];
    const meds = await db.prepare(`SELECT id, name, unit, current_stock, reorder_level FROM medicine_items WHERE company_id = ? AND is_active = 1 AND current_stock <= reorder_level`).bind(user.company_id).all<any>();
    const feeds = await db.prepare(`SELECT id, name, unit, current_stock, reorder_level FROM feed_items WHERE company_id = ? AND is_active = 1 AND current_stock <= reorder_level`).bind(user.company_id).all<any>();
    for (const [cat, rows] of [['medicine', meds.results], ['feed', feeds.results]] as const) {
      for (const r of rows) {
        const incoming = await incomingQty(db, user.company_id, cat, r.id);
        // Target stock is not stored per item, so target = 2 x reorder level (stated in the UI).
        const target = r.reorder_level * 2;
        const suggested = Math.max(0, target - r.current_stock - incoming);
        const open = await db.prepare(`SELECT COUNT(*) AS n FROM purchase_requests WHERE company_id = ? AND item_id = ? AND status IN ('pending','approved','ordered')`).bind(user.company_id, r.id).first<{ n: number }>();
        out.push({ category: cat, item_id: r.id, item_name: r.name, unit: r.unit, current_stock: r.current_stock, reorder_level: r.reorder_level,
          incoming_on_order: incoming, target_stock: target, suggested_qty: suggested, open_requests: Number(open?.n ?? 0) });
      }
    }
    return c.json({ success: true, data: out });
  } catch (err) {
    console.error('GET /purchasing/suggestions error:', err);
    return c.json({ success: false, error: 'Failed to compute suggestions' }, 500);
  }
});

// ── Purchase requests ─────────────────────────────────────────────────────────

const RequestSchema = z.object({
  category: z.enum(CATEGORIES),
  item_id: z.string().optional(),
  item_name: z.string().min(1),
  quantity_required: z.number().positive(),
  unit: z.string().min(1),
  priority: z.enum(['low', 'normal', 'high', 'urgent']).optional().default('normal'),
  notes: z.string().optional(),
});

purchasing.get('/requests', async (c) => {
  try {
    const user = c.get('user');
    const status = c.req.query('status');
    let sql = `SELECT * FROM purchase_requests WHERE company_id = ?`;
    const binds: unknown[] = [user.company_id];
    if (status) { sql += ` AND status = ?`; binds.push(status); }
    sql += ` ORDER BY created_at DESC LIMIT 200`;
    return c.json({ success: true, data: (await c.env.DB.prepare(sql).bind(...binds).all()).results });
  } catch (err) {
    console.error('GET /purchasing/requests error:', err);
    return c.json({ success: false, error: 'Failed to load requests' }, 500);
  }
});

purchasing.post('/requests', async (c) => {
  try {
    const user = c.get('user');
    const p = RequestSchema.safeParse(await c.req.json());
    if (!p.success) return c.json({ success: false, error: p.error.issues[0].message }, 400);
    const d = p.data;
    const db = c.env.DB;
    const { stock, reorder } = await currentStock(db, user.company_id, d.category, d.item_id ?? null);
    const incoming = await incomingQty(db, user.company_id, d.category, d.item_id ?? null);
    const suggested = Math.max(0, reorder * 2 - stock - incoming);
    const id = generateId();
    const prNumber = await nextNumber(db, 'purchase_requests', 'pr_number', user.company_id, 'PR');
    await db
      .prepare(`INSERT INTO purchase_requests (id, company_id, pr_number, category, item_id, item_name, quantity_required, unit, current_stock, min_stock, suggested_qty, priority, status, notes) VALUES (?,?,?,?,?,?,?,?,?,?,?,?, 'pending', ?)`)
      .bind(id, user.company_id, prNumber, d.category, d.item_id ?? null, d.item_name, d.quantity_required, d.unit, stock, reorder, suggested, d.priority, d.notes ?? null)
      .run();
    return c.json({ success: true, data: { id, pr_number: prNumber } }, 201);
  } catch (err) {
    console.error('POST /purchasing/requests error:', err);
    return c.json({ success: false, error: 'Failed to create request' }, 500);
  }
});

for (const action of ['approve', 'reject'] as const) {
  purchasing.patch(`/requests/:id/${action}`, async (c) => {
    try {
      const user = c.get('user');
      if (!isApprover(user.role)) return c.json({ success: false, error: 'Only an owner or partner can approve or reject requests' }, 403);
      const ts = now();
      const status = action === 'approve' ? 'approved' : 'rejected';
      const res = await c.env.DB
        .prepare(`UPDATE purchase_requests SET status = ?, approved_by = ?, approved_at = ?, updated_at = ? WHERE id = ? AND company_id = ? AND status = 'pending'`)
        .bind(status, user.id, ts, ts, c.req.param('id'), user.company_id)
        .run();
      if (!res.meta.changes) return c.json({ success: false, error: 'Request not found or not pending' }, 409);
      return c.json({ success: true });
    } catch (err) {
      console.error(`PATCH /purchasing/requests ${action} error:`, err);
      return c.json({ success: false, error: `Failed to ${action} request` }, 500);
    }
  });
}

// ── Quotations ────────────────────────────────────────────────────────────────

const QuoteSchema = z.object({
  supplier_id: z.string().min(1),
  purchase_request_id: z.string().optional(),
  item_name: z.string().min(1),
  unit: z.string().min(1),
  quantity: z.number().positive(),
  unit_price: z.number().nonnegative(),
  valid_until: z.string().optional(),
  notes: z.string().optional(),
});

purchasing.get('/quotations', async (c) => {
  try {
    const user = c.get('user');
    const rows = await c.env.DB
      .prepare(`SELECT q.*, s.name AS supplier_name FROM supplier_quotations q JOIN suppliers s ON s.id = q.supplier_id WHERE q.company_id = ? ORDER BY q.created_at DESC LIMIT 200`)
      .bind(user.company_id).all();
    return c.json({ success: true, data: rows.results });
  } catch (err) {
    console.error('GET /purchasing/quotations error:', err);
    return c.json({ success: false, error: 'Failed to load quotations' }, 500);
  }
});

purchasing.post('/quotations', async (c) => {
  try {
    const user = c.get('user');
    const p = QuoteSchema.safeParse(await c.req.json());
    if (!p.success) return c.json({ success: false, error: p.error.issues[0].message }, 400);
    const d = p.data;
    const sup = await c.env.DB.prepare(`SELECT id FROM suppliers WHERE id = ? AND company_id = ?`).bind(d.supplier_id, user.company_id).first();
    if (!sup) return c.json({ success: false, error: 'Supplier not found' }, 404);
    const id = generateId();
    await c.env.DB
      .prepare(`INSERT INTO supplier_quotations (id, company_id, supplier_id, purchase_request_id, item_name, unit, quantity, unit_price, valid_until, notes) VALUES (?,?,?,?,?,?,?,?,?,?)`)
      .bind(id, user.company_id, d.supplier_id, d.purchase_request_id ?? null, d.item_name, d.unit, d.quantity, d.unit_price, d.valid_until ?? null, d.notes ?? null)
      .run();
    return c.json({ success: true, data: { id } }, 201);
  } catch (err) {
    console.error('POST /purchasing/quotations error:', err);
    return c.json({ success: false, error: 'Failed to save quotation' }, 500);
  }
});

// ── Purchase orders ───────────────────────────────────────────────────────────

const OrderSchema = z.object({
  supplier_id: z.string().min(1),
  order_date: z.string().optional(),
  expected_date: z.string().optional(),
  notes: z.string().optional(),
  lines: z.array(z.object({
    purchase_request_id: z.string().optional(),
    category: z.enum(CATEGORIES),
    item_id: z.string().optional(),
    item_name: z.string().min(1),
    unit: z.string().min(1),
    quantity: z.number().positive(),
    unit_cost: z.number().nonnegative(),
  })).min(1, 'At least one line is required'),
});

purchasing.get('/orders', async (c) => {
  try {
    const user = c.get('user');
    const status = c.req.query('status');
    let sql = `SELECT p.*, s.name AS supplier_name FROM purchase_orders p JOIN suppliers s ON s.id = p.supplier_id WHERE p.company_id = ?`;
    const binds: unknown[] = [user.company_id];
    if (status) { sql += ` AND p.status = ?`; binds.push(status); }
    sql += ` ORDER BY p.created_at DESC LIMIT 200`;
    return c.json({ success: true, data: (await c.env.DB.prepare(sql).bind(...binds).all()).results });
  } catch (err) {
    console.error('GET /purchasing/orders error:', err);
    return c.json({ success: false, error: 'Failed to load orders' }, 500);
  }
});

purchasing.get('/orders/:id', async (c) => {
  try {
    const user = c.get('user');
    const db = c.env.DB;
    const po = await db.prepare(`SELECT p.*, s.name AS supplier_name FROM purchase_orders p JOIN suppliers s ON s.id = p.supplier_id WHERE p.id = ? AND p.company_id = ?`).bind(c.req.param('id'), user.company_id).first();
    if (!po) return c.json({ success: false, error: 'Order not found' }, 404);
    const lines = await db.prepare(`SELECT * FROM purchase_order_lines WHERE po_id = ? ORDER BY rowid`).bind(c.req.param('id')).all();
    const receipts = await db.prepare(`SELECT * FROM goods_receipts WHERE po_id = ? ORDER BY receipt_date DESC`).bind(c.req.param('id')).all();
    return c.json({ success: true, data: { ...po, lines: lines.results, receipts: receipts.results } });
  } catch (err) {
    console.error('GET /purchasing/orders/:id error:', err);
    return c.json({ success: false, error: 'Failed to load order' }, 500);
  }
});

purchasing.post('/orders', async (c) => {
  try {
    const user = c.get('user');
    const p = OrderSchema.safeParse(await c.req.json());
    if (!p.success) return c.json({ success: false, error: p.error.issues[0].message }, 400);
    const d = p.data;
    const db = c.env.DB;
    const sup = await db.prepare(`SELECT id FROM suppliers WHERE id = ? AND company_id = ? AND deleted_at IS NULL`).bind(d.supplier_id, user.company_id).first();
    if (!sup) return c.json({ success: false, error: 'Supplier not found' }, 404);
    for (const l of d.lines) {
      if (l.purchase_request_id) {
        const pr = await db.prepare(`SELECT status FROM purchase_requests WHERE id = ? AND company_id = ?`).bind(l.purchase_request_id, user.company_id).first<{ status: string }>();
        if (!pr) return c.json({ success: false, error: 'Linked purchase request not found' }, 404);
        if (pr.status !== 'approved') return c.json({ success: false, error: 'Only approved purchase requests can be ordered' }, 422);
      }
    }
    const id = generateId();
    const poNumber = await nextNumber(db, 'purchase_orders', 'po_number', user.company_id, 'PO');
    const subtotal = d.lines.reduce((s, l) => s + l.quantity * l.unit_cost, 0);
    const stmts = [
      db.prepare(`INSERT INTO purchase_orders (id, company_id, po_number, supplier_id, status, order_date, expected_date, subtotal, notes, created_by) VALUES (?,?,?,?, 'pending_approval', ?,?,?,?,?)`)
        .bind(id, user.company_id, poNumber, d.supplier_id, d.order_date ?? today(), d.expected_date ?? null, subtotal, d.notes ?? null, user.id),
      ...d.lines.map((l) =>
        db.prepare(`INSERT INTO purchase_order_lines (id, company_id, po_id, purchase_request_id, category, item_id, item_name, unit, quantity_ordered, unit_cost) VALUES (?,?,?,?,?,?,?,?,?,?)`)
          .bind(generateId(), user.company_id, id, l.purchase_request_id ?? null, l.category, l.item_id ?? null, l.item_name, l.unit, l.quantity, l.unit_cost)),
    ];
    await db.batch(stmts);
    return c.json({ success: true, data: { id, po_number: poNumber, subtotal } }, 201);
  } catch (err) {
    console.error('POST /purchasing/orders error:', err);
    return c.json({ success: false, error: 'Failed to create order' }, 500);
  }
});

purchasing.patch('/orders/:id/approve', async (c) => {
  try {
    const user = c.get('user');
    if (!isApprover(user.role)) return c.json({ success: false, error: 'Only an owner or partner can approve purchase orders' }, 403);
    const db = c.env.DB;
    const ts = now();
    const res = await db.prepare(`UPDATE purchase_orders SET status = 'approved', approved_by = ?, approved_at = ?, updated_at = ? WHERE id = ? AND company_id = ? AND status = 'pending_approval'`)
      .bind(user.id, ts, ts, c.req.param('id'), user.company_id).run();
    if (!res.meta.changes) return c.json({ success: false, error: 'Order not found or not awaiting approval' }, 409);
    await db.prepare(`UPDATE purchase_requests SET status = 'ordered', updated_at = ? WHERE id IN (SELECT purchase_request_id FROM purchase_order_lines WHERE po_id = ? AND purchase_request_id IS NOT NULL)`).bind(ts, c.req.param('id')).run();
    return c.json({ success: true });
  } catch (err) {
    console.error('PATCH /purchasing/orders approve error:', err);
    return c.json({ success: false, error: 'Failed to approve order' }, 500);
  }
});

purchasing.patch('/orders/:id/cancel', async (c) => {
  try {
    const user = c.get('user');
    if (!isApprover(user.role)) return c.json({ success: false, error: 'Only an owner or partner can cancel purchase orders' }, 403);
    const res = await c.env.DB.prepare(`UPDATE purchase_orders SET status = 'cancelled', updated_at = ? WHERE id = ? AND company_id = ? AND status IN ('pending_approval','approved')`)
      .bind(now(), c.req.param('id'), user.company_id).run();
    if (!res.meta.changes) return c.json({ success: false, error: 'Order not found, already received in part, or already closed' }, 409);
    return c.json({ success: true });
  } catch (err) {
    console.error('PATCH /purchasing/orders cancel error:', err);
    return c.json({ success: false, error: 'Failed to cancel order' }, 500);
  }
});

const ReceiptSchema = z.object({
  receipt_date: z.string().optional(),
  notes: z.string().optional(),
  lines: z.array(z.object({
    po_line_id: z.string().min(1),
    quantity: z.number().positive(),
    batch_number: z.string().optional(),
    expiry_date: z.string().optional(),
    shed: z.enum(['HR', 'LR']).optional(), // feed only: which shed receives it; otherwise it waits unallocated
  })).min(1),
});

// Goods receipt: the only place purchased stock enters inventory.
purchasing.post('/orders/:id/receive', async (c) => {
  try {
    const user = c.get('user');
    const db = c.env.DB;
    const p = ReceiptSchema.safeParse(await c.req.json());
    if (!p.success) return c.json({ success: false, error: p.error.issues[0].message }, 400);
    const d = p.data;
    const po = await db.prepare(`SELECT * FROM purchase_orders WHERE id = ? AND company_id = ?`).bind(c.req.param('id'), user.company_id).first<any>();
    if (!po) return c.json({ success: false, error: 'Order not found' }, 404);
    if (!['approved', 'partially_received'].includes(po.status)) return c.json({ success: false, error: `Order is ${po.status}; goods can only be received on an approved order` }, 422);

    const lineRows = await db.prepare(`SELECT * FROM purchase_order_lines WHERE po_id = ?`).bind(po.id).all<any>();
    const byId = new Map(lineRows.results.map((l) => [l.id as string, l]));
    const seen = new Set<string>();
    for (const rl of d.lines) {
      const l = byId.get(rl.po_line_id);
      if (!l) return c.json({ success: false, error: 'A receipt line does not belong to this order' }, 400);
      if (seen.has(rl.po_line_id)) return c.json({ success: false, error: 'Duplicate line in receipt' }, 400);
      seen.add(rl.po_line_id);
      const outstanding = l.quantity_ordered - l.quantity_received;
      if (rl.quantity > outstanding + 1e-9) return c.json({ success: false, error: `Cannot receive ${rl.quantity} of ${l.item_name}; only ${outstanding} outstanding` }, 422);
      if (l.category === 'medicine' && !rl.expiry_date) return c.json({ success: false, error: `Expiry date is required for medicine: ${l.item_name}` }, 422);
      if (l.category === 'medicine' && rl.expiry_date && rl.expiry_date < (d.receipt_date ?? today())) return c.json({ success: false, code: 'expired_batch', error: `${l.item_name} is already expired and cannot be received into stock` }, 422);
      if ((l.category === 'medicine' || l.category === 'feed' || l.category === 'other' || l.category === 'cleaning_material' || l.category === 'veterinary' || l.category === 'equipment' || l.category === 'tools' || l.category === 'spare_parts') && !l.item_id) {
        return c.json({ success: false, error: `${l.item_name} is not linked to a stock item, so it cannot be received into stock. Link it to an item first.` }, 422);
      }
    }

    const ts = now();
    const date = d.receipt_date ?? today();
    const receiptId = generateId();
    const stmts: D1PreparedStatement[] = [
      db.prepare(`INSERT INTO goods_receipts (id, company_id, po_id, receipt_date, received_by, notes) VALUES (?,?,?,?,?,?)`).bind(receiptId, user.company_id, po.id, date, user.id, d.notes ?? null),
    ];
    for (const rl of d.lines) {
      const l = byId.get(rl.po_line_id)!;
      stmts.push(db.prepare(`INSERT INTO goods_receipt_lines (id, company_id, receipt_id, po_line_id, quantity, batch_number, expiry_date) VALUES (?,?,?,?,?,?,?)`)
        .bind(generateId(), user.company_id, receiptId, l.id, rl.quantity, rl.batch_number ?? null, rl.expiry_date ?? null));
      stmts.push(db.prepare(`UPDATE purchase_order_lines SET quantity_received = quantity_received + ? WHERE id = ?`).bind(rl.quantity, l.id));
      if (l.category === 'medicine') {
        stmts.push(db.prepare(`INSERT INTO medicine_batches (id, company_id, medicine_id, batch_number, supplier_id, purchase_date, expiry_date, quantity, unit_cost, remaining_qty) VALUES (?,?,?,?,?,?,?,?,?,?)`)
          .bind(generateId(), user.company_id, l.item_id, rl.batch_number ?? null, po.supplier_id, date, rl.expiry_date ?? null, rl.quantity, l.unit_cost, rl.quantity));
        stmts.push(db.prepare(`UPDATE medicine_items SET current_stock = current_stock + ?, updated_at = ? WHERE id = ? AND company_id = ?`).bind(rl.quantity, ts, l.item_id, user.company_id));
      } else if (l.category === 'feed') {
        stmts.push(db.prepare(`INSERT INTO feed_transactions (id, company_id, feed_item_id, transaction_type, quantity, unit_cost, supplier_id, reference, transaction_date, shed) VALUES (?,?,?,'purchase',?,?,?,?,?,?)`)
          .bind(generateId(), user.company_id, l.item_id, rl.quantity, l.unit_cost, po.supplier_id, po.po_number, date, rl.shed ?? null));
        stmts.push(db.prepare(`UPDATE feed_items SET current_stock = current_stock + ?, updated_at = ? WHERE id = ? AND company_id = ?`).bind(rl.quantity, ts, l.item_id, user.company_id));
        stmts.push(db.prepare(`INSERT INTO feed_shed_stock (company_id, feed_item_id, shed, quantity, updated_at) VALUES (?,?,?,?,?) ON CONFLICT(company_id, feed_item_id, shed) DO UPDATE SET quantity = quantity + excluded.quantity, updated_at = excluded.updated_at`).bind(user.company_id, l.item_id, rl.shed ?? 'NONE', rl.quantity, ts));
      } else {
        stmts.push(db.prepare(`INSERT INTO inventory_transactions (id, company_id, item_id, transaction_type, transaction_date, quantity, unit_cost, total_cost, reference_type, reference_id, created_by) VALUES (?,?,?,'purchase',?,?,?,?,'purchase_order',?,?)`)
          .bind(generateId(), user.company_id, l.item_id, date, rl.quantity, l.unit_cost, rl.quantity * l.unit_cost, po.id, user.id));
      }
    }
    await db.batch(stmts);

    const after = await db.prepare(`SELECT COUNT(*) AS total, SUM(CASE WHEN quantity_received >= quantity_ordered THEN 1 ELSE 0 END) AS done FROM purchase_order_lines WHERE po_id = ?`).bind(po.id).first<{ total: number; done: number }>();
    const complete = Number(after?.done ?? 0) === Number(after?.total ?? -1);
    await db.prepare(`UPDATE purchase_orders SET status = ?, updated_at = ? WHERE id = ?`).bind(complete ? 'received' : 'partially_received', ts, po.id).run();
    if (complete) {
      await db.prepare(`UPDATE purchase_requests SET status = 'received', updated_at = ? WHERE id IN (SELECT purchase_request_id FROM purchase_order_lines WHERE po_id = ? AND purchase_request_id IS NOT NULL)`).bind(ts, po.id).run();
    }
    return c.json({ success: true, data: { receipt_id: receiptId, order_status: complete ? 'received' : 'partially_received' } }, 201);
  } catch (err) {
    console.error('POST /purchasing/orders receive error:', err);
    return c.json({ success: false, error: 'Failed to record goods receipt' }, 500);
  }
});

export default purchasing;
