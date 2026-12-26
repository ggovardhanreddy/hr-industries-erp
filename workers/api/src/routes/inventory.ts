import { Hono } from 'hono';
import { z } from 'zod';
import { type Env, generateId, now, today } from '../lib/db';
import { authMiddleware } from '../middleware/auth';

const inventory = new Hono<Env>();
inventory.use('*', authMiddleware);

const ItemSchema = z.object({
  item_code: z.string().optional(),
  item_name: z.string().min(1),
  category: z.string().min(1),
  industry: z.enum(['dairy', 'poultry', 'paper', 'shared']),
  unit: z.string().min(1),
  min_stock: z.number().nonnegative().default(0),
  reorder_level: z.number().nonnegative().default(0),
  storage_location: z.string().optional(),
  supplier_id: z.string().optional(),
  account_id: z.string().optional(),
  description: z.string().optional(),
  is_active: z.boolean().default(true),
});

const TransactionSchema = z.object({
  transaction_type: z.enum([
    'opening', 'purchase', 'consumption', 'adjustment', 'transfer', 'waste', 'return',
  ]),
  transaction_date: z.string(),
  quantity: z.number(), // positive = in, negative = out
  unit_cost: z.number().nonnegative().optional(),
  total_cost: z.number().optional(),
  entity_type: z.string().optional(),
  entity_id: z.string().optional(),
  reference_type: z.string().optional(),
  reference_id: z.string().optional(),
  notes: z.string().optional(),
});

/** GET /items */
inventory.get('/items', async (c) => {
  try {
    const user = c.get('user');
    const db = c.env.DB;
    const { industry, category, is_active } = c.req.query();

    let query = `SELECT ii.*, ii.min_stock AS min_stock_level,
        COALESCE((SELECT SUM(t.quantity) FROM inventory_transactions t WHERE t.item_id = ii.id), 0) AS current_stock,
        'inventory' AS source
      FROM inventory_items ii WHERE ii.company_id = ? AND ii.category NOT IN ('medicine','medicines','feed')`;
    const binds: unknown[] = [user.company_id];

    if (industry)    { query += ` AND ii.industry = ?`;   binds.push(industry); }
    if (category)    { query += ` AND ii.category = ?`;   binds.push(category); }
    if (is_active !== undefined) {
      query += ` AND ii.is_active = ?`;
      binds.push(is_active === 'true' ? 1 : 0);
    }
    query += ` ORDER BY ii.category, ii.item_name ASC`;

    const rows = await db.prepare(query).bind(...binds).all<Record<string, unknown>>();
    const results: Record<string, unknown>[] = [...rows.results];
    // Medicines and feed live ONLY in their own authoritative ledgers (medicine_items / feed_items).
    // Inventory shows them read-only so web, mobile and these modules can never disagree.
    const wantsDairy = !industry || industry === 'dairy';
    const active = is_active === undefined ? null : (is_active === 'true' ? 1 : 0);
    if (wantsDairy && (!category || category === 'medicine')) {
      const m = await db.prepare(`SELECT id, name AS item_name, 'medicine' AS category, 'dairy' AS industry, unit, current_stock,
          reorder_level, reorder_level AS min_stock_level, is_active, 'medicines' AS source FROM medicine_items
          WHERE company_id = ? AND (? IS NULL OR is_active = ?) ORDER BY name`).bind(user.company_id, active, active).all<Record<string, unknown>>();
      results.push(...m.results);
    }
    if (wantsDairy && (!category || category === 'feed')) {
      const f = await db.prepare(`SELECT id, name AS item_name, 'feed' AS category, 'dairy' AS industry, unit, current_stock,
          reorder_level, reorder_level AS min_stock_level, is_active, 'feed' AS source FROM feed_items
          WHERE company_id = ? AND (? IS NULL OR is_active = ?) ORDER BY name`).bind(user.company_id, active, active).all<Record<string, unknown>>();
      results.push(...f.results);
    }
    rows.results = results as any;
    return c.json({ success: true, data: rows.results, count: rows.results.length });
  } catch (err) {
    return c.json({ success: false, error: 'Failed to fetch inventory items' }, 500);
  }
});

/** POST /items */
inventory.post('/items', async (c) => {
  try {
    const user = c.get('user');
    const db = c.env.DB;
    const body = await c.req.json();
    const parsed = ItemSchema.safeParse(body);
    if (parsed.success && ['medicine', 'medicines', 'feed'].includes(parsed.data.category.toLowerCase())) {
      return c.json({ success: false, code: 'use_authoritative_ledger', error: 'Medicines and feed are managed in the Medicines and Feed modules (single stock ledger). Add the item there.' }, 409);
    }
    if (!parsed.success) return c.json({ success: false, error: parsed.error.flatten() }, 400);

    const d = parsed.data;
    const id = generateId();
    const ts = now();

    await db
      .prepare(
        `INSERT INTO inventory_items (id, company_id, item_code, item_name, category,
           industry, unit, min_stock, reorder_level, storage_location, supplier_id,
           account_id, description, is_active, created_at, updated_at)
         VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
      )
      .bind(
        id, user.company_id, d.item_code ?? null, d.item_name, d.category,
        d.industry, d.unit, d.min_stock, d.reorder_level, d.storage_location ?? null,
        d.supplier_id ?? null, d.account_id ?? null, d.description ?? null,
        d.is_active ? 1 : 0, ts, ts,
      )
      .run();

    const row = await db.prepare(`SELECT * FROM inventory_items WHERE id = ?`).bind(id).first();
    return c.json({ success: true, data: row }, 201);
  } catch (err) {
    return c.json({ success: false, error: 'Failed to create inventory item' }, 500);
  }
});

/** POST /items/:id/transaction — stock in/out */
inventory.post('/items/:id/transaction', async (c) => {
  try {
    const user = c.get('user');
    const db = c.env.DB;
    const itemId = c.req.param('id');
    const body = await c.req.json();
    const parsed = TransactionSchema.safeParse(body);
    if (!parsed.success) return c.json({ success: false, error: parsed.error.flatten() }, 400);

    // Verify item exists in company
    const item = await db
      .prepare(`SELECT id FROM inventory_items WHERE id = ? AND company_id = ?`)
      .bind(itemId, user.company_id)
      .first();
    if (!item) return c.json({ success: false, error: 'Inventory item not found' }, 404);

    const d = parsed.data;
    const id = generateId();
    const ts = now();
    const totalCost = d.total_cost ?? (d.unit_cost ? Math.abs(d.quantity) * d.unit_cost : null);

    await db
      .prepare(
        `INSERT INTO inventory_transactions (id, company_id, item_id, transaction_type,
           transaction_date, quantity, unit_cost, total_cost, entity_type, entity_id,
           reference_type, reference_id, notes, created_by, created_at)
         VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
      )
      .bind(
        id, user.company_id, itemId, d.transaction_type, d.transaction_date,
        d.quantity, d.unit_cost ?? null, totalCost,
        d.entity_type ?? null, d.entity_id ?? null,
        d.reference_type ?? null, d.reference_id ?? null,
        d.notes ?? null, user.id, ts,
      )
      .run();

    const row = await db
      .prepare(`SELECT * FROM inventory_transactions WHERE id = ?`)
      .bind(id)
      .first();
    return c.json({ success: true, data: row }, 201);
  } catch (err) {
    return c.json({ success: false, error: 'Failed to record transaction' }, 500);
  }
});

/** GET /stock — current stock levels */
inventory.get('/stock', async (c) => {
  try {
    const user = c.get('user');
    const db = c.env.DB;
    const { industry } = c.req.query();

    let query = `
      SELECT
        ii.id AS item_id,
        ii.item_code,
        ii.item_name,
        ii.category,
        ii.industry,
        ii.unit,
        ii.min_stock,
        ii.reorder_level,
        ii.storage_location,
        COALESCE(SUM(it.quantity), 0) AS current_stock,
        COALESCE(SUM(it.total_cost), 0) AS total_value
      FROM inventory_items ii
      LEFT JOIN inventory_transactions it ON it.item_id = ii.id AND it.company_id = ii.company_id
      WHERE ii.company_id = ? AND ii.is_active = 1`;
    const binds: unknown[] = [user.company_id];

    if (industry) { query += ` AND ii.industry = ?`; binds.push(industry); }

    query += ` GROUP BY ii.id, ii.item_code, ii.item_name, ii.category, ii.industry, ii.unit, ii.min_stock, ii.reorder_level, ii.storage_location
               ORDER BY ii.category, ii.item_name ASC`;

    const rows = await db.prepare(query).bind(...binds).all<Record<string, unknown>>();
    return c.json({ success: true, data: rows.results });
  } catch (err) {
    return c.json({ success: false, error: 'Failed to fetch stock levels' }, 500);
  }
});

/** GET /low-stock — items below reorder level */
inventory.get('/low-stock', async (c) => {
  try {
    const user = c.get('user');
    const db = c.env.DB;

    const rows = await db
      .prepare(
        `SELECT
           ii.id AS item_id,
           ii.item_code,
           ii.item_name,
           ii.category,
           ii.industry,
           ii.unit,
           ii.min_stock,
           ii.reorder_level,
           COALESCE(SUM(it.quantity), 0) AS current_stock
         FROM inventory_items ii
         LEFT JOIN inventory_transactions it ON it.item_id = ii.id AND it.company_id = ii.company_id
         WHERE ii.company_id = ? AND ii.is_active = 1
         GROUP BY ii.id, ii.item_code, ii.item_name, ii.category, ii.industry, ii.unit, ii.min_stock, ii.reorder_level
         HAVING current_stock <= ii.reorder_level
         ORDER BY (current_stock - ii.reorder_level) ASC`,
      )
      .bind(user.company_id)
      .all<Record<string, unknown>>();

    return c.json({ success: true, data: rows.results, count: rows.results.length });
  } catch (err) {
    return c.json({ success: false, error: 'Failed to fetch low-stock items' }, 500);
  }
});

export default inventory;
