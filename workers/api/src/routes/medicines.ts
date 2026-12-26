import { Hono } from 'hono';
import { z } from 'zod';
import { type Env, generateId, now, today } from '../lib/db';
import { authMiddleware } from '../middleware/auth';
import { can } from '../lib/permissions';

const medicines = new Hono<Env>();
medicines.use('*', authMiddleware);

// ── Zod Schemas ────────────────────────────────────────────────────────────────

const CATEGORIES = ['antibiotic', 'antiparasitic', 'vaccine', 'vitamin', 'hormone', 'analgesic', 'supplement', 'disinfectant', 'dewormer', 'general', 'other'] as const;
const UNITS = ['ml', 'mg', 'g', 'kg', 'tablet', 'capsule', 'sachet', 'vial', 'tube', 'litre', 'dose', 'strip'] as const;

// Stock is NOT editable here: it only changes through batches (receipts) and administrations.
// `opening_stock` (create only) is recorded as an opening batch so the balance stays transaction based.
const MedicineItemSchema = z.object({
  name: z.string().min(1),
  generic_name: z.string().optional(),
  brand_name: z.string().optional(),
  category: z.enum(CATEGORIES).optional(),
  medicine_type: z.string().optional(),
  description: z.string().optional(),
  unit: z.enum(UNITS),
  manufacturer: z.string().optional(),
  supplier_id: z.string().optional(),
  dosage_form: z.string().optional(),
  strength: z.string().optional(),
  administration_method: z.string().optional(),
  requires_prescription: z.boolean().optional(),
  withdrawal_milk_days: z.number().int().nonnegative().nullable().optional(),
  withdrawal_meat_days: z.number().int().nonnegative().nullable().optional(),
  reorder_level: z.number().nonnegative().optional(),
  target_stock: z.number().nonnegative().nullable().optional(),
  storage_info: z.string().optional(),
  storage_location: z.string().optional(),
  notes: z.string().optional(),
  is_active: z.boolean().optional(),
  photo_url: z.string().nullable().optional(),
});
const MedicineCreateSchema = MedicineItemSchema.extend({ opening_stock: z.number().nonnegative().optional() });

const MedicineBatchSchema = z.object({
  medicine_id: z.string().min(1),
  batch_number: z.string().min(1),
  supplier_id: z.string().optional(),
  purchase_date: z.string(),
  expiry_date: z.string(),
  quantity: z.number().positive(),
  unit_cost: z.number().nonnegative().optional().default(0),
  bill_id: z.string().optional(),
});

const PrescriptionItemSchema = z.object({
  medicine_id: z.string().min(1),
  dose_amount: z.number().positive(),
  dose_unit: z.string(),
  frequency: z.string().optional(),
  duration_days: z.number().int().positive().optional(),
  route: z.string().optional(),
  total_doses: z.number().int().positive().optional(),
  start_date: z.string().optional(),
  end_date: z.string().optional(),
});

const PrescriptionSchema = z.object({
  health_record_id: z.string().optional(),
  entity_type: z.enum(['cow', 'calf']),
  entity_id: z.string().min(1),
  vet_name: z.string().optional(),
  vet_contact: z.string().optional(),
  prescription_date: z.string(),
  diagnosis: z.string().optional(),
  status: z.enum(['active', 'completed', 'cancelled']).optional().default('active'),
  items: z.array(PrescriptionItemSchema).min(1),
});

const AdministrationSchema = z.object({
  prescription_item_id: z.string().min(1),
  medicine_id: z.string().min(1),
  medicine_batch_id: z.string().optional(),
  entity_type: z.enum(['cow', 'calf']),
  entity_id: z.string().min(1),
  admin_date: z.string().optional(),
  admin_time: z.string().optional(),
  quantity_used: z.number().positive(),
});

// ── Medicine Items ─────────────────────────────────────────────────────────────

medicines.get('/items', async (c) => {
  try {
    const user = c.get('user');
    const db = c.env.DB;
    const { category, low_stock, include_inactive } = c.req.query();

    let query = `SELECT * FROM medicine_items WHERE company_id = ?`;
    const binds: unknown[] = [user.company_id];
    // Archived medicines are hidden unless explicitly requested.
    if (include_inactive !== 'true') query += ` AND is_active = 1`;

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
    console.error('GET /medicines/items error:', err);
    return c.json({ success: false, error: 'Failed to fetch medicine items' }, 500);
  }
});

medicines.post('/items', async (c) => {
  try {
    const user = c.get('user');
    if (!can(user.role, 'create', 'medicine')) return c.json({ success: false, error: 'You do not have permission to add medicines' }, 403);
    const db = c.env.DB;
    let body: unknown;
    try { body = await c.req.json(); } catch { return c.json({ success: false, error: 'Invalid JSON body' }, 400); }
    const parsed = MedicineCreateSchema.safeParse(body);
    if (!parsed.success) return c.json({ success: false, error: parsed.error.flatten() }, 422);

    const { opening_stock, ...d } = parsed.data;
    const dup = await db.prepare(`SELECT id FROM medicine_items WHERE company_id = ? AND lower(name) = lower(?) AND COALESCE(strength,'') = COALESCE(?, '') AND is_active = 1`).bind(user.company_id, d.name, d.strength ?? null).first();
    if (dup) return c.json({ success: false, error: 'A medicine with this name and strength already exists' }, 409);

    const id = generateId();
    const ts = now();
    const cols: Record<string, unknown> = { id, company_id: user.company_id, current_stock: 0, created_at: ts, updated_at: ts };
    for (const [k, v] of Object.entries(d)) {
      if (v === undefined) continue;
      cols[k] = typeof v === 'boolean' ? (v ? 1 : 0) : v;
    }
    const names = Object.keys(cols);
    const stmts = [db.prepare(`INSERT INTO medicine_items (${names.join(', ')}) VALUES (${names.map(() => '?').join(',')})`).bind(...names.map((n) => cols[n]))];
    if (opening_stock && opening_stock > 0) {
      stmts.push(db.prepare(`INSERT INTO medicine_batches (id, company_id, medicine_id, batch_number, purchase_date, expiry_date, quantity, unit_cost, remaining_qty, created_at) VALUES (?,?,?,?,?,?,?,?,?,?)`).bind(generateId(), user.company_id, id, 'OPENING', today(), null, opening_stock, 0, opening_stock, ts));
      stmts.push(db.prepare(`UPDATE medicine_items SET current_stock = current_stock + ? WHERE id = ? AND company_id = ?`).bind(opening_stock, id, user.company_id));
    }
    await db.batch(stmts);
    const row = await db.prepare(`SELECT * FROM medicine_items WHERE id = ?`).bind(id).first();
    return c.json({ success: true, data: row }, 201);
  } catch (err) {
    console.error('POST /medicines/items error:', err);
    return c.json({ success: false, error: 'Failed to create medicine item' }, 500);
  }
});

medicines.get('/items/:id', async (c) => {
  try {
    const user = c.get('user');
    const db = c.env.DB;
    const row = await db
      .prepare(`SELECT * FROM medicine_items WHERE id = ? AND company_id = ?`)
      .bind(c.req.param('id'), user.company_id)
      .first();
    if (!row) return c.json({ success: false, error: 'Medicine item not found' }, 404);
    return c.json({ success: true, data: row });
  } catch (err) {
    return c.json({ success: false, error: 'Failed to fetch medicine item' }, 500);
  }
});

medicines.patch('/items/:id', async (c) => {
  try {
    const user = c.get('user');
    if (!can(user.role, 'edit', 'medicine')) return c.json({ success: false, error: 'You do not have permission to edit medicines' }, 403);
    const db = c.env.DB;
    const id = c.req.param('id');
    let body: unknown;
    try { body = await c.req.json(); } catch { return c.json({ success: false, error: 'Invalid JSON body' }, 400); }
    const parsed = MedicineItemSchema.partial().safeParse(body);
    if (!parsed.success) return c.json({ success: false, error: parsed.error.flatten() }, 422);
    const exists = await db.prepare(`SELECT id FROM medicine_items WHERE id = ? AND company_id = ?`).bind(id, user.company_id).first();
    if (!exists) return c.json({ success: false, error: 'Medicine not found' }, 404);

    const fields: string[] = [];
    const vals: unknown[] = [];
    for (const [k, v] of Object.entries(parsed.data)) {
      if (v === undefined) continue;
      fields.push(`${k} = ?`);
      vals.push(typeof v === 'boolean' ? (v ? 1 : 0) : v);
    }
    if (fields.length === 0) return c.json({ success: false, error: 'No fields to update' }, 400);
    const ts = now();
    fields.push('updated_at = ?');
    vals.push(ts, id, user.company_id);
    await db.batch([
      db.prepare(`UPDATE medicine_items SET ${fields.join(', ')} WHERE id = ? AND company_id = ?`).bind(...vals),
      db.prepare(`INSERT INTO audit_logs (id, company_id, user_id, table_name, record_id, action, new_data, created_at) VALUES (?,?,?,?,?,?,?,?)`).bind(generateId(), user.company_id, user.id, 'medicine_items', id, 'UPDATE', JSON.stringify(parsed.data), ts),
    ]);
    const row = await db.prepare(`SELECT * FROM medicine_items WHERE id = ? AND company_id = ?`).bind(id, user.company_id).first();
    return c.json({ success: true, data: row });
  } catch (err) {
    console.error('PATCH /medicines/items error:', err);
    return c.json({ success: false, error: 'Failed to update medicine item' }, 500);
  }
});

/** DELETE /items/:id — archive (is_active = 0). Stock history is kept. */
medicines.delete('/items/:id', async (c) => {
  try {
    const user = c.get('user');
    if (!can(user.role, 'archive', 'medicine')) return c.json({ success: false, error: 'You do not have permission to archive medicines' }, 403);
    const ts = now();
    const res = await c.env.DB.prepare(`UPDATE medicine_items SET is_active = 0, updated_at = ? WHERE id = ? AND company_id = ?`).bind(ts, c.req.param('id'), user.company_id).run();
    if (!res.meta.changes) return c.json({ success: false, error: 'Medicine not found' }, 404);
    return c.json({ success: true, message: 'Medicine archived' });
  } catch (err) {
    return c.json({ success: false, error: 'Failed to archive medicine' }, 500);
  }
});

medicines.get('/batches/expiring', async (c) => {
  try {
    const user = c.get('user');
    const db = c.env.DB;
    const rows = await db
      .prepare(
        `SELECT mb.*, mi.name AS medicine_name, mi.unit
         FROM medicine_batches mb
         LEFT JOIN medicine_items mi ON mi.id = mb.medicine_id
         WHERE mb.company_id = ?
           AND mb.remaining_qty > 0
           AND mb.expiry_date <= date('now', '+30 days')
         ORDER BY mb.expiry_date ASC`,
      )
      .bind(user.company_id)
      .all<Record<string, unknown>>();
    return c.json({ success: true, data: rows.results, count: rows.results.length });
  } catch (err) {
    return c.json({ success: false, error: 'Failed to fetch expiring batches' }, 500);
  }
});

medicines.get('/batches', async (c) => {
  try {
    const user = c.get('user');
    const db = c.env.DB;
    const { medicine_id, expiring_soon } = c.req.query();

    let query = `
      SELECT mb.*, mi.name AS medicine_name, mi.unit
      FROM medicine_batches mb
      LEFT JOIN medicine_items mi ON mi.id = mb.medicine_id
      WHERE mb.company_id = ?
    `;
    const binds: unknown[] = [user.company_id];

    if (medicine_id) {
      query += ` AND mb.medicine_id = ?`;
      binds.push(medicine_id);
    }
    if (expiring_soon === 'true') {
      query += ` AND mb.remaining_qty > 0 AND mb.expiry_date <= date('now', '+30 days')`;
    }
    query += ` ORDER BY mb.expiry_date ASC`;

    const rows = await db.prepare(query).bind(...binds).all<Record<string, unknown>>();
    return c.json({ success: true, data: rows.results, count: rows.results.length });
  } catch (err) {
    return c.json({ success: false, error: 'Failed to fetch batches' }, 500);
  }
});

medicines.post('/batches', async (c) => {
  try {
    const user = c.get('user');
    const db = c.env.DB;
    const body = await c.req.json();
    const parsed = MedicineBatchSchema.safeParse(body);
    if (!parsed.success) return c.json({ success: false, error: parsed.error.flatten() }, 400);

    // Verify medicine exists
    const med = await db
      .prepare(`SELECT id FROM medicine_items WHERE id = ? AND company_id = ?`)
      .bind(parsed.data.medicine_id, user.company_id)
      .first();
    if (!med) return c.json({ success: false, error: 'Medicine item not found' }, 404);

    const d = parsed.data;
    const id = generateId();
    const ts = now();

    // Atomically insert batch + increment medicine stock
    await c.env.DB.batch([
      c.env.DB
        .prepare(
          `INSERT INTO medicine_batches
             (id, company_id, medicine_id, batch_number, supplier_id, purchase_date,
              expiry_date, quantity, unit_cost, remaining_qty, bill_id, created_at)
           VALUES (?,?,?,?,?,?,?,?,?,?,?,?)`,
        )
        .bind(
          id, user.company_id, d.medicine_id, d.batch_number, d.supplier_id ?? null,
          d.purchase_date, d.expiry_date, d.quantity, d.unit_cost ?? 0,
          d.quantity, d.bill_id ?? null, ts,
        ),
      c.env.DB
        .prepare(
          `UPDATE medicine_items
           SET current_stock = current_stock + ?, updated_at = ?
           WHERE id = ? AND company_id = ?`,
        )
        .bind(d.quantity, ts, d.medicine_id, user.company_id),
    ]);

    const row = await db.prepare(`SELECT * FROM medicine_batches WHERE id = ?`).bind(id).first();
    return c.json({ success: true, data: row }, 201);
  } catch (err) {
    console.error('POST /medicines/batches error:', err);
    return c.json({ success: false, error: 'Failed to add medicine batch' }, 500);
  }
});

// ── Prescriptions ──────────────────────────────────────────────────────────────

medicines.get('/prescriptions', async (c) => {
  try {
    const user = c.get('user');
    const db = c.env.DB;
    const { entity_type, entity_id, status } = c.req.query();

    let query = `SELECT * FROM prescriptions WHERE company_id = ?`;
    const binds: unknown[] = [user.company_id];

    if (entity_type) {
      query += ` AND entity_type = ?`;
      binds.push(entity_type);
    }
    if (entity_id) {
      query += ` AND entity_id = ?`;
      binds.push(entity_id);
    }
    if (status) {
      query += ` AND status = ?`;
      binds.push(status);
    }
    query += ` ORDER BY prescription_date DESC`;

    const rows = await db.prepare(query).bind(...binds).all<Record<string, unknown>>();
    return c.json({ success: true, data: rows.results, count: rows.results.length });
  } catch (err) {
    return c.json({ success: false, error: 'Failed to fetch prescriptions' }, 500);
  }
});

medicines.post('/prescriptions', async (c) => {
  try {
    const user = c.get('user');
    const db = c.env.DB;
    const body = await c.req.json();
    const parsed = PrescriptionSchema.safeParse(body);
    if (!parsed.success) return c.json({ success: false, error: parsed.error.flatten() }, 400);

    const d = parsed.data;
    const prescId = generateId();
    const ts = now();

    // Build batch statements: 1 prescription + N items
    const stmts: D1PreparedStatement[] = [
      c.env.DB
        .prepare(
          `INSERT INTO prescriptions
             (id, company_id, health_record_id, entity_type, entity_id, vet_name,
              vet_contact, prescription_date, diagnosis, status, created_at, updated_at)
           VALUES (?,?,?,?,?,?,?,?,?,?,?,?)`,
        )
        .bind(
          prescId, user.company_id, d.health_record_id ?? null,
          d.entity_type, d.entity_id, d.vet_name ?? null, d.vet_contact ?? null,
          d.prescription_date, d.diagnosis ?? null, d.status ?? 'active', ts, ts,
        ),
    ];

    for (const item of d.items) {
      const itemId = generateId();
      stmts.push(
        c.env.DB
          .prepare(
            `INSERT INTO prescription_items
               (id, company_id, prescription_id, medicine_id, dose_amount, dose_unit,
                frequency, duration_days, route, total_doses, doses_given,
                start_date, end_date, created_at)
             VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
          )
          .bind(
            itemId, user.company_id, prescId, item.medicine_id,
            item.dose_amount, item.dose_unit, item.frequency ?? null,
            item.duration_days ?? null, item.route ?? null,
            item.total_doses ?? null, 0,
            item.start_date ?? null, item.end_date ?? null, ts,
          ),
      );
    }

    await c.env.DB.batch(stmts);

    const presc = await db
      .prepare(`SELECT * FROM prescriptions WHERE id = ?`)
      .bind(prescId)
      .first<Record<string, unknown>>();
    const items = await db
      .prepare(
        `SELECT pi.*, mi.name AS medicine_name
         FROM prescription_items pi
         LEFT JOIN medicine_items mi ON mi.id = pi.medicine_id
         WHERE pi.prescription_id = ? AND pi.company_id = ?`,
      )
      .bind(prescId, user.company_id)
      .all<Record<string, unknown>>();

    return c.json({ success: true, data: { ...presc, items: items.results } }, 201);
  } catch (err) {
    console.error('POST /medicines/prescriptions error:', err);
    return c.json({ success: false, error: 'Failed to create prescription' }, 500);
  }
});

medicines.get('/prescriptions/:id', async (c) => {
  try {
    const user = c.get('user');
    const db = c.env.DB;
    const id = c.req.param('id');

    const presc = await db
      .prepare(`SELECT * FROM prescriptions WHERE id = ? AND company_id = ?`)
      .bind(id, user.company_id)
      .first<Record<string, unknown>>();
    if (!presc) return c.json({ success: false, error: 'Prescription not found' }, 404);

    const items = await db
      .prepare(
        `SELECT pi.*, mi.name AS medicine_name, mi.unit
         FROM prescription_items pi
         LEFT JOIN medicine_items mi ON mi.id = pi.medicine_id
         WHERE pi.prescription_id = ? AND pi.company_id = ?
         ORDER BY pi.created_at ASC`,
      )
      .bind(id, user.company_id)
      .all<Record<string, unknown>>();

    return c.json({ success: true, data: { ...presc, items: items.results } });
  } catch (err) {
    return c.json({ success: false, error: 'Failed to fetch prescription' }, 500);
  }
});

medicines.patch('/prescriptions/:id', async (c) => {
  try {
    const user = c.get('user');
    const db = c.env.DB;
    const id = c.req.param('id');
    const body = await c.req.json();
    const parsed = z
      .object({
        status: z.enum(['active', 'completed', 'cancelled']).optional(),
        diagnosis: z.string().optional(),
        vet_name: z.string().optional(),
        vet_contact: z.string().optional(),
      })
      .safeParse(body);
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
      .prepare(`UPDATE prescriptions SET ${fields.join(', ')} WHERE id = ? AND company_id = ?`)
      .bind(...vals)
      .run();

    const row = await db.prepare(`SELECT * FROM prescriptions WHERE id = ?`).bind(id).first();
    return c.json({ success: true, data: row });
  } catch (err) {
    return c.json({ success: false, error: 'Failed to update prescription' }, 500);
  }
});

// ── Medicine Administrations (IMMUTABLE ledger — no UPDATE/DELETE) ─────────────

medicines.get('/administrations', async (c) => {
  try {
    const user = c.get('user');
    const db = c.env.DB;
    const { entity_type, entity_id, date_from, date_to } = c.req.query();

    let query = `
      SELECT ma.*, mi.name AS medicine_name, mi.unit
      FROM medicine_administrations ma
      LEFT JOIN medicine_items mi ON mi.id = ma.medicine_id
      WHERE ma.company_id = ?
    `;
    const binds: unknown[] = [user.company_id];

    if (entity_type) {
      query += ` AND ma.entity_type = ?`;
      binds.push(entity_type);
    }
    if (entity_id) {
      query += ` AND ma.entity_id = ?`;
      binds.push(entity_id);
    }
    if (date_from) {
      query += ` AND ma.admin_date >= ?`;
      binds.push(date_from);
    }
    if (date_to) {
      query += ` AND ma.admin_date <= ?`;
      binds.push(date_to);
    }
    query += ` ORDER BY ma.admin_date DESC, ma.admin_time DESC`;

    const rows = await db.prepare(query).bind(...binds).all<Record<string, unknown>>();
    return c.json({ success: true, data: rows.results, count: rows.results.length });
  } catch (err) {
    return c.json({ success: false, error: 'Failed to fetch administrations' }, 500);
  }
});

medicines.post('/administrations', async (c) => {
  try {
    const user = c.get('user');
    const db = c.env.DB;
    const body = await c.req.json();
    const parsed = AdministrationSchema.safeParse(body);
    if (!parsed.success) return c.json({ success: false, error: parsed.error.flatten() }, 400);

    const d = parsed.data;

    // 1. Validate prescription_item belongs to this entity
    const prescItem = await db
      .prepare(
        `SELECT pi.*, p.entity_type AS presc_entity_type, p.entity_id AS presc_entity_id
         FROM prescription_items pi
         JOIN prescriptions p ON p.id = pi.prescription_id
         WHERE pi.id = ? AND pi.company_id = ?`,
      )
      .bind(d.prescription_item_id, user.company_id)
      .first<Record<string, unknown>>();

    if (!prescItem) {
      return c.json({ success: false, error: 'Prescription item not found' }, 404);
    }
    if (
      prescItem.presc_entity_type !== d.entity_type ||
      prescItem.presc_entity_id !== d.entity_id
    ) {
      return c.json(
        { success: false, error: 'Prescription item does not belong to this entity' },
        400,
      );
    }

    // 2. Validate medicine stock
    const medItem = await db
      .prepare(`SELECT id, current_stock FROM medicine_items WHERE id = ? AND company_id = ?`)
      .bind(d.medicine_id, user.company_id)
      .first<{ id: string; current_stock: number }>();

    if (!medItem) return c.json({ success: false, error: 'Medicine not found' }, 404);
    if (medItem.current_stock < d.quantity_used) {
      return c.json(
        {
          success: false,
          error: `Insufficient stock. Available: ${medItem.current_stock}, Required: ${d.quantity_used}`,
        },
        400,
      );
    }

    // 3. Validate batch stock if provided
    if (d.medicine_batch_id) {
      const batch = await db
        .prepare(
          `SELECT id, remaining_qty FROM medicine_batches WHERE id = ? AND company_id = ?`,
        )
        .bind(d.medicine_batch_id, user.company_id)
        .first<{ id: string; remaining_qty: number }>();

      if (!batch) return c.json({ success: false, error: 'Medicine batch not found' }, 404);
      if (batch.remaining_qty < d.quantity_used) {
        return c.json(
          {
            success: false,
            error: `Insufficient batch stock. Available: ${batch.remaining_qty}, Required: ${d.quantity_used}`,
          },
          400,
        );
      }
    }

    const id = generateId();
    const ts = now();
    const dateStr = d.admin_date ?? today();

    // 4. Atomically: decrement stock + increment doses_given + insert administration
    const stmts: D1PreparedStatement[] = [
      c.env.DB
        .prepare(
          `UPDATE medicine_items
           SET current_stock = current_stock - ?, updated_at = ?
           WHERE id = ? AND company_id = ?`,
        )
        .bind(d.quantity_used, ts, d.medicine_id, user.company_id),
      c.env.DB
        .prepare(
          `UPDATE prescription_items
           SET doses_given = doses_given + 1
           WHERE id = ? AND company_id = ?`,
        )
        .bind(d.prescription_item_id, user.company_id),
      c.env.DB
        .prepare(
          `INSERT INTO medicine_administrations
             (id, company_id, prescription_item_id, medicine_id, medicine_batch_id,
              entity_type, entity_id, administered_by, admin_date, admin_time,
              quantity_used, created_at)
           VALUES (?,?,?,?,?,?,?,?,?,?,?,?)`,
        )
        .bind(
          id, user.company_id, d.prescription_item_id, d.medicine_id,
          d.medicine_batch_id ?? null, d.entity_type, d.entity_id,
          user.id, dateStr, d.admin_time ?? null, d.quantity_used, ts,
        ),
    ];

    // Optionally decrement batch remaining_qty
    if (d.medicine_batch_id) {
      stmts.unshift(
        c.env.DB
          .prepare(
            `UPDATE medicine_batches
             SET remaining_qty = remaining_qty - ?
             WHERE id = ? AND company_id = ?`,
          )
          .bind(d.quantity_used, d.medicine_batch_id, user.company_id),
      );
    }

    await c.env.DB.batch(stmts);

    const row = await db
      .prepare(`SELECT * FROM medicine_administrations WHERE id = ?`)
      .bind(id)
      .first();
    return c.json({ success: true, data: row }, 201);
  } catch (err) {
    console.error('POST /medicines/administrations error:', err);
    return c.json({ success: false, error: 'Failed to record administration' }, 500);
  }
});

// ── Summary ────────────────────────────────────────────────────────────────────

medicines.get('/summary', async (c) => {
  try {
    const user = c.get('user');
    const dateStr = today();

    const [r1, r2, r3, r4] = await c.env.DB.batch<Record<string, unknown>>([
      c.env.DB
        .prepare(`SELECT COUNT(*) AS count FROM medicine_items WHERE company_id = ? AND is_active = 1`)
        .bind(user.company_id),
      c.env.DB
        .prepare(
          `SELECT COUNT(*) AS count FROM medicine_items
           WHERE company_id = ? AND is_active = 1 AND current_stock <= reorder_level`,
        )
        .bind(user.company_id),
      c.env.DB
        .prepare(
          `SELECT COUNT(*) AS count FROM medicine_batches
           WHERE company_id = ? AND remaining_qty > 0
             AND expiry_date <= date('now', '+30 days')`,
        )
        .bind(user.company_id),
      c.env.DB
        .prepare(
          `SELECT COUNT(*) AS count FROM medicine_administrations
           WHERE company_id = ? AND admin_date = ?`,
        )
        .bind(user.company_id, dateStr),
    ]);

    return c.json({
      success: true,
      data: {
        total_items: (r1.results[0]?.count as number) ?? 0,
        low_stock_count: (r2.results[0]?.count as number) ?? 0,
        expiring_count: (r3.results[0]?.count as number) ?? 0,
        today_schedules: (r4.results[0]?.count as number) ?? 0,
      },
    });
  } catch (err) {
    return c.json({ success: false, error: 'Failed to fetch medicines summary' }, 500);
  }
});

export default medicines;
