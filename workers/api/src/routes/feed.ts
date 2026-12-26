import { Hono } from 'hono';
import { z } from 'zod';
import { type Env, generateId, now, today } from '../lib/db';
import { authMiddleware } from '../middleware/auth';

const feed = new Hono<Env>();
feed.use('*', authMiddleware);

// ── Zod Schemas ────────────────────────────────────────────────────────────────

const FeedItemSchema = z.object({
  name: z.string().min(1),
  category: z.string().optional(),
  unit: z.string().min(1),
  current_stock: z.number().nonnegative().optional().default(0),
  reorder_level: z.number().nonnegative().optional().default(0),
  storage_location: z.string().optional(),
});

const FeedTransactionSchema = z.object({
  feed_item_id: z.string().min(1),
  transaction_type: z.enum(['purchase', 'wastage', 'adjustment']),
  quantity: z.number(), // signed for adjustment (negative = reduce stock)
  unit_cost: z.number().nonnegative().optional().default(0),
  supplier_id: z.string().optional(),
  bill_id: z.string().optional(),
  transaction_date: z.string(),
  shed: z.enum(['HR', 'LR']).optional(),
  notes: z.string().optional(),
});

const FeedDistributionSchema = z.object({
  feed_item_id: z.string().min(1),
  entity_type: z.enum(['cow', 'calf', 'shed']),
  entity_id: z.string().optional(),
  distribution_date: z.string(),
  session: z.string().optional(), // e.g., 'morning', 'evening'
  quantity: z.number().positive(),
  shed: z.enum(['HR', 'LR']).optional(),
  notes: z.string().optional(),
});

const TransferSchema = z.object({
  feed_item_id: z.string().min(1),
  from_shed: z.enum(['HR', 'LR', 'NONE']),
  to_shed: z.enum(['HR', 'LR']),
  quantity: z.number().positive(),
  reason: z.string().optional(),
  transfer_date: z.string().optional(),
});

/** Adds delta to one shed pool. The table's CHECK (quantity >= 0) makes an overdraw fail the whole batch. */
const poolStmt = (db: D1Database, co: string, item: string, shed: string, delta: number, ts: string) =>
  delta < 0
    // A removal only ever updates an existing row (SQLite would test the CHECK on a would-be new row first).
    ? db.prepare(`UPDATE feed_shed_stock SET quantity = quantity + ?, updated_at = ? WHERE company_id = ? AND feed_item_id = ? AND shed = ?`).bind(delta, ts, co, item, shed)
    : db.prepare(`INSERT INTO feed_shed_stock (company_id, feed_item_id, shed, quantity, updated_at) VALUES (?,?,?,?,?)
              ON CONFLICT(company_id, feed_item_id, shed) DO UPDATE SET quantity = quantity + excluded.quantity, updated_at = excluded.updated_at`)
    .bind(co, item, shed, delta, ts);
const poolQty = async (db: D1Database, co: string, item: string, shed: string) =>
  (await db.prepare(`SELECT quantity FROM feed_shed_stock WHERE company_id = ? AND feed_item_id = ? AND shed = ?`).bind(co, item, shed).first<{ quantity: number }>())?.quantity ?? 0;

// ── Feed Items ─────────────────────────────────────────────────────────────────

feed.get('/items', async (c) => {
  try {
    const user = c.get('user');
    const db = c.env.DB;
    const { category, low_stock } = c.req.query();

    let query = `SELECT * FROM feed_items WHERE company_id = ?`;
    const binds: unknown[] = [user.company_id];

    if (category) {
      query += ` AND category = ?`;
      binds.push(category);
    }
    if (low_stock === 'true') {
      query += ` AND current_stock <= reorder_level`;
    }
    query += ` ORDER BY name ASC`;

    const rows = await db.prepare(query).bind(...binds).all<Record<string, unknown>>();
    return c.json({ success: true, data: rows.results, count: rows.results.length });
  } catch (err) {
    console.error('GET /feed/items error:', err);
    return c.json({ success: false, error: 'Failed to fetch feed items' }, 500);
  }
});

feed.post('/items', async (c) => {
  try {
    const user = c.get('user');
    const db = c.env.DB;
    const body = await c.req.json();
    const parsed = FeedItemSchema.safeParse(body);
    if (!parsed.success) return c.json({ success: false, error: parsed.error.flatten() }, 400);

    const d = parsed.data;
    const id = generateId();
    const ts = now();

    const stmts = [db
      .prepare(
        `INSERT INTO feed_items
           (id, company_id, name, category, unit, current_stock, reorder_level,
            storage_location, created_at, updated_at)
         VALUES (?,?,?,?,?,?,?,?,?,?)`,
      )
      .bind(
        id, user.company_id, d.name, d.category ?? null, d.unit,
        d.current_stock ?? 0, d.reorder_level ?? 0,
        d.storage_location ?? null, ts, ts,
      )];
    if ((d.current_stock ?? 0) > 0) stmts.push(poolStmt(db, user.company_id, id, 'NONE', d.current_stock ?? 0, ts)); // unallocated until transferred to a shed
    await db.batch(stmts);

    const row = await db.prepare(`SELECT * FROM feed_items WHERE id = ?`).bind(id).first();
    return c.json({ success: true, data: row }, 201);
  } catch (err) {
    console.error('POST /feed/items error:', err);
    return c.json({ success: false, error: 'Failed to create feed item' }, 500);
  }
});

feed.get('/items/:id', async (c) => {
  try {
    const user = c.get('user');
    const db = c.env.DB;
    const id = c.req.param('id');

    const item = await db
      .prepare(`SELECT * FROM feed_items WHERE id = ? AND company_id = ?`)
      .bind(id, user.company_id)
      .first<Record<string, unknown>>();
    if (!item) return c.json({ success: false, error: 'Feed item not found' }, 404);

    const transactions = await db
      .prepare(
        `SELECT * FROM feed_transactions
         WHERE company_id = ? AND feed_item_id = ?
         ORDER BY transaction_date DESC LIMIT 20`,
      )
      .bind(user.company_id, id)
      .all<Record<string, unknown>>();

    return c.json({
      success: true,
      data: { ...item, recent_transactions: transactions.results },
    });
  } catch (err) {
    return c.json({ success: false, error: 'Failed to fetch feed item' }, 500);
  }
});

feed.patch('/items/:id', async (c) => {
  try {
    const user = c.get('user');
    const db = c.env.DB;
    const id = c.req.param('id');
    const body = await c.req.json();
    const parsed = FeedItemSchema.partial().safeParse(body);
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
      .prepare(`UPDATE feed_items SET ${fields.join(', ')} WHERE id = ? AND company_id = ?`)
      .bind(...vals)
      .run();

    const row = await db.prepare(`SELECT * FROM feed_items WHERE id = ?`).bind(id).first();
    return c.json({ success: true, data: row });
  } catch (err) {
    return c.json({ success: false, error: 'Failed to update feed item' }, 500);
  }
});

// ── Feed Transactions ──────────────────────────────────────────────────────────

feed.get('/transactions', async (c) => {
  try {
    const user = c.get('user');
    const db = c.env.DB;
    const { feed_item_id, type, date_from, date_to } = c.req.query();

    let query = `
      SELECT ft.*, fi.name AS feed_item_name, fi.unit
      FROM feed_transactions ft
      LEFT JOIN feed_items fi ON fi.id = ft.feed_item_id
      WHERE ft.company_id = ?
    `;
    const binds: unknown[] = [user.company_id];

    if (feed_item_id) {
      query += ` AND ft.feed_item_id = ?`;
      binds.push(feed_item_id);
    }
    if (type) {
      query += ` AND ft.transaction_type = ?`;
      binds.push(type);
    }
    if (date_from) {
      query += ` AND ft.transaction_date >= ?`;
      binds.push(date_from);
    }
    if (date_to) {
      query += ` AND ft.transaction_date <= ?`;
      binds.push(date_to);
    }
    query += ` ORDER BY ft.transaction_date DESC`;

    const rows = await db.prepare(query).bind(...binds).all<Record<string, unknown>>();
    return c.json({ success: true, data: rows.results, count: rows.results.length });
  } catch (err) {
    return c.json({ success: false, error: 'Failed to fetch feed transactions' }, 500);
  }
});

feed.post('/transactions', async (c) => {
  try {
    const user = c.get('user');
    const db = c.env.DB;
    const body = await c.req.json();
    const parsed = FeedTransactionSchema.safeParse(body);
    if (!parsed.success) return c.json({ success: false, error: parsed.error.flatten() }, 400);

    const d = parsed.data;

    // Validate feed item exists
    const item = await db
      .prepare(`SELECT id, current_stock FROM feed_items WHERE id = ? AND company_id = ?`)
      .bind(d.feed_item_id, user.company_id)
      .first<{ id: string; current_stock: number }>();
    if (!item) return c.json({ success: false, error: 'Feed item not found' }, 404);

    // Every stock movement belongs to exactly one shed.
    if (!d.shed) return c.json({ success: false, code: 'shed_required', error: 'Choose the shed (Shed A – HR or Shed B – LR) this stock movement belongs to' }, 400);

    const id = generateId();
    const ts = now();
    let stockDelta: number;
    if (d.transaction_type === 'purchase') stockDelta = Math.abs(d.quantity);
    else if (d.transaction_type === 'wastage') stockDelta = -Math.abs(d.quantity);
    else stockDelta = d.quantity; // adjustment: signed
    if (d.quantity === 0) return c.json({ success: false, error: 'Quantity cannot be zero' }, 400);

    if (stockDelta < 0) {
      const have = await poolQty(db, user.company_id, d.feed_item_id, d.shed);
      if (have < -stockDelta) return c.json({ success: false, code: 'insufficient_shed_stock', error: `Only ${have} ${d.shed === 'HR' ? 'in Shed A – HR' : 'in Shed B – LR'} (needs ${-stockDelta}). Transfer stock into this shed first.` }, 400);
    }

    await c.env.DB.batch([
      c.env.DB
        .prepare(
          `INSERT INTO feed_transactions
             (id, company_id, feed_item_id, transaction_type, quantity, unit_cost,
              supplier_id, bill_id, transaction_date, shed, created_at)
           VALUES (?,?,?,?,?,?,?,?,?,?,?)`,
        )
        .bind(
          id, user.company_id, d.feed_item_id, d.transaction_type,
          d.quantity, d.unit_cost ?? 0, d.supplier_id ?? null,
          d.bill_id ?? null, d.transaction_date, d.shed, ts,
        ),
      c.env.DB
        .prepare(`UPDATE feed_items SET current_stock = current_stock + ?, updated_at = ? WHERE id = ? AND company_id = ?`)
        .bind(stockDelta, ts, d.feed_item_id, user.company_id),
      poolStmt(c.env.DB, user.company_id, d.feed_item_id, d.shed, stockDelta, ts),
    ]);

    const row = await db
      .prepare(`SELECT * FROM feed_transactions WHERE id = ?`)
      .bind(id)
      .first();
    return c.json({ success: true, data: row }, 201);
  } catch (err) {
    console.error('POST /feed/transactions error:', err);
    return c.json({ success: false, error: 'Failed to record feed transaction' }, 500);
  }
});

// ── Feed Distribution ──────────────────────────────────────────────────────────

feed.get('/distribution', async (c) => {
  try {
    const user = c.get('user');
    const db = c.env.DB;
    const { entity_type, entity_id, date_from, date_to } = c.req.query();

    let query = `
      SELECT fd.*, fi.name AS feed_item_name, fi.unit
      FROM feed_distribution fd
      LEFT JOIN feed_items fi ON fi.id = fd.feed_item_id
      WHERE fd.company_id = ?
    `;
    const binds: unknown[] = [user.company_id];

    if (entity_type) {
      query += ` AND fd.entity_type = ?`;
      binds.push(entity_type);
    }
    if (entity_id) {
      query += ` AND fd.entity_id = ?`;
      binds.push(entity_id);
    }
    if (date_from) {
      query += ` AND fd.distribution_date >= ?`;
      binds.push(date_from);
    }
    if (date_to) {
      query += ` AND fd.distribution_date <= ?`;
      binds.push(date_to);
    }
    query += ` ORDER BY fd.distribution_date DESC`;

    const rows = await db.prepare(query).bind(...binds).all<Record<string, unknown>>();
    return c.json({ success: true, data: rows.results, count: rows.results.length });
  } catch (err) {
    return c.json({ success: false, error: 'Failed to fetch feed distribution' }, 500);
  }
});

feed.post('/distribution', async (c) => {
  try {
    const user = c.get('user');
    const db = c.env.DB;
    const body = await c.req.json();
    const parsed = FeedDistributionSchema.safeParse(body);
    if (!parsed.success) return c.json({ success: false, error: parsed.error.flatten() }, 400);

    const d = parsed.data;

    const item = await db
      .prepare(`SELECT id, current_stock FROM feed_items WHERE id = ? AND company_id = ?`)
      .bind(d.feed_item_id, user.company_id)
      .first<{ id: string; current_stock: number }>();
    if (!item) return c.json({ success: false, error: 'Feed item not found' }, 404);

    // Shed: explicit, or taken from the animal being fed.
    let shed: string | null = d.shed ?? (d.entity_type === 'shed' && (d.entity_id === 'HR' || d.entity_id === 'LR') ? d.entity_id : null);
    if (!shed && (d.entity_type === 'cow' || d.entity_type === 'calf') && d.entity_id) {
      const tbl = d.entity_type === 'cow' ? 'cows' : 'calves';
      shed = (await db.prepare(`SELECT shed FROM ${tbl} WHERE id = ? AND company_id = ?`).bind(d.entity_id, user.company_id).first<{ shed: string | null }>())?.shed ?? null;
      if (shed !== 'HR' && shed !== 'LR') return c.json({ success: false, code: 'shed_required', error: 'This animal has no shed assigned. Assign a shed first or choose one here.' }, 400);
    }
    if (shed !== 'HR' && shed !== 'LR') return c.json({ success: false, code: 'shed_required', error: 'Choose the shed (Shed A – HR or Shed B – LR) the feed is taken from' }, 400);

    const have = await poolQty(db, user.company_id, d.feed_item_id, shed);
    if (have < d.quantity) {
      return c.json({ success: false, code: 'insufficient_shed_stock', error: `Insufficient stock in ${shed === 'HR' ? 'Shed A – HR' : 'Shed B – LR'}. Available: ${have}, Required: ${d.quantity}. Transfer stock into this shed first.` }, 400);
    }

    const id = generateId();
    const ts = now();

    await c.env.DB.batch([
      c.env.DB
        .prepare(
          `INSERT INTO feed_distribution
             (id, company_id, feed_item_id, entity_type, entity_id,
              distribution_date, session, quantity, distributed_by, shed, created_at)
           VALUES (?,?,?,?,?,?,?,?,?,?,?)`,
        )
        .bind(
          id, user.company_id, d.feed_item_id, d.entity_type,
          d.entity_id ?? null, d.distribution_date, d.session ?? null,
          d.quantity, null, shed, ts,
        ),
      c.env.DB
        .prepare(`UPDATE feed_items SET current_stock = current_stock - ?, updated_at = ? WHERE id = ? AND company_id = ?`)
        .bind(d.quantity, ts, d.feed_item_id, user.company_id),
      poolStmt(c.env.DB, user.company_id, d.feed_item_id, shed, -d.quantity, ts),
    ]);

    const row = await db
      .prepare(`SELECT * FROM feed_distribution WHERE id = ?`)
      .bind(id)
      .first();
    return c.json({ success: true, data: row }, 201);
  } catch (err) {
    console.error('POST /feed/distribution error:', err);
    return c.json({ success: false, error: 'Failed to record feed distribution' }, 500);
  }
});

// ── Shed stock and transfers ───────────────────────────────────────────────────

feed.get('/shed-stock', async (c) => {
  const user = c.get('user');
  const rows = await c.env.DB.prepare(
    `SELECT fi.id AS feed_item_id, fi.name, fi.unit, fi.current_stock AS total,
            COALESCE(SUM(CASE WHEN s.shed = 'HR' THEN s.quantity END), 0) AS hr,
            COALESCE(SUM(CASE WHEN s.shed = 'LR' THEN s.quantity END), 0) AS lr,
            COALESCE(SUM(CASE WHEN s.shed = 'NONE' THEN s.quantity END), 0) AS unallocated
       FROM feed_items fi LEFT JOIN feed_shed_stock s ON s.feed_item_id = fi.id AND s.company_id = fi.company_id
      WHERE fi.company_id = ? GROUP BY fi.id ORDER BY fi.name`,
  ).bind(user.company_id).all<Record<string, number | string>>();
  const data = rows.results.map(r => ({ ...r, reconciled: Math.abs(Number(r.total) - (Number(r.hr) + Number(r.lr) + Number(r.unallocated))) < 1e-6 }));
  return c.json({ success: true, data });
});

feed.post('/transfer', async (c) => {
  const user = c.get('user'); const db = c.env.DB;
  const p = TransferSchema.safeParse(await c.req.json().catch(() => ({})));
  if (!p.success) return c.json({ success: false, error: p.error.flatten() }, 400);
  const d = p.data;
  if (d.from_shed === d.to_shed) return c.json({ success: false, error: 'Choose two different sheds' }, 400);
  const item = await db.prepare(`SELECT id FROM feed_items WHERE id = ? AND company_id = ?`).bind(d.feed_item_id, user.company_id).first();
  if (!item) return c.json({ success: false, error: 'Feed item not found' }, 404);
  const have = await poolQty(db, user.company_id, d.feed_item_id, d.from_shed);
  if (have < d.quantity) return c.json({ success: false, code: 'insufficient_shed_stock', error: `Only ${have} available to move` }, 422);
  const ts = now(); const who = c.get('admin')?.display_name ?? c.get('admin')?.username ?? 'admin';
  await db.batch([
    poolStmt(db, user.company_id, d.feed_item_id, d.from_shed, -d.quantity, ts),
    poolStmt(db, user.company_id, d.feed_item_id, d.to_shed, d.quantity, ts),
    db.prepare(`INSERT INTO feed_shed_transfers (id, company_id, feed_item_id, from_shed, to_shed, quantity, reason, transfer_date, admin_name, created_at) VALUES (?,?,?,?,?,?,?,?,?,?)`)
      .bind(generateId(), user.company_id, d.feed_item_id, d.from_shed, d.to_shed, d.quantity, d.reason ?? null, d.transfer_date ?? today(), who, ts),
  ]);
  return c.json({ success: true, data: { from_remaining: have - d.quantity } }, 201);
});

feed.get('/transfers', async (c) => {
  const user = c.get('user');
  const rows = await c.env.DB.prepare(`SELECT t.*, fi.name AS feed_item_name, fi.unit FROM feed_shed_transfers t LEFT JOIN feed_items fi ON fi.id = t.feed_item_id WHERE t.company_id = ? ORDER BY t.created_at DESC LIMIT 200`).bind(user.company_id).all();
  return c.json({ success: true, data: rows.results });
});

// ── Summary ────────────────────────────────────────────────────────────────────

feed.get('/summary', async (c) => {
  try {
    const user = c.get('user');
    const dateStr = today();

    const [r1, r2, r3, r4] = await c.env.DB.batch<Record<string, unknown>>([
      c.env.DB
        .prepare(`SELECT COUNT(*) AS count FROM feed_items WHERE company_id = ?`)
        .bind(user.company_id),
      c.env.DB
        .prepare(
          `SELECT COUNT(*) AS count FROM feed_items
           WHERE company_id = ? AND current_stock <= reorder_level`,
        )
        .bind(user.company_id),
      c.env.DB
        .prepare(
          `SELECT COALESCE(SUM(quantity), 0) AS total
           FROM feed_distribution
           WHERE company_id = ? AND distribution_date = ?`,
        )
        .bind(user.company_id, dateStr),
      c.env.DB
        .prepare(
          `SELECT COALESCE(SUM(quantity * unit_cost), 0) AS total
           FROM feed_transactions
           WHERE company_id = ? AND transaction_type = 'purchase'
             AND transaction_date >= date('now', '-30 days')`,
        )
        .bind(user.company_id),
    ]);

    return c.json({
      success: true,
      data: {
        total_items: (r1.results[0]?.count as number) ?? 0,
        low_stock: (r2.results[0]?.count as number) ?? 0,
        today_distributed_kg: (r3.results[0]?.total as number) ?? 0,
        monthly_cost: (r4.results[0]?.total as number) ?? 0,
      },
    });
  } catch (err) {
    return c.json({ success: false, error: 'Failed to fetch feed summary' }, 500);
  }
});

export default feed;
