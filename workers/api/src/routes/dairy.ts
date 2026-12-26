import { Hono } from 'hono';
import { z } from 'zod';
import { type Env, generateId, now, today } from '../lib/db';
import { authMiddleware } from '../middleware/auth';
import { can } from '../lib/permissions';

const dairy = new Hono<Env>();
dairy.use('*', authMiddleware);

// ── Zod Schemas ────────────────────────────────────────────────────────────────

const CowSchema = z.object({
  cow_id: z.string().min(1),
  ear_tag: z.string().optional(),
  name: z.string().optional(),
  breed: z.string().optional(),
  birth_date: z.string().optional(),
  purchase_date: z.string().optional(),
  purchase_price: z.number().nonnegative().optional(),
  seller_id: z.string().optional(),
  shed: z.enum(['HR', 'LR']).optional(),
  section: z.string().optional(),
  lactation_no: z.number().int().nonnegative().optional(),
  status: z.enum(['active', 'dry', 'pregnant', 'sold', 'dead']).optional(),
  photo_url: z.string().nullable().optional(), // set by /api/v1/media (relative path), not free text
  gender: z.enum(['male', 'female']).optional(),
  health_status: z.enum(['healthy', 'sick', 'under_treatment', 'recovering', 'critical']).optional(),
  breeding_status: z.enum(['open', 'inseminated', 'pregnant', 'calved', 'dry']).optional(),
  notes: z.string().optional(),
});

const MilkRecordSchema = z.object({
  collection_date: z.string(),
  morning_qty: z.number().nonnegative(),
  evening_qty: z.number().nonnegative(),
  rejected_qty: z.number().nonnegative().optional().default(0),
  fat_percent: z.number().optional(),
  snf_percent: z.number().optional(),
  notes: z.string().optional(),
});

const HealthRecordSchema = z.object({
  record_type: z.enum(['examination', 'vaccination', 'treatment', 'surgery', 'deworming']),
  record_date: z.string(),
  symptoms: z.string().optional(),
  diagnosis: z.string().optional(),
  treatment: z.string().optional(),
  medicines: z.array(z.unknown()).optional(),
  dosage: z.string().optional(),
  vet_name: z.string().optional(),
  vet_contact: z.string().optional(),
  next_visit_date: z.string().optional(),
  cost: z.number().nonnegative().optional().default(0),
  bill_id: z.string().optional(),
  notes: z.string().optional(),
});

const BreedingRecordSchema = z.object({
  event_type: z.enum(['heat', 'insemination', 'pregnancy_check', 'calving', 'abortion']),
  event_date: z.string(),
  bull_name: z.string().optional(),
  semen_type: z.string().optional(),
  pregnancy_confirmed: z.boolean().optional(),
  expected_calving: z.string().optional(),
  actual_calving: z.string().optional(),
  calf_id: z.string().optional(),
  outcome: z.string().optional(),
  notes: z.string().optional(),
});

/** Purchase price and seller are business-confidential: only administrators see them. */
const stripFinancial = (r: Record<string, unknown>) => { const { purchase_price, seller_id, ...rest } = r; void purchase_price; void seller_id; return rest; };

// ── Cows ──────────────────────────────────────────────────────────────────────

dairy.get('/cows', async (c) => {
  try {
    const user = c.get('user');
    const db = c.env.DB;
    const { status, shed, archived } = c.req.query();

    if (archived === 'true' && !c.get('admin')) {
      return c.json({ success: false, error: 'Administrator sign-in required to view archived cows', code: 'admin_required' }, 401);
    }
    // Archived cows are never in the normal list; ?archived=true is the explicit archive view.
    let query = `SELECT * FROM cows WHERE company_id = ? AND deleted_at ${archived === 'true' ? 'IS NOT NULL' : 'IS NULL'}`;
    const binds: unknown[] = [user.company_id];

    if (status) {
      query += ` AND status = ?`;
      binds.push(status);
    }
    if (shed) {
      query += ` AND shed = ?`;
      binds.push(shed);
    }
    query += ` ORDER BY created_at DESC`;

    const rows = await db.prepare(query).bind(...binds).all<Record<string, unknown>>();
    const data = c.get('admin') ? rows.results : rows.results.map(stripFinancial);
    return c.json({ success: true, data, count: data.length });
  } catch (err) {
    console.error('GET /cows error:', err);
    return c.json({ success: false, error: 'Failed to fetch cows' }, 500);
  }
});

dairy.post('/cows', async (c) => {
  try {
    const user = c.get('user');
    if (!can(user.role, 'create', 'cow')) return c.json({ success: false, error: 'You do not have permission to add cows' }, 403);
    const db = c.env.DB;
    const body = await c.req.json();
    const parsed = CowSchema.safeParse(body);
    if (parsed.success && !parsed.data.shed) return c.json({ success: false, error: { fieldErrors: { shed: ['Shed is required: choose Shed A – HR or Shed B – LR'] } } }, 400);
    if (!parsed.success) return c.json({ success: false, error: parsed.error.flatten() }, 400);

    const d = parsed.data;
    const id = generateId();
    const ts = now();

    await db
      .prepare(
        `INSERT INTO cows (id, company_id, cow_id, ear_tag, name, breed, birth_date,
           purchase_date, purchase_price, seller_id, shed, section, lactation_no,
           status, photo_url, notes, created_at, updated_at)
         VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
      )
      .bind(
        id, user.company_id, d.cow_id, d.ear_tag ?? null, d.name ?? null,
        d.breed ?? null, d.birth_date ?? null, d.purchase_date ?? null,
        d.purchase_price ?? null, d.seller_id ?? null, d.shed ?? null,
        d.section ?? null, d.lactation_no ?? 0, d.status ?? 'active',
        d.photo_url ?? null, d.notes ?? null, ts, ts,
      )
      .run();

    const row = await db.prepare(`SELECT * FROM cows WHERE id = ?`).bind(id).first();
    return c.json({ success: true, data: row }, 201);
  } catch (err) {
    console.error('POST /cows error:', err);
    return c.json({ success: false, error: 'Failed to create cow' }, 500);
  }
});

/** GET /cows/shed-summary — counts per shed (active, non-archived). Anything not HR/LR is "unassigned". */
dairy.get('/cows-shed-summary', async (c) => {
  const user = c.get('user');
  const rows = await c.env.DB.prepare(
    `SELECT CASE WHEN shed IN ('HR','LR') THEN shed ELSE 'UNASSIGNED' END AS shed, COUNT(*) AS n
       FROM cows WHERE company_id = ? AND deleted_at IS NULL GROUP BY 1`,
  ).bind(user.company_id).all<{ shed: string; n: number }>();
  const out: Record<string, number> = { HR: 0, LR: 0, UNASSIGNED: 0 };
  for (const r of rows.results) out[r.shed] = r.n;
  return c.json({ success: true, data: { ...out, total: out.HR + out.LR + out.UNASSIGNED } });
});

/** GET /milk-by-shed?from=&to= — litres per shed (HR / LR / unassigned), from the cows' CURRENT shed. */
dairy.get('/milk-by-shed', async (c) => {
  const user = c.get('user');
  const { from = '0000-01-01', to = '9999-12-31' } = c.req.query();
  const rows = await c.env.DB.prepare(
    `SELECT CASE WHEN w.shed IN ('HR','LR') THEN w.shed ELSE 'UNASSIGNED' END AS shed,
            SUM(m.morning_qty) AS morning, SUM(m.evening_qty) AS evening, SUM(m.rejected_qty) AS rejected,
            SUM(m.morning_qty + m.evening_qty - m.rejected_qty) AS net, COUNT(DISTINCT m.cow_id) AS cows
       FROM milk_records m JOIN cows w ON w.id = m.cow_id
      WHERE m.company_id = ? AND m.collection_date BETWEEN ? AND ? GROUP BY 1`,
  ).bind(user.company_id, from, to).all<Record<string, number | string>>();
  const out: Record<string, any> = {};
  for (const k of ['HR', 'LR', 'UNASSIGNED']) out[k] = { morning: 0, evening: 0, rejected: 0, net: 0, cows: 0 };
  for (const r of rows.results) out[r.shed as string] = r;
  const total = Object.values(out).reduce((a: number, r: any) => a + Number(r.net || 0), 0);
  return c.json({ success: true, data: { unit: 'litres', from, to, sheds: out, total_net: total } });
});

const TransferSchema = z.object({
  new_shed: z.enum(['HR', 'LR']),
  transfer_date: z.string().min(8).optional(),
  reason: z.string().max(500).optional(),
});

/** POST /cows/:id/transfer-shed — assign/verify or move a cow; keeps a history row. */
dairy.post('/cows/:id/transfer-shed', async (c) => {
  const user = c.get('user');
  const admin = c.get('admin');
  const id = c.req.param('id');
  const parsed = TransferSchema.safeParse(await c.req.json().catch(() => ({})));
  if (!parsed.success) return c.json({ success: false, error: parsed.error.flatten() }, 400);
  const cow = await c.env.DB.prepare(`SELECT id, shed FROM cows WHERE id = ? AND company_id = ? AND deleted_at IS NULL`)
    .bind(id, user.company_id).first<{ id: string; shed: string | null }>();
  if (!cow) return c.json({ success: false, error: 'Cow not found' }, 404);
  const prev = cow.shed === 'HR' || cow.shed === 'LR' ? cow.shed : null;
  if (prev === parsed.data.new_shed) return c.json({ success: false, error: 'Cow is already in that shed' }, 409);
  const ts = now();
  await c.env.DB.batch([
    c.env.DB.prepare(`UPDATE cows SET shed = ?, updated_at = ? WHERE id = ?`).bind(parsed.data.new_shed, ts, id),
    c.env.DB.prepare(`INSERT INTO cow_shed_transfers (id, company_id, cow_id, previous_shed, new_shed, transfer_date, reason, admin_name, created_at) VALUES (?,?,?,?,?,?,?,?,?)`)
      .bind(generateId(), user.company_id, id, prev, parsed.data.new_shed, parsed.data.transfer_date ?? today(), parsed.data.reason ?? null, admin?.display_name ?? admin?.username ?? null, ts),
  ]);
  return c.json({ success: true, message: 'Shed updated' });
});

dairy.get('/cows/:id/shed-history', async (c) => {
  const user = c.get('user');
  const rows = await c.env.DB.prepare(`SELECT * FROM cow_shed_transfers WHERE company_id = ? AND cow_id = ? ORDER BY transfer_date DESC, created_at DESC`)
    .bind(user.company_id, c.req.param('id')).all();
  return c.json({ success: true, data: rows.results });
});

// GET /cows/:id/qr — return QR code deep-link URL for a cow
dairy.get('/cows/:id/qr', async (c) => {
  try {
    const user = c.get('user');
    const db = c.env.DB;
    const id = c.req.param('id');
    const cow = await db
      .prepare(`SELECT id FROM cows WHERE id = ? AND company_id = ? AND deleted_at IS NULL`)
      .bind(id, user.company_id)
      .first<{ id: string }>();
    if (!cow) return c.json({ success: false, error: 'Cow not found' }, 404);
    return c.json({
      success: true,
      data: { qr_data: `https://hrgroups.pages.dev/dairy/cows/${id}` },
    });
  } catch (err) {
    return c.json({ success: false, error: 'Failed to generate QR' }, 500);
  }
});

dairy.get('/cows/:id', async (c) => {
  try {
    const user = c.get('user');
    const db = c.env.DB;
    const cowId = c.req.param('id');
    const dateStr = today();

    const row = await db
      .prepare(`SELECT * FROM cows WHERE id = ? AND company_id = ? AND deleted_at IS NULL`)
      .bind(cowId, user.company_id)
      .first<Record<string, unknown>>();
    if (!row) return c.json({ success: false, error: 'Cow not found' }, 404);

    // Fetch extended stats in a single atomic batch
    const [milkToday, activePrescriptions, nextMed, calfCount] = await c.env.DB.batch<
      Record<string, unknown>
    >([
      c.env.DB
        .prepare(
          `SELECT COALESCE(SUM(morning_qty + evening_qty), 0) AS total_today
           FROM milk_records
           WHERE company_id = ? AND cow_id = ? AND collection_date = ?`,
        )
        .bind(user.company_id, cowId, dateStr),
      c.env.DB
        .prepare(
          `SELECT COUNT(*) AS count
           FROM prescriptions
           WHERE company_id = ? AND entity_type = 'cow' AND entity_id = ?
             AND status = 'active'`,
        )
        .bind(user.company_id, cowId),
      c.env.DB
        .prepare(
          `SELECT pi.id, pi.dose_amount, pi.dose_unit, pi.frequency,
                  pi.doses_given, pi.total_doses, pi.start_date, mi.name AS medicine_name
           FROM prescription_items pi
           JOIN prescriptions p ON p.id = pi.prescription_id
           LEFT JOIN medicine_items mi ON mi.id = pi.medicine_id
           WHERE p.company_id = ? AND p.entity_type = 'cow' AND p.entity_id = ?
             AND p.status = 'active'
             AND (pi.total_doses IS NULL OR pi.doses_given < pi.total_doses)
           ORDER BY pi.start_date ASC
           LIMIT 1`,
        )
        .bind(user.company_id, cowId),
      c.env.DB
        .prepare(
          `SELECT COUNT(*) AS count
           FROM calves
           WHERE company_id = ? AND mother_id = ? AND deleted_at IS NULL`,
        )
        .bind(user.company_id, cowId),
    ]);

    // Active withholding
    const withholding = await db
      .prepare(`SELECT * FROM milk_withholding WHERE cow_id = ? AND status = 'active' LIMIT 1`)
      .bind(cowId)
      .first<Record<string, unknown>>();

    return c.json({
      success: true,
      data: {
        ...(c.get("admin") ? row : stripFinancial(row)),
        today_milk: (milkToday.results[0]?.total_today as number) ?? 0,
        active_prescription_count: (activePrescriptions.results[0]?.count as number) ?? 0,
        next_medicine_due: nextMed.results[0] ?? null,
        calf_count: (calfCount.results[0]?.count as number) ?? 0,
        withholding_active: !!withholding,
        withholding: withholding ?? null,
      },
    });
  } catch (err) {
    return c.json({ success: false, error: 'Failed to fetch cow' }, 500);
  }
});

dairy.patch('/cows/:id', async (c) => {
  try {
    const user = c.get('user');
    if (!can(user.role, 'edit', 'cow')) return c.json({ success: false, error: 'You do not have permission to edit cows' }, 403);
    const db = c.env.DB;
    const id = c.req.param('id');
    let body: unknown;
    try { body = await c.req.json(); } catch { return c.json({ success: false, error: 'Invalid JSON body' }, 400); }
    const parsed = CowSchema.partial().safeParse(body);
    if (!parsed.success) return c.json({ success: false, error: parsed.error.flatten() }, 422);

    const before = await db.prepare(`SELECT * FROM cows WHERE id = ? AND company_id = ? AND deleted_at IS NULL`).bind(id, user.company_id).first<Record<string, unknown>>();
    if (!before) return c.json({ success: false, error: 'Cow not found' }, 404);

    const d = parsed.data as Record<string, unknown>;
    const ts = now();
    const fields: string[] = [];
    const vals: unknown[] = [];
    const changed: Record<string, { from: unknown; to: unknown }> = {};
    for (const [k, v] of Object.entries(d)) {
      if (v === undefined) continue;
      if (before[k] === v) continue; // unchanged
      fields.push(`${k} = ?`);
      vals.push(v);
      changed[k] = { from: before[k] ?? null, to: v };
    }
    if (fields.length === 0) return c.json({ success: true, data: before, message: 'No changes' });

    fields.push('updated_at = ?');
    vals.push(ts, id, user.company_id);

    const stmts = [
      db.prepare(`UPDATE cows SET ${fields.join(', ')} WHERE id = ? AND company_id = ?`).bind(...vals),
      db.prepare(`INSERT INTO audit_logs (id, company_id, user_id, table_name, record_id, action, old_data, new_data, created_at) VALUES (?,?,?,?,?,?,?,?,?)`)
        .bind(generateId(), user.company_id, user.id, 'cows', id, 'UPDATE',
          JSON.stringify(Object.fromEntries(Object.entries(changed).map(([k, v]) => [k, v.from]))),
          JSON.stringify(Object.fromEntries(Object.entries(changed).map(([k, v]) => [k, v.to]))), ts),
    ];
    // Ear-tag change keeps its history: retire the old tag, record the new one.
    if (changed.ear_tag && d.ear_tag) {
      stmts.push(db.prepare(`UPDATE ear_tag_history SET retired_date = ? WHERE company_id = ? AND entity_type = 'cow' AND entity_id = ? AND retired_date IS NULL`).bind(today(), user.company_id, id));
      stmts.push(db.prepare(`INSERT INTO ear_tag_history (id, company_id, entity_type, entity_id, ear_tag, assigned_date, reason) VALUES (?,?,?,?,?,?,?)`).bind(generateId(), user.company_id, 'cow', id, d.ear_tag as string, today(), 'tag_replaced'));
    }
    try {
      await db.batch(stmts);
    } catch (e) {
      if (String((e as Error).message).includes('UNIQUE')) return c.json({ success: false, error: 'Another cow already uses this cow ID' }, 409);
      throw e;
    }
    const row = await db.prepare(`SELECT * FROM cows WHERE id = ? AND company_id = ?`).bind(id, user.company_id).first();
    return c.json({ success: true, data: row });
  } catch (err) {
    console.error('PATCH /dairy/cows/:id error:', err);
    return c.json({ success: false, error: 'Failed to update cow' }, 500);
  }
});

/** GET /cows/:id/history — field-level change history from the audit log */
dairy.get('/cows/:id/history', async (c) => {
  try {
    const user = c.get('user');
    const rows = await c.env.DB.prepare(`SELECT id, action, old_data, new_data, created_at, user_id FROM audit_logs WHERE company_id = ? AND table_name = 'cows' AND record_id = ? ORDER BY created_at DESC LIMIT 100`).bind(user.company_id, c.req.param('id')).all<Record<string, unknown>>();
    return c.json({ success: true, data: rows.results });
  } catch (err) {
    return c.json({ success: false, error: 'Failed to fetch history' }, 500);
  }
});

/** Rows that depend on a cow. Computed from the live schema so new modules are covered automatically. */
async function cowDependencies(db: D1Database, cowId: string): Promise<Record<string, number>> {
  const tables = await db
    .prepare(`SELECT m.name AS name FROM sqlite_master m, pragma_table_info(m.name) i
              WHERE m.type = 'table' AND i.name = 'cow_id' AND m.name NOT LIKE 'sqlite_%'`)
    .all<{ name: string }>();
  const out: Record<string, number> = {};
  for (const { name } of tables.results) {
    if (!/^[a-z_]+$/.test(name)) continue;
    const r = await db.prepare(`SELECT COUNT(*) AS n FROM ${name} WHERE cow_id = ?`).bind(cowId).first<{ n: number }>();
    if (r?.n) out[name] = r.n;
  }
  const extra: Array<[string, string]> = [
    ['calves (as mother)', `SELECT COUNT(*) AS n FROM calves WHERE mother_id = ?`],
    ['offspring (as mother)', `SELECT COUNT(*) AS n FROM cows WHERE mother_id = ?`],
    ['photos', `SELECT COUNT(*) AS n FROM entity_photos WHERE entity_type = 'cow' AND entity_id = ?`],
    ['journal notes', `SELECT COUNT(*) AS n FROM cow_journal WHERE entity_type = 'cow' AND entity_id = ?`],
  ];
  for (const [label, sql] of extra) {
    try { const r = await db.prepare(sql).bind(cowId).first<{ n: number }>(); if (r?.n) out[label] = r.n; } catch { /* optional table */ }
  }
  return out;
}

/** GET /cows/:id/dependencies — what is linked to this cow (drives the delete dialog). */
dairy.get('/cows/:id/dependencies', async (c) => {
  const user = c.get('user');
  const id = c.req.param('id');
  const cow = await c.env.DB.prepare(`SELECT id, name, ear_tag, deleted_at FROM cows WHERE id = ? AND company_id = ?`).bind(id, user.company_id).first<Record<string, unknown>>();
  if (!cow) return c.json({ success: false, error: 'Cow not found' }, 404);
  const deps = await cowDependencies(c.env.DB, id);
  const total = Object.values(deps).reduce((a, b) => a + b, 0);
  return c.json({ success: true, data: { cow, dependencies: deps, total, can_delete_permanently: total === 0 } });
});

/**
 * DELETE /cows/:id
 *   default            -> ARCHIVE (soft delete; keeps status and every linked record)
 *   ?permanent=true    -> hard delete, ONLY when nothing links to the cow, and only with
 *                         body/confirm "confirm_ear_tag" matching (second explicit confirmation).
 */
dairy.delete('/cows/:id', async (c) => {
  try {
    const user = c.get('user');
    const admin = c.get('admin');
    const db = c.env.DB;
    const id = c.req.param('id');
    const permanent = c.req.query('permanent') === 'true';
    const cow = await db.prepare(`SELECT id, name, ear_tag, deleted_at FROM cows WHERE id = ? AND company_id = ?`).bind(id, user.company_id).first<{ id: string; name: string | null; ear_tag: string | null; deleted_at: string | null }>();
    if (!cow) return c.json({ success: false, error: 'Cow not found' }, 404);

    if (!permanent) {
      if (cow.deleted_at) return c.json({ success: true, message: 'Cow is already archived' });
      const reason = (c.req.query('reason') ?? '').slice(0, 300) || null;
      const ts = now();
      await db.prepare(`UPDATE cows SET deleted_at = ?, archived_by = ?, archive_reason = ?, updated_at = ? WHERE id = ? AND company_id = ?`)
        .bind(ts, admin?.username ?? null, reason, ts, id, user.company_id).run();
      return c.json({ success: true, message: 'Cow archived. All history is preserved and it can be restored.', archived: true });
    }

    const deps = await cowDependencies(db, id);
    const total = Object.values(deps).reduce((a, b) => a + b, 0);
    if (total > 0) {
      return c.json({ success: false, error: 'This cow has linked records, so permanent deletion is not available. Archive it instead.', code: 'has_dependencies', dependencies: deps }, 409);
    }
    const confirm = c.req.header('X-Confirm-Delete') ?? '';
    if (!confirm || confirm !== (cow.ear_tag ?? cow.id)) {
      return c.json({ success: false, error: 'Second confirmation required: send the ear-tag number in the X-Confirm-Delete header', code: 'confirmation_required' }, 422);
    }
    await db.prepare(`DELETE FROM cows WHERE id = ? AND company_id = ?`).bind(id, user.company_id).run();
    return c.json({ success: true, message: 'Cow permanently deleted', deleted: true });
  } catch (err) {
    console.error('DELETE /cows error:', err);
    return c.json({ success: false, error: 'Failed to delete cow' }, 500);
  }
});

/** POST /cows/:id/restore — bring an archived cow back into active lists. */
dairy.post('/cows/:id/restore', async (c) => {
  const user = c.get('user');
  const id = c.req.param('id');
  const r = await c.env.DB.prepare(`UPDATE cows SET deleted_at = NULL, archived_by = NULL, archive_reason = NULL, updated_at = ? WHERE id = ? AND company_id = ? AND deleted_at IS NOT NULL`)
    .bind(now(), id, user.company_id).run();
  if (!r.meta?.changes) return c.json({ success: false, error: 'Cow not found or not archived' }, 404);
  return c.json({ success: true, message: 'Cow restored' });
});

// ── Milk Records ──────────────────────────────────────────────────────────────

dairy.get('/cows/:id/milk', async (c) => {
  try {
    const user = c.get('user');
    const db = c.env.DB;
    const cowId = c.req.param('id');
    const rows = await db
      .prepare(
        `SELECT *, morning_qty + evening_qty AS total_qty
         FROM milk_records
         WHERE company_id = ? AND cow_id = ?
         ORDER BY collection_date DESC LIMIT 90`,
      )
      .bind(user.company_id, cowId)
      .all<Record<string, unknown>>();
    return c.json({ success: true, data: rows.results });
  } catch (err) {
    return c.json({ success: false, error: 'Failed to fetch milk records' }, 500);
  }
});

dairy.post('/cows/:id/milk', async (c) => {
  try {
    const user = c.get('user');
    const db = c.env.DB;
    const cowId = c.req.param('id');
    const body = await c.req.json();
    const parsed = MilkRecordSchema.safeParse(body);
    if (!parsed.success) return c.json({ success: false, error: parsed.error.flatten() }, 400);

    const d = parsed.data;
    const cowRow = await db.prepare(`SELECT id FROM cows WHERE id = ? AND company_id = ? AND deleted_at IS NULL`).bind(cowId, user.company_id).first();
    if (!cowRow) return c.json({ success: false, error: 'Cow not found' }, 404);
    const id = generateId();
    const ts = now();

    // One record per cow per day: re-submitting (retry, web + mobile) updates it instead of failing or duplicating.
    await db
      .prepare(
        `INSERT INTO milk_records (id, company_id, cow_id, collection_date,
           morning_qty, evening_qty, rejected_qty, fat_percent, snf_percent,
           recorded_by, notes, created_at)
         VALUES (?,?,?,?,?,?,?,?,?,?,?,?)
         ON CONFLICT(company_id, cow_id, collection_date) DO UPDATE SET
           morning_qty = excluded.morning_qty, evening_qty = excluded.evening_qty,
           rejected_qty = excluded.rejected_qty, fat_percent = excluded.fat_percent,
           snf_percent = excluded.snf_percent, notes = excluded.notes`,
      )
      .bind(
        id, user.company_id, cowId, d.collection_date,
        d.morning_qty, d.evening_qty, d.rejected_qty,
        d.fat_percent ?? null, d.snf_percent ?? null,
        user.id, d.notes ?? null, ts,
      )
      .run();

    const row = await db
      .prepare(`SELECT *, morning_qty + evening_qty AS total_qty FROM milk_records WHERE company_id = ? AND cow_id = ? AND collection_date = ?`)
      .bind(user.company_id, cowId, d.collection_date)
      .first();
    return c.json({ success: true, data: row }, 201);
  } catch (err) {
    return c.json({ success: false, error: 'Failed to record milk' }, 500);
  }
});

// ── Health Records ────────────────────────────────────────────────────────────

dairy.get('/cows/:id/health', async (c) => {
  try {
    const user = c.get('user');
    const db = c.env.DB;
    const cowId = c.req.param('id');
    const rows = await db
      .prepare(
        `SELECT * FROM cow_health_records
         WHERE company_id = ? AND cow_id = ?
         ORDER BY record_date DESC`,
      )
      .bind(user.company_id, cowId)
      .all<Record<string, unknown>>();
    return c.json({ success: true, data: rows.results });
  } catch (err) {
    return c.json({ success: false, error: 'Failed to fetch health records' }, 500);
  }
});

dairy.post('/cows/:id/health', async (c) => {
  try {
    const user = c.get('user');
    const db = c.env.DB;
    const cowId = c.req.param('id');
    const body = await c.req.json();
    const parsed = HealthRecordSchema.safeParse(body);
    if (!parsed.success) return c.json({ success: false, error: parsed.error.flatten() }, 400);

    const d = parsed.data;
    const id = generateId();
    const ts = now();

    await db
      .prepare(
        `INSERT INTO cow_health_records (id, company_id, cow_id, record_type,
           record_date, symptoms, diagnosis, treatment, medicines, dosage,
           vet_name, vet_contact, next_visit_date, cost, bill_id, notes, created_at)
         VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
      )
      .bind(
        id, user.company_id, cowId, d.record_type, d.record_date,
        d.symptoms ?? null, d.diagnosis ?? null, d.treatment ?? null,
        JSON.stringify(d.medicines ?? []), d.dosage ?? null,
        d.vet_name ?? null, d.vet_contact ?? null, d.next_visit_date ?? null,
        d.cost, d.bill_id ?? null, d.notes ?? null, ts,
      )
      .run();

    const row = await db.prepare(`SELECT * FROM cow_health_records WHERE id = ?`).bind(id).first();
    return c.json({ success: true, data: row }, 201);
  } catch (err) {
    return c.json({ success: false, error: 'Failed to create health record' }, 500);
  }
});

// ── Breeding Records ──────────────────────────────────────────────────────────

dairy.get('/cows/:id/breeding', async (c) => {
  try {
    const user = c.get('user');
    const db = c.env.DB;
    const cowId = c.req.param('id');
    const rows = await db
      .prepare(
        `SELECT * FROM cow_breeding_records
         WHERE company_id = ? AND cow_id = ?
         ORDER BY event_date DESC`,
      )
      .bind(user.company_id, cowId)
      .all<Record<string, unknown>>();
    return c.json({ success: true, data: rows.results });
  } catch (err) {
    return c.json({ success: false, error: 'Failed to fetch breeding records' }, 500);
  }
});

dairy.post('/cows/:id/breeding', async (c) => {
  try {
    const user = c.get('user');
    const db = c.env.DB;
    const cowId = c.req.param('id');
    const body = await c.req.json();
    const parsed = BreedingRecordSchema.safeParse(body);
    if (!parsed.success) return c.json({ success: false, error: parsed.error.flatten() }, 400);

    const d = parsed.data;
    const id = generateId();
    const ts = now();

    await db
      .prepare(
        `INSERT INTO cow_breeding_records (id, company_id, cow_id, event_type,
           event_date, bull_name, semen_type, pregnancy_confirmed, expected_calving,
           actual_calving, calf_id, outcome, notes, created_at)
         VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
      )
      .bind(
        id, user.company_id, cowId, d.event_type, d.event_date,
        d.bull_name ?? null, d.semen_type ?? null,
        d.pregnancy_confirmed != null ? (d.pregnancy_confirmed ? 1 : 0) : null,
        d.expected_calving ?? null, d.actual_calving ?? null,
        d.calf_id ?? null, d.outcome ?? null, d.notes ?? null, ts,
      )
      .run();

    const row = await db
      .prepare(`SELECT * FROM cow_breeding_records WHERE id = ?`)
      .bind(id)
      .first();
    return c.json({ success: true, data: row }, 201);
  } catch (err) {
    return c.json({ success: false, error: 'Failed to create breeding record' }, 500);
  }
});

// ── Milk Summary ──────────────────────────────────────────────────────────────

dairy.get('/milk/today', async (c) => {
  try {
    const user = c.get('user');
    const db = c.env.DB;
    const dateStr = today();
    const row = await db
      .prepare(
        `SELECT
           COUNT(DISTINCT cow_id) AS cows_milked,
           COALESCE(SUM(morning_qty), 0) AS morning_total,
           COALESCE(SUM(evening_qty), 0) AS evening_total,
           COALESCE(SUM(morning_qty + evening_qty), 0) AS total_milk,
           COALESCE(SUM(rejected_qty), 0) AS rejected_total
         FROM milk_records
         WHERE company_id = ? AND collection_date = ?`,
      )
      .bind(user.company_id, dateStr)
      .first<Record<string, number>>();
    return c.json({ success: true, data: row, date: dateStr });
  } catch (err) {
    return c.json({ success: false, error: 'Failed to fetch today\'s milk' }, 500);
  }
});

dairy.get('/milk/summary', async (c) => {
  try {
    const user = c.get('user');
    const db = c.env.DB;
    const rows = await db
      .prepare(
        `SELECT
           collection_date,
           COUNT(DISTINCT cow_id) AS cows_milked,
           COALESCE(SUM(morning_qty + evening_qty), 0) AS total_milk,
           COALESCE(SUM(rejected_qty), 0) AS rejected_qty,
           COALESCE(AVG(fat_percent), 0) AS avg_fat,
           COALESCE(AVG(snf_percent), 0) AS avg_snf
         FROM milk_records
         WHERE company_id = ?
           AND collection_date >= date('now', '-30 days')
         GROUP BY collection_date
         ORDER BY collection_date DESC`,
      )
      .bind(user.company_id)
      .all<Record<string, unknown>>();
    return c.json({ success: true, data: rows.results });
  } catch (err) {
    return c.json({ success: false, error: 'Failed to fetch milk summary' }, 500);
  }
});

// ── Ear-Tag History (Cows) ────────────────────────────────────────────────────

const EarTagSchema = z.object({
  ear_tag: z.string().min(1),
  assigned_date: z.string(),
  reason: z.enum(['tag_lost', 'tag_replaced', 'initial_assignment']).optional().default('tag_replaced'),
});

dairy.get('/cows/:id/ear-tags', async (c) => {
  try {
    const user = c.get('user');
    const db = c.env.DB;
    const cowId = c.req.param('id');
    const rows = await db
      .prepare(`SELECT * FROM ear_tag_history WHERE company_id = ? AND entity_type = 'cow' AND entity_id = ? ORDER BY assigned_date DESC`)
      .bind(user.company_id, cowId)
      .all<Record<string, unknown>>();
    return c.json({ success: true, data: rows.results });
  } catch (err) {
    return c.json({ success: false, error: 'Failed to fetch ear-tag history' }, 500);
  }
});

dairy.post('/cows/:id/ear-tags', async (c) => {
  try {
    const user = c.get('user');
    const db = c.env.DB;
    const cowId = c.req.param('id');
    const body = await c.req.json();
    const parsed = EarTagSchema.safeParse(body);
    if (!parsed.success) return c.json({ success: false, error: parsed.error.flatten() }, 400);
    const d = parsed.data;
    const id = generateId();
    const ts = now();
    // Retire previous tag
    await db.prepare(`UPDATE ear_tag_history SET retired_date = ? WHERE company_id = ? AND entity_type = 'cow' AND entity_id = ? AND retired_date IS NULL`).bind(d.assigned_date, user.company_id, cowId).run();
    // Insert new record
    await db.prepare(`INSERT INTO ear_tag_history (id, company_id, entity_type, entity_id, ear_tag, assigned_date, reason, recorded_by) VALUES (?,?,?,?,?,?,?,?)`).bind(id, user.company_id, 'cow', cowId, d.ear_tag, d.assigned_date, d.reason, user.id).run();
    // Update cow table
    await db.prepare(`UPDATE cows SET ear_tag = ?, updated_at = ? WHERE id = ? AND company_id = ?`).bind(d.ear_tag, ts, cowId, user.company_id).run();
    const row = await db.prepare(`SELECT * FROM ear_tag_history WHERE id = ?`).bind(id).first();
    return c.json({ success: true, data: row }, 201);
  } catch (err) {
    console.error('POST /cows/:id/ear-tags error:', err);
    return c.json({ success: false, error: 'Failed to assign ear tag' }, 500);
  }
});

// ── Ear-Tag History (Calves) ──────────────────────────────────────────────────

dairy.get('/calves/:id/ear-tags', async (c) => {
  try {
    const user = c.get('user');
    const db = c.env.DB;
    const calfId = c.req.param('id');
    const rows = await db
      .prepare(`SELECT * FROM ear_tag_history WHERE company_id = ? AND entity_type = 'calf' AND entity_id = ? ORDER BY assigned_date DESC`)
      .bind(user.company_id, calfId)
      .all<Record<string, unknown>>();
    return c.json({ success: true, data: rows.results });
  } catch (err) {
    return c.json({ success: false, error: 'Failed to fetch ear-tag history' }, 500);
  }
});

dairy.post('/calves/:id/ear-tags', async (c) => {
  try {
    const user = c.get('user');
    const db = c.env.DB;
    const calfId = c.req.param('id');
    const body = await c.req.json();
    const parsed = EarTagSchema.safeParse(body);
    if (!parsed.success) return c.json({ success: false, error: parsed.error.flatten() }, 400);
    const d = parsed.data;
    const id = generateId();
    const ts = now();
    await db.prepare(`UPDATE ear_tag_history SET retired_date = ? WHERE company_id = ? AND entity_type = 'calf' AND entity_id = ? AND retired_date IS NULL`).bind(d.assigned_date, user.company_id, calfId).run();
    await db.prepare(`INSERT INTO ear_tag_history (id, company_id, entity_type, entity_id, ear_tag, assigned_date, reason, recorded_by) VALUES (?,?,?,?,?,?,?,?)`).bind(id, user.company_id, 'calf', calfId, d.ear_tag, d.assigned_date, d.reason, user.id).run();
    await db.prepare(`UPDATE calves SET ear_tag = ?, updated_at = ? WHERE id = ? AND company_id = ?`).bind(d.ear_tag, ts, calfId, user.company_id).run();
    const row = await db.prepare(`SELECT * FROM ear_tag_history WHERE id = ?`).bind(id).first();
    return c.json({ success: true, data: row }, 201);
  } catch (err) {
    return c.json({ success: false, error: 'Failed to assign ear tag' }, 500);
  }
});

// ── Milk Withholding ──────────────────────────────────────────────────────────

const WithholdingSchema = z.object({
  medicine_name: z.string().min(1),
  withholding_days: z.number().int().positive(),
  start_date: z.string(),
  prescription_id: z.string().optional(),
  medicine_id: z.string().optional(),
  notes: z.string().optional(),
});

const WithholdingReleaseSchema = z.object({
  actual_release_date: z.string(),
  released_by: z.string().optional(),
  notes: z.string().optional(),
});

dairy.get('/cows/:id/withholding', async (c) => {
  try {
    const user = c.get('user');
    const db = c.env.DB;
    const cowId = c.req.param('id');
    const rows = await db
      .prepare(`SELECT * FROM milk_withholding WHERE company_id = ? AND cow_id = ? ORDER BY start_date DESC`)
      .bind(user.company_id, cowId)
      .all<Record<string, unknown>>();
    return c.json({ success: true, data: rows.results });
  } catch (err) {
    return c.json({ success: false, error: 'Failed to fetch withholding records' }, 500);
  }
});

dairy.post('/cows/:id/withholding', async (c) => {
  try {
    const user = c.get('user');
    const db = c.env.DB;
    const cowId = c.req.param('id');
    const body = await c.req.json();
    const parsed = WithholdingSchema.safeParse(body);
    if (!parsed.success) return c.json({ success: false, error: parsed.error.flatten() }, 400);
    const d = parsed.data;
    const id = generateId();
    const ts = now();
    // Calculate release date
    const startDate = new Date(d.start_date);
    startDate.setDate(startDate.getDate() + d.withholding_days);
    const releaseDate = startDate.toISOString().split('T')[0];
    await db.prepare(
      `INSERT INTO milk_withholding (id, company_id, cow_id, medicine_name, withholding_days, start_date, release_date, prescription_id, medicine_id, notes, status, created_at)
       VALUES (?,?,?,?,?,?,?,?,?,?,?,?)`
    ).bind(id, user.company_id, cowId, d.medicine_name, d.withholding_days, d.start_date, releaseDate, d.prescription_id ?? null, d.medicine_id ?? null, d.notes ?? null, 'active', ts).run();
    // Mark cow withholding active
    await db.prepare(`UPDATE cows SET withholding_active = 1, updated_at = ? WHERE id = ? AND company_id = ?`).bind(ts, cowId, user.company_id).run();
    const row = await db.prepare(`SELECT * FROM milk_withholding WHERE id = ?`).bind(id).first();
    return c.json({ success: true, data: row }, 201);
  } catch (err) {
    console.error('POST /cows/:id/withholding error:', err);
    return c.json({ success: false, error: 'Failed to create withholding record' }, 500);
  }
});

dairy.patch('/withholding/:id/release', async (c) => {
  try {
    const user = c.get('user');
    const db = c.env.DB;
    const withholdingId = c.req.param('id');
    const body = await c.req.json();
    const parsed = WithholdingReleaseSchema.safeParse(body);
    if (!parsed.success) return c.json({ success: false, error: parsed.error.flatten() }, 400);
    const d = parsed.data;
    const ts = now();
    const record = await db.prepare(`SELECT cow_id FROM milk_withholding WHERE id = ? AND company_id = ?`).bind(withholdingId, user.company_id).first<{ cow_id: string }>();
    if (!record) return c.json({ success: false, error: 'Withholding record not found' }, 404);
    await db.prepare(`UPDATE milk_withholding SET status='released', actual_release_date=?, released_by=?, notes=?, updated_at=? WHERE id=? AND company_id=?`).bind(d.actual_release_date, d.released_by ?? null, d.notes ?? null, ts, withholdingId, user.company_id).run();
    // Check remaining active withholding
    const remaining = await db.prepare(`SELECT COUNT(*) AS count FROM milk_withholding WHERE cow_id=? AND status='active' AND id!=?`).bind(record.cow_id, withholdingId).first<{ count: number }>();
    if (!remaining?.count) {
      await db.prepare(`UPDATE cows SET withholding_active=0, updated_at=? WHERE id=? AND company_id=?`).bind(ts, record.cow_id, user.company_id).run();
    }
    const row = await db.prepare(`SELECT * FROM milk_withholding WHERE id=?`).bind(withholdingId).first();
    return c.json({ success: true, data: row });
  } catch (err) {
    return c.json({ success: false, error: 'Failed to release withholding' }, 500);
  }
});

dairy.get('/withholding/active', async (c) => {
  try {
    const user = c.get('user');
    const db = c.env.DB;
    const rows = await db
      .prepare(`SELECT mw.*, c.name AS cow_name, c.cow_id AS cow_code, c.ear_tag FROM milk_withholding mw LEFT JOIN cows c ON c.id = mw.cow_id WHERE mw.company_id = ? AND mw.status = 'active' ORDER BY mw.release_date ASC`)
      .bind(user.company_id)
      .all<Record<string, unknown>>();
    return c.json({ success: true, data: rows.results });
  } catch (err) {
    return c.json({ success: false, error: 'Failed to fetch active withholding' }, 500);
  }
});

export default dairy;