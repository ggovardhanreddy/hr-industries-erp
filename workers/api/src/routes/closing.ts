import { Hono } from 'hono';
import { z } from 'zod';
import { type Env, generateId, now, today } from '../lib/db';
import { authMiddleware } from '../middleware/auth';

// Daily farm closing. Every check is computed live from real records.
// Table: daily_farm_closing (migration 0009). Nothing is fabricated: missing data is reported, never filled in.

const closing = new Hono<Env>();
closing.use('*', authMiddleware);

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

interface Check {
  key: string;
  label: string;
  ok: boolean;
  blocking: boolean;
  detail: string;
  missing: string[];
}

async function count(db: D1Database, sql: string, ...binds: unknown[]): Promise<number> {
  const row = await db.prepare(sql).bind(...binds).first<{ n: number }>();
  return Number(row?.n ?? 0);
}

async function runChecks(db: D1Database, companyId: string, date: string): Promise<Check[]> {
  const checks: Check[] = [];

  // Milk: every active cow should have a collection entry for the day.
  const activeCows = await count(db, `SELECT COUNT(*) AS n FROM cows WHERE company_id = ? AND status IN ('active','pregnant') AND deleted_at IS NULL`, companyId);
  const noMilk = await db
    .prepare(
      `SELECT COALESCE(c.name, c.cow_id) AS label FROM cows c
       WHERE c.company_id = ? AND c.status = 'active' AND c.deleted_at IS NULL
         AND NOT EXISTS (SELECT 1 FROM milk_records m WHERE m.cow_id = c.id AND m.collection_date = ?)
       ORDER BY c.cow_id LIMIT 50`,
    )
    .bind(companyId, date)
    .all<{ label: string }>();
  checks.push({
    key: 'milk', label: 'Milk entries', blocking: true,
    ok: noMilk.results.length === 0,
    detail: `${activeCows} cows in herd, ${noMilk.results.length} without a milk entry`,
    missing: noMilk.results.map((r) => `No milk entry: ${r.label}`),
  });

  // Feed distribution recorded.
  const feedRows = await count(db, `SELECT COUNT(*) AS n FROM feed_distribution WHERE company_id = ? AND distribution_date = ?`, companyId, date);
  checks.push({
    key: 'feed', label: 'Feed distribution', blocking: true, ok: feedRows > 0,
    detail: `${feedRows} distribution entries`,
    missing: feedRows > 0 ? [] : ['No feed distribution recorded'],
  });

  // Medicine: no dose may remain pending / delayed (given, skipped-with-reason, missed or cancelled are all resolved).
  const openDoses = await db
    .prepare(
      `SELECT COALESCE(mi.name,'Medicine') AS med, d.scheduled_time AS t, d.entity_type AS et
       FROM medicine_dose_log d LEFT JOIN medicine_items mi ON mi.id = d.medicine_id
       WHERE d.company_id = ? AND d.scheduled_date = ? AND d.status IN ('pending','delayed') LIMIT 50`,
    )
    .bind(companyId, date)
    .all<{ med: string; t: string; et: string }>();
  const totalDoses = await count(db, `SELECT COUNT(*) AS n FROM medicine_dose_log WHERE company_id = ? AND scheduled_date = ?`, companyId, date);
  checks.push({
    key: 'medicine', label: 'Medicine administration', blocking: true, ok: openDoses.results.length === 0,
    detail: `${totalDoses} scheduled doses, ${openDoses.results.length} unresolved`,
    missing: openDoses.results.map((d) => `Unresolved dose: ${d.med} at ${d.t} (${d.et})`),
  });

  // Health: observations needing a vet who has not been notified.
  const unnotified = await db
    .prepare(
      `SELECT COALESCE(symptom_label, symptom) AS s, entity_type AS et FROM health_observations
       WHERE company_id = ? AND observation_date = ? AND requires_vet = 1 AND vet_notified = 0 LIMIT 50`,
    )
    .bind(companyId, date)
    .all<{ s: string; et: string }>();
  checks.push({
    key: 'health', label: 'Health observations', blocking: true, ok: unnotified.results.length === 0,
    detail: `${unnotified.results.length} observations need a vet who is not yet notified`,
    missing: unnotified.results.map((o) => `Vet not notified: ${o.s} (${o.et})`),
  });

  // Cleaning: nothing may still be pending / in progress.
  const cleaningOpen = await count(db, `SELECT COUNT(*) AS n FROM cleaning_logs WHERE company_id = ? AND log_date = ? AND status IN ('pending','in_progress')`, companyId, date);
  const cleaningTotal = await count(db, `SELECT COUNT(*) AS n FROM cleaning_logs WHERE company_id = ? AND log_date = ?`, companyId, date);
  checks.push({
    key: 'cleaning', label: 'Cleaning', blocking: true, ok: cleaningTotal > 0 && cleaningOpen === 0,
    detail: `${cleaningTotal} logs, ${cleaningOpen} not finished`,
    missing: cleaningTotal === 0 ? ['No cleaning logged'] : cleaningOpen > 0 ? [`${cleaningOpen} cleaning tasks not finished`] : [],
  });

  // Dung collected.
  const dung = await count(db, `SELECT COUNT(*) AS n FROM dung_collections WHERE company_id = ? AND collection_date = ?`, companyId, date);
  checks.push({
    key: 'dung', label: 'Dung collection', blocking: true, ok: dung > 0,
    detail: `${dung} collection entries`, missing: dung > 0 ? [] : ['No dung collection recorded'],
  });

  // Workers: every active employee has an attendance row.
  const noAtt = await db
    .prepare(
      `SELECT e.full_name AS n FROM employees e
       WHERE e.company_id = ? AND e.status = 'active'
         AND NOT EXISTS (SELECT 1 FROM attendance a WHERE a.employee_id = e.id AND a.date = ?) LIMIT 50`,
    )
    .bind(companyId, date)
    .all<{ n: string }>();
  checks.push({
    key: 'worker', label: 'Employee attendance', blocking: true, ok: noAtt.results.length === 0,
    detail: `${noAtt.results.length} active employees without attendance`,
    missing: noAtt.results.map((e) => `No attendance: ${e.n}`),
  });

  // Stock: informational. Out-of-stock medicine or feed is reported but does not block closing.
  const lowMed = await count(db, `SELECT COUNT(*) AS n FROM medicine_items WHERE company_id = ? AND is_active = 1 AND current_stock <= reorder_level`, companyId);
  const lowFeed = await count(db, `SELECT COUNT(*) AS n FROM feed_items WHERE company_id = ? AND is_active = 1 AND current_stock <= reorder_level`, companyId);
  checks.push({
    key: 'stock', label: 'Stock levels', blocking: false, ok: lowMed + lowFeed === 0,
    detail: `${lowMed} medicines and ${lowFeed} feed items at or below reorder level`,
    missing: [],
  });

  // Purchases, expenses and income: informational counts so the closer can confirm nothing is missing.
  const bills = await count(db, `SELECT COUNT(*) AS n FROM bills WHERE company_id = ? AND bill_date = ?`, companyId, date);
  const pays = await count(db, `SELECT COUNT(*) AS n FROM payments WHERE company_id = ? AND payment_date = ?`, companyId, date);
  checks.push({
    key: 'finance', label: 'Purchases, expenses and income', blocking: false, ok: true,
    detail: `${bills} bills and ${pays} payments dated ${date}. Confirm nothing is missing.`, missing: [],
  });

  return checks;
}

async function getOrCreate(db: D1Database, companyId: string, date: string) {
  const existing = await db.prepare(`SELECT * FROM daily_farm_closing WHERE company_id = ? AND closing_date = ?`).bind(companyId, date).first<Record<string, unknown>>();
  if (existing) return existing;
  const ts = now();
  await db
    .prepare(`INSERT OR IGNORE INTO daily_farm_closing (id, company_id, closing_date, status, created_at, updated_at) VALUES (?, ?, ?, 'open', ?, ?)`)
    .bind(generateId(), companyId, date, ts, ts)
    .run();
  return (await db.prepare(`SELECT * FROM daily_farm_closing WHERE company_id = ? AND closing_date = ?`).bind(companyId, date).first<Record<string, unknown>>())!;
}

async function persistChecks(db: D1Database, companyId: string, date: string, checks: Check[]) {
  const flag = (k: string) => (checks.find((c) => c.key === k)?.ok ? 1 : 0);
  const missing = checks.flatMap((c) => c.missing);
  await db
    .prepare(
      `UPDATE daily_farm_closing SET milk_complete = ?, feed_complete = ?, medicine_complete = ?, health_complete = ?,
         cleaning_complete = ?, dung_complete = ?, worker_complete = ?, stock_complete = ?, missing_items = ?, updated_at = ?
       WHERE company_id = ? AND closing_date = ? AND status != 'closed'`,
    )
    .bind(flag('milk'), flag('feed'), flag('medicine'), flag('health'), flag('cleaning'), flag('dung'), flag('worker'), flag('stock'),
      JSON.stringify(missing), now(), companyId, date)
    .run();
}

async function audit(db: D1Database, companyId: string, userId: string, recordId: string, step: string, oldData: unknown, newData: unknown) {
  // audit_logs.action only allows a fixed set; the closing step goes into new_data so nothing is lost.
  const action = step === 'close' ? 'POST' : 'UPDATE';
  newData = { step, ...(newData as object ?? {}) };
  await db
    .prepare(`INSERT INTO audit_logs (id, company_id, user_id, table_name, record_id, action, old_data, new_data, created_at) VALUES (?, ?, ?, 'daily_farm_closing', ?, ?, ?, ?, ?)`)
    .bind(generateId(), companyId, userId, recordId, action, JSON.stringify(oldData ?? null), JSON.stringify(newData ?? null), now())
    .run();
}

function dateOr400(c: any): string | null {
  const d = c.req.param('date') === 'current' ? today() : c.req.param('date');
  return DATE_RE.test(d) ? d : null;
}

// GET /closing/:date  (or /current) — live checklist plus stored record
closing.get('/:date', async (c) => {
  try {
    const user = c.get('user');
    const date = dateOr400(c);
    if (!date) return c.json({ success: false, error: 'Invalid date, use YYYY-MM-DD' }, 400);
    const db = c.env.DB;
    const record = await getOrCreate(db, user.company_id, date);
    const checks = await runChecks(db, user.company_id, date);
    if (record.status !== 'closed') await persistChecks(db, user.company_id, date, checks);
    const blockingFailed = checks.filter((k) => k.blocking && !k.ok);
    return c.json({
      success: true,
      data: {
        record: await db.prepare(`SELECT * FROM daily_farm_closing WHERE company_id = ? AND closing_date = ?`).bind(user.company_id, date).first(),
        checks,
        can_close: blockingFailed.length === 0,
        blocking_missing: blockingFailed.flatMap((k) => k.missing),
      },
    });
  } catch (err) {
    console.error('GET /closing error:', err);
    return c.json({ success: false, error: 'Failed to load daily closing' }, 500);
  }
});

const ReviewSchema = z.object({ notes: z.string().optional() });
const CloseSchema = z.object({ notes: z.string().optional(), override_reason: z.string().min(3).optional() });
const ReopenSchema = z.object({ reason: z.string().min(3, 'A reason is required to reopen a closed day') });

// POST /closing/:date/review — mark as reviewed (does not close)
closing.post('/:date/review', async (c) => {
  try {
    const user = c.get('user');
    const date = dateOr400(c);
    if (!date) return c.json({ success: false, error: 'Invalid date' }, 400);
    const body = ReviewSchema.safeParse(await c.req.json().catch(() => ({})));
    if (!body.success) return c.json({ success: false, error: body.error.issues[0].message }, 400);
    const db = c.env.DB;
    const rec = await getOrCreate(db, user.company_id, date);
    if (rec.status === 'closed') return c.json({ success: false, error: 'Day is already closed' }, 409);
    const ts = now();
    await db.prepare(`UPDATE daily_farm_closing SET status = 'reviewed', reviewed_by = ?, reviewed_at = ?, notes = COALESCE(?, notes), updated_at = ? WHERE id = ?`)
      .bind(user.id, ts, body.data.notes ?? null, ts, rec.id as string).run();
    await audit(db, user.company_id, user.id, rec.id as string, 'review', { status: rec.status }, { status: 'reviewed' });
    return c.json({ success: true });
  } catch (err) {
    console.error('POST /closing review error:', err);
    return c.json({ success: false, error: 'Failed to review day' }, 500);
  }
});

// POST /closing/:date/close — only when every blocking check passes, or with an explicit override reason
closing.post('/:date/close', async (c) => {
  try {
    const user = c.get('user');
    const date = dateOr400(c);
    if (!date) return c.json({ success: false, error: 'Invalid date' }, 400);
    const body = CloseSchema.safeParse(await c.req.json().catch(() => ({})));
    if (!body.success) return c.json({ success: false, error: body.error.issues[0].message }, 400);
    const db = c.env.DB;
    const rec = await getOrCreate(db, user.company_id, date);
    if (rec.status === 'closed') return c.json({ success: false, error: 'Day is already closed' }, 409);
    const checks = await runChecks(db, user.company_id, date);
    const failed = checks.filter((k) => k.blocking && !k.ok);
    if (failed.length > 0 && !body.data.override_reason) {
      return c.json({ success: false, error: 'Missing information must be entered, or an override reason given', missing: failed.flatMap((k) => k.missing) }, 422);
    }
    await persistChecks(db, user.company_id, date, checks);
    const ts = now();
    const notes = body.data.override_reason
      ? `${body.data.notes ?? ''}${body.data.notes ? '\n' : ''}CLOSED WITH OVERRIDE: ${body.data.override_reason}`
      : body.data.notes ?? null;
    await db.prepare(`UPDATE daily_farm_closing SET status = 'closed', closed_by = ?, closed_at = ?, notes = COALESCE(?, notes), updated_at = ? WHERE id = ?`)
      .bind(user.id, ts, notes, ts, rec.id as string).run();
    await audit(db, user.company_id, user.id, rec.id as string, 'close', { status: rec.status }, { status: 'closed', override: body.data.override_reason ?? null, missing: failed.flatMap((k) => k.missing) });
    return c.json({ success: true });
  } catch (err) {
    console.error('POST /closing close error:', err);
    return c.json({ success: false, error: 'Failed to close day' }, 500);
  }
});

// POST /closing/:date/reopen — owner/partner only, reason mandatory, fully audited
closing.post('/:date/reopen', async (c) => {
  try {
    const user = c.get('user');
    if (!['owner', 'partner'].includes(user.role)) return c.json({ success: false, error: 'Only an owner or partner can reopen a closed day' }, 403);
    const date = dateOr400(c);
    if (!date) return c.json({ success: false, error: 'Invalid date' }, 400);
    const body = ReopenSchema.safeParse(await c.req.json().catch(() => ({})));
    if (!body.success) return c.json({ success: false, error: body.error.issues[0].message }, 400);
    const db = c.env.DB;
    const rec = await getOrCreate(db, user.company_id, date);
    if (rec.status !== 'closed') return c.json({ success: false, error: 'Only a closed day can be reopened' }, 409);
    const ts = now();
    await db.prepare(`UPDATE daily_farm_closing SET status = 'reopened', reopened_by = ?, reopened_reason = ?, updated_at = ? WHERE id = ?`)
      .bind(user.id, body.data.reason, ts, rec.id as string).run();
    await audit(db, user.company_id, user.id, rec.id as string, 'reopen', { status: 'closed' }, { status: 'reopened', reason: body.data.reason });
    return c.json({ success: true });
  } catch (err) {
    console.error('POST /closing reopen error:', err);
    return c.json({ success: false, error: 'Failed to reopen day' }, 500);
  }
});

export default closing;
