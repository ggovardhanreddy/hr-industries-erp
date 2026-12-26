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
  precautions: z.string().optional(),
  instructions: z.string().optional(),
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
  idempotency_key: z.string().max(80).optional(),
});

// ── Medicine Items ─────────────────────────────────────────────────────────────

medicines.get('/items', async (c) => {
  try {
    const user = c.get('user');
    const db = c.env.DB;
    const { category, low_stock, include_inactive } = c.req.query();

    // Each row carries the figures the inventory table and filters need, computed from the batches and the administration history.
    let query = `SELECT m.*,
        COALESCE((SELECT SUM(b.quantity) FROM medicine_batches b WHERE b.medicine_id = m.id), 0) AS total_received,
        COALESCE((SELECT SUM(a.quantity_used) FROM medicine_administrations a WHERE a.medicine_id = m.id), 0) AS total_administered,
        COALESCE((SELECT SUM(b.remaining_qty) FROM medicine_batches b WHERE b.medicine_id = m.id AND b.expiry_date IS NOT NULL AND b.expiry_date < date('now')), 0) AS expired_qty,
        (SELECT MIN(b.expiry_date) FROM medicine_batches b WHERE b.medicine_id = m.id AND b.remaining_qty > 0 AND b.expiry_date >= date('now')) AS nearest_expiry,
        (SELECT COUNT(*) FROM medicine_batches b WHERE b.medicine_id = m.id AND b.remaining_qty > 0 AND b.expiry_date >= date('now') AND b.expiry_date <= date('now', '+30 days')) AS expiring_batches
      FROM medicine_items m WHERE m.company_id = ?`;
    const binds: unknown[] = [user.company_id];
    // Archived medicines are hidden unless explicitly requested.
    if (include_inactive !== 'true') query += ` AND m.is_active = 1`;

    if (category) {
      query += ` AND m.category = ?`;
      binds.push(category);
    }
    if (low_stock === 'true') {
      query += ` AND m.current_stock <= m.reorder_level`;
    }
    query += ` ORDER BY m.name ASC`;

    const rows = await db.prepare(query).bind(...binds).all<Record<string, unknown>>();
    const data = rows.results.map((r) => ({ ...r, available_stock: Math.max(0, Number(r.current_stock) - Number(r.expired_qty)) }));
    return c.json({ success: true, data, count: data.length });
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

/**
 * GET /items/:id/summary — the stock picture for one medicine.
 *   physical stock  = the stock counter (opening batch + received - administered - wastage - expired write-offs +/- adjustments)
 *   available       = physical stock minus quantity still sitting in expired batches (nothing is reserved by prescriptions)
 *   unreconciled    = physical stock minus what the batches say is left. Non-zero means older records were never batched.
 */
medicines.get('/items/:id/summary', async (c) => {
  const user = c.get('user'); const db = c.env.DB; const id = c.req.param('id');
  const med = await db.prepare(`SELECT id, name, unit, current_stock, reorder_level, target_stock FROM medicine_items WHERE id = ? AND company_id = ?`).bind(id, user.company_id).first<any>();
  if (!med) return c.json({ success: false, error: 'Medicine item not found' }, 404);
  const sum = async (sql: string, ...b: unknown[]) => Number((await db.prepare(sql).bind(...b).first<{ v: number | null }>())?.v ?? 0);
  const opening = await sum(`SELECT SUM(quantity) v FROM medicine_batches WHERE medicine_id = ? AND batch_number = 'OPENING'`, id);
  const received = await sum(`SELECT SUM(quantity) v FROM medicine_batches WHERE medicine_id = ? AND COALESCE(batch_number,'') <> 'OPENING'`, id);
  const administered = await sum(`SELECT SUM(quantity_used) v FROM medicine_administrations WHERE medicine_id = ?`, id);
  const wastage = -await sum(`SELECT SUM(quantity) v FROM medicine_adjustments WHERE medicine_id = ? AND kind = 'wastage'`, id);
  const expiredWritten = -await sum(`SELECT SUM(quantity) v FROM medicine_adjustments WHERE medicine_id = ? AND kind = 'expired'`, id);
  const adjustments = await sum(`SELECT SUM(quantity) v FROM medicine_adjustments WHERE medicine_id = ? AND kind = 'adjustment'`, id);
  const expiredHeld = await sum(`SELECT SUM(remaining_qty) v FROM medicine_batches WHERE medicine_id = ? AND expiry_date IS NOT NULL AND expiry_date < date('now')`, id);
  const batchesLeft = await sum(`SELECT SUM(remaining_qty) v FROM medicine_batches WHERE medicine_id = ?`, id);
  const physical = Number(med.current_stock);
  const available = Math.max(0, physical - expiredHeld);
  const target = med.target_stock == null ? null : Number(med.target_stock);
  const status = physical <= 0 ? 'out_of_stock' : expiredHeld >= physical ? 'expired' : available <= Number(med.reorder_level) ? 'low' : 'healthy';
  return c.json({ success: true, data: {
    unit: med.unit, opening_stock: opening, total_received: received, total_administered: administered, wastage, expired_written_off: expiredWritten, adjustments,
    expired_in_stock: expiredHeld, quarantined: 0, reserved: 0, physical_stock: physical, available_stock: available,
    reorder_level: Number(med.reorder_level), target_stock: target, purchase_requirement: target == null ? null : Math.max(0, target - available),
    unreconciled: Math.round((physical - batchesLeft) * 1000) / 1000, status,
  } });
});

/** GET /items/:id/ledger — every movement, newest first: received (batches), administered, wastage/expired/adjustments. */
medicines.get('/items/:id/ledger', async (c) => {
  const user = c.get('user'); const db = c.env.DB; const id = c.req.param('id');
  const med = await db.prepare(`SELECT id FROM medicine_items WHERE id = ? AND company_id = ?`).bind(id, user.company_id).first();
  if (!med) return c.json({ success: false, error: 'Medicine item not found' }, 404);
  const rows = await db.prepare(
    `SELECT b.purchase_date AS date, CASE WHEN b.batch_number = 'OPENING' THEN 'opening' ELSE 'received' END AS type, b.quantity AS quantity, b.batch_number AS batch, b.expiry_date AS expiry, NULL AS reason, b.created_at AS at
       FROM medicine_batches b WHERE b.medicine_id = ? AND b.company_id = ?
     UNION ALL
     SELECT a.admin_date, 'administered', -a.quantity_used, (SELECT batch_number FROM medicine_batches WHERE id = a.medicine_batch_id), NULL, a.entity_type || ' ' || a.entity_id, a.created_at
       FROM medicine_administrations a WHERE a.medicine_id = ? AND a.company_id = ?
     UNION ALL
     SELECT j.adjusted_on, j.kind, j.quantity, (SELECT batch_number FROM medicine_batches WHERE id = j.batch_id), NULL, j.reason, j.created_at
       FROM medicine_adjustments j WHERE j.medicine_id = ? AND j.company_id = ?
     ORDER BY 1 DESC, 7 DESC LIMIT 500`,
  ).bind(id, user.company_id, id, user.company_id, id, user.company_id).all();
  return c.json({ success: true, data: rows.results });
});

const AdjustSchema = z.object({
  kind: z.enum(['wastage', 'expired', 'adjustment']),
  quantity: z.number().refine((n) => n !== 0, 'Quantity cannot be zero'),
  reason: z.string().trim().min(3, 'A reason is required'),
  batch_id: z.string().optional(),
  adjusted_on: z.string().optional(),
});

/** POST /items/:id/adjust — wastage / expired write-off (quantity is a positive amount to remove) or an authorised +/- adjustment. */
// ── AI label assist (optional; OCR itself runs in the browser) ───────────────
const AI_FEATURE = 'medicine_label';
const aiLimits = async (db: D1Database, companyId: string) => {
  const st = await db.prepare(`SELECT ai_enabled, daily_limit FROM ai_settings WHERE company_id = ?`).bind(companyId).first<{ ai_enabled: number; daily_limit: number }>();
  const used = await db.prepare(`SELECT COUNT(*) n FROM ai_usage_log WHERE company_id = ? AND feature = ? AND status = 'ok' AND date(created_at) = date('now')`).bind(companyId, AI_FEATURE).first<{ n: number }>();
  const month = await db.prepare(`SELECT COUNT(*) n FROM ai_usage_log WHERE company_id = ? AND feature = ? AND status = 'ok' AND strftime('%Y-%m', created_at) = strftime('%Y-%m', 'now')`).bind(companyId, AI_FEATURE).first<{ n: number }>();
  return { enabled: !!st?.ai_enabled, daily_limit: st?.daily_limit ?? 20, used_today: used?.n ?? 0, used_month: month?.n ?? 0 };
};

medicines.get('/ai/status', async (c) => {
  if (!c.get('admin')) return c.json({ success: false, error: 'Administrator sign-in required' }, 403);
  const l = await aiLimits(c.env.DB, c.get('user').company_id);
  return c.json({ success: true, data: { ...l, available: !!c.env.AI, model: c.env.AI_MODEL ?? '@cf/meta/llama-3.1-8b-instruct' } });
});

medicines.put('/ai/settings', async (c) => {
  const p = z.object({ enabled: z.boolean(), daily_limit: z.number().int().min(0).max(1000) }).safeParse(await c.req.json().catch(() => ({})));
  if (!p.success) return c.json({ success: false, error: p.error.flatten() }, 400);
  const co = c.get('user').company_id;
  await c.env.DB.prepare(`INSERT INTO ai_settings (company_id, ai_enabled, daily_limit, updated_at) VALUES (?,?,?,?) ON CONFLICT(company_id) DO UPDATE SET ai_enabled = excluded.ai_enabled, daily_limit = excluded.daily_limit, updated_at = excluded.updated_at`)
    .bind(co, p.data.enabled ? 1 : 0, p.data.daily_limit, now()).run();
  return c.json({ success: true, data: await aiLimits(c.env.DB, co) });
});

/** POST /scan-assist { ocr_text } — asks Workers AI to tidy fields from OCR text. Only text is sent, never the photo. Output is a suggestion only. */
medicines.post('/scan-assist', async (c) => {
  const user = c.get('user'); const db = c.env.DB; const who = c.get('admin')?.username ?? null;
  const p = z.object({ ocr_text: z.string().min(8).max(4000) }).safeParse(await c.req.json().catch(() => ({})));
  if (!p.success) return c.json({ success: false, error: 'ocr_text must be 8–4000 characters' }, 400);
  const log = (status: string, model: string | null, n: number) => db.prepare(`INSERT INTO ai_usage_log (id, company_id, feature, status, model, input_chars, admin_name, created_at) VALUES (?,?,?,?,?,?,?,?)`)
    .bind(generateId(), user.company_id, AI_FEATURE, status, model, n, who, now()).run();
  const l = await aiLimits(db, user.company_id);
  if (!c.env.AI) { await log('unavailable', null, p.data.ocr_text.length); return c.json({ success: true, data: { available: false, reason: 'AI is not configured on this deployment. Use the OCR result and enter the rest manually.' } }); }
  if (!l.enabled) { await log('disabled', null, p.data.ocr_text.length); return c.json({ success: true, data: { available: false, reason: 'AI assist is switched off.' } }); }
  if (l.used_today >= l.daily_limit) { await log('quota', null, p.data.ocr_text.length); return c.json({ success: false, code: 'ai_quota', error: 'Daily AI limit reached. Continue with the OCR result or enter details manually.' }, 429); }
  const model = c.env.AI_MODEL ?? '@cf/meta/llama-3.1-8b-instruct';
  try {
    const out: any = await c.env.AI.run(model, {
      max_tokens: 400,
      messages: [
        { role: 'system', content: 'You read OCR text from a veterinary medicine label. Return ONLY a JSON object with the keys name, generic_name, brand_name, strength, dosage_form, manufacturer. Use only words present in the text. Use an empty string for anything not clearly present. Never add medical advice, dosage, withdrawal periods or storage.' },
        { role: 'user', content: p.data.ocr_text },
      ],
    });
    const raw = typeof out?.response === 'string' ? out.response : '';
    const m = /\{[\s\S]*\}/.exec(raw);
    const parsed = z.object({ name: z.string().max(120).optional(), generic_name: z.string().max(120).optional(), brand_name: z.string().max(120).optional(), strength: z.string().max(60).optional(), dosage_form: z.string().max(40).optional(), manufacturer: z.string().max(120).optional() }).safeParse(m ? JSON.parse(m[0]) : {});
    if (!parsed.success) { await log('error', model, p.data.ocr_text.length); return c.json({ success: true, data: { available: false, reason: 'AI returned an unreadable answer; continue with OCR.' } }); }
    // Keep only values that literally appear in the OCR text, so nothing can be invented.
    const hay = p.data.ocr_text.toLowerCase(); const suggestions: Record<string, string> = {};
    for (const [k, v] of Object.entries(parsed.data)) if (v && hay.includes(v.toLowerCase())) suggestions[k] = v;
    await log('ok', model, p.data.ocr_text.length);
    return c.json({ success: true, data: { available: true, suggestions, source: 'AI suggestion', model } });
  } catch {
    await log('error', model, p.data.ocr_text.length);
    return c.json({ success: true, data: { available: false, reason: 'AI service did not respond; continue with OCR.' } });
  }
});

medicines.post('/items/:id/adjust', async (c) => {
  const user = c.get('user'); const db = c.env.DB; const id = c.req.param('id');
  const p = AdjustSchema.safeParse(await c.req.json().catch(() => ({})));
  if (!p.success) return c.json({ success: false, error: p.error.flatten() }, 400);
  const d = p.data;
  const med = await db.prepare(`SELECT id, current_stock FROM medicine_items WHERE id = ? AND company_id = ?`).bind(id, user.company_id).first<{ id: string; current_stock: number }>();
  if (!med) return c.json({ success: false, error: 'Medicine item not found' }, 404);
  const delta = d.kind === 'adjustment' ? d.quantity : -Math.abs(d.quantity);
  if (med.current_stock + delta < 0) return c.json({ success: false, code: 'below_zero', error: `Cannot remove more than the stock held (${med.current_stock})` }, 422);
  let batchId: string | null = null;
  const stmts: D1PreparedStatement[] = [];
  if (d.batch_id) {
    const b = await db.prepare(`SELECT id, remaining_qty FROM medicine_batches WHERE id = ? AND medicine_id = ? AND company_id = ?`).bind(d.batch_id, id, user.company_id).first<{ id: string; remaining_qty: number }>();
    if (!b) return c.json({ success: false, error: 'Batch not found for this medicine' }, 404);
    if (b.remaining_qty + delta < 0) return c.json({ success: false, code: 'below_zero', error: `That batch only has ${b.remaining_qty} left` }, 422);
    batchId = b.id;
    stmts.push(db.prepare(`UPDATE medicine_batches SET remaining_qty = remaining_qty + ? WHERE id = ?`).bind(delta, b.id));
  }
  if (!d.batch_id && delta < 0) {
    // No batch named: take it out of the batches (expired ones first for an expiry write-off, otherwise first-expiry-first-out)
    const order = d.kind === 'expired' ? `(expiry_date IS NULL OR expiry_date >= date('now')), expiry_date ASC` : `expiry_date IS NULL, expiry_date ASC`;
    const bs = await db.prepare(`SELECT id, remaining_qty FROM medicine_batches WHERE medicine_id = ? AND company_id = ? AND remaining_qty > 0 ORDER BY ${order}, purchase_date ASC`).bind(id, user.company_id).all<{ id: string; remaining_qty: number }>();
    let need = -delta;
    for (const b of bs.results) { if (need <= 0) break; const take = Math.min(need, b.remaining_qty); stmts.push(db.prepare(`UPDATE medicine_batches SET remaining_qty = remaining_qty - ? WHERE id = ?`).bind(take, b.id)); need -= take; }
  }
  const who = c.get('admin')?.display_name ?? c.get('admin')?.username ?? 'admin';
  stmts.push(
    db.prepare(`UPDATE medicine_items SET current_stock = current_stock + ?, updated_at = ? WHERE id = ? AND company_id = ?`).bind(delta, now(), id, user.company_id),
    db.prepare(`INSERT INTO medicine_adjustments (id, company_id, medicine_id, batch_id, kind, quantity, reason, adjusted_on, admin_name, created_at) VALUES (?,?,?,?,?,?,?,?,?,?)`)
      .bind(generateId(), user.company_id, id, batchId, d.kind, delta, d.reason, d.adjusted_on ?? today(), who, now()),
  );
  await db.batch(stmts);
  return c.json({ success: true, data: { current_stock: med.current_stock + delta } }, 201);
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
    const batches = await db.prepare(`SELECT b.*, s.name AS supplier_name FROM medicine_batches b LEFT JOIN suppliers s ON s.id = b.supplier_id WHERE b.medicine_id = ? AND b.company_id = ? ORDER BY b.expiry_date IS NULL, b.expiry_date ASC, b.purchase_date DESC`).bind(c.req.param('id'), user.company_id).all();
    const isAdmin = !!c.get('admin');
    const safe = batches.results.map((b: any) => { if (isAdmin) return b; const { unit_cost, bill_id, ...rest } = b; void unit_cost; void bill_id; return rest; });
    return c.json({ success: true, data: { ...row, batches: safe } });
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
    if (d.expiry_date < today()) return c.json({ success: false, code: 'expired_batch', error: 'This batch has already expired and cannot be added as usable stock' }, 422);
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
          d.entity_type, d.entity_id, d.vet_name ?? 'Not recorded', d.vet_contact ?? null,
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
            item.dose_amount, item.dose_unit, item.frequency ?? 'as directed',
            item.duration_days ?? 1, item.route ?? null,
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

    if (d.idempotency_key) {
      const prior = await db.prepare(`SELECT a.* FROM medicine_admin_keys k JOIN medicine_administrations a ON a.id = k.administration_id WHERE k.company_id = ? AND k.idempotency_key = ?`).bind(user.company_id, d.idempotency_key).first();
      if (prior) return c.json({ success: true, data: prior, duplicate: true }, 200);
    }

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

    // 3. Choose the batches to take stock from. A named batch must be usable; otherwise first-expiry-first-out.
    const todayStr = today();
    let plan: { id: string | null; take: number }[] = [];
    if (d.medicine_batch_id) {
      const batch = await db.prepare(`SELECT id, remaining_qty, expiry_date FROM medicine_batches WHERE id = ? AND company_id = ? AND medicine_id = ?`)
        .bind(d.medicine_batch_id, user.company_id, d.medicine_id).first<{ id: string; remaining_qty: number; expiry_date: string | null }>();
      if (!batch) return c.json({ success: false, error: 'Medicine batch not found' }, 404);
      if (batch.expiry_date && batch.expiry_date < todayStr) return c.json({ success: false, code: 'expired_batch', error: 'This batch has expired and cannot be administered' }, 422);
      if (batch.remaining_qty < d.quantity_used) return c.json({ success: false, error: `Insufficient batch stock. Available: ${batch.remaining_qty}, Required: ${d.quantity_used}` }, 400);
      plan = [{ id: batch.id, take: d.quantity_used }];
    } else {
      const bs = await db.prepare(`SELECT id, remaining_qty FROM medicine_batches WHERE company_id = ? AND medicine_id = ? AND remaining_qty > 0 AND (expiry_date IS NULL OR expiry_date >= ?) ORDER BY expiry_date IS NULL, expiry_date ASC, purchase_date ASC`)
        .bind(user.company_id, d.medicine_id, todayStr).all<{ id: string; remaining_qty: number }>();
      let need = d.quantity_used;
      for (const b of bs.results) { if (need <= 0) break; const take = Math.min(need, b.remaining_qty); plan.push({ id: b.id, take }); need -= take; }
      if (need > 1e-9) {
        // stock that was never batched (older records): usable only if the counter exceeds everything held in batches
        const all = await db.prepare(`SELECT COALESCE(SUM(remaining_qty),0) s FROM medicine_batches WHERE company_id = ? AND medicine_id = ?`).bind(user.company_id, d.medicine_id).first<{ s: number }>();
        const unbatched = Math.max(0, medItem.current_stock - (all?.s ?? 0));
        if (unbatched + 1e-9 < need) return c.json({ success: false, code: 'insufficient_usable_stock', error: `Insufficient usable (non-expired) stock for this quantity` }, 400);
        plan.push({ id: null, take: need });
      }
    }

    const id = generateId();
    const ts = now();
    const dateStr = d.admin_date ?? todayStr;
    const firstBatch = plan.find((p) => p.id)?.id ?? null;

    // 4. Atomically: decrement stock and batches, count the dose, insert the immutable administration row
    const stmts: D1PreparedStatement[] = plan.filter((p) => p.id).map((p) =>
      c.env.DB.prepare(`UPDATE medicine_batches SET remaining_qty = remaining_qty - ? WHERE id = ? AND company_id = ?`).bind(p.take, p.id, user.company_id));
    stmts.push(
      c.env.DB.prepare(`UPDATE medicine_items SET current_stock = current_stock - ?, updated_at = ? WHERE id = ? AND company_id = ?`).bind(d.quantity_used, ts, d.medicine_id, user.company_id),
      c.env.DB.prepare(`UPDATE prescription_items SET doses_given = doses_given + 1 WHERE id = ? AND company_id = ?`).bind(d.prescription_item_id, user.company_id),
      c.env.DB.prepare(`INSERT INTO medicine_administrations (id, company_id, prescription_item_id, medicine_id, medicine_batch_id, entity_type, entity_id, administered_by, admin_date, admin_time, quantity_used, created_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)`)
        .bind(id, user.company_id, d.prescription_item_id, d.medicine_id, firstBatch, d.entity_type, d.entity_id, null, dateStr, d.admin_time ?? null, d.quantity_used, ts),
    );
    if (d.idempotency_key) stmts.push(c.env.DB.prepare(`INSERT INTO medicine_admin_keys (company_id, idempotency_key, administration_id, created_at) VALUES (?,?,?,?)`).bind(user.company_id, d.idempotency_key, id, ts));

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
