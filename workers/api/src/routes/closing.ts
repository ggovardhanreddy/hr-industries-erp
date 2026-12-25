import { Hono } from 'hono';
import { z } from 'zod';
import { type Env, generateId, now, today } from '../lib/db';
import { authMiddleware } from '../middleware/auth';

const closing = new Hono<Env>();
closing.use('*', authMiddleware);

// ── Schemas ───────────────────────────────────────────────────────────────────

const ReviewSchema = z.object({
  notes: z.string().optional(),
  override: z.boolean().optional().default(false),
  override_reason: z.string().optional(),
});

const CloseSchema = z.object({
  notes: z.string().optional(),
});

const ReopenSchema = z.object({
  reason: z.string().min(1, 'Reason is required to reopen a closed day'),
});

// ── Helper: get or create closing record ─────────────────────────────────────

async function getOrCreateClosing(db: D1Database, companyId: string, date: string) {
  const existing = await db
    .prepare(`SELECT * FROM daily_closings WHERE company_id = ? AND closing_date = ?`)
    .bind(companyId, date)
    .first<any>();

  if (existing) return existing;

  const id = generateId();
  const ts = now();
  await db
    .prepare(
      `INSERT INTO daily_closings (id, company_id, closing_date, status, created_at, updated_at)
       VALUES (?, ?, ?, 'open', ?, ?)`,
    )
    .bind(id, companyId, date, ts, ts)
    .run();

  return { id, company_id: companyId, closing_date: date, status: 'open', created_at: ts, updated_at: ts };
}

// ── GET /current ─────────────────────────────────────────────────────────────

closing.get('/current', async (c) => {
  try {
    const user = c.get('user');
    const record = await getOrCreateClosing(c.env.DB, user.company_id, today());
    return c.json({ success: true, data: record });
  } catch (err: any) {
    return c.json({ success: false, error: err.message || 'Failed to get closing' }, 500);
  }
});

// ── GET /:date ────────────────────────────────────────────────────────────────

closing.get('/:date', async (c) => {
  try {
    const user = c.get('user');
    const dateParam = c.req.param('date');
    if (!/^\d{4}-\d{2}-\d{2}$/.test(dateParam)) {
      return c.json({ success: false, error: 'Invalid date format. Use YYYY-MM-DD' }, 400);
    }
    const record = await getOrCreateClosing(c.env.DB, user.company_id, dateParam);
    return c.json({ success: true, data: record });
  } catch (err: any) {
    return c.json({ success: false, error: err.message || 'Failed to get closing' }, 500);
  }
});

// ── POST /check/:date ─────────────────────────────────────────────────────────

closing.post('/check/:date', async (c) => {
  try {
    const user = c.get('user');
    const db = c.env.DB;
    const dateParam = c.req.param('date');
    if (!/^\d{4}-\d{2}-\d{2}$/.test(dateParam)) {
      return c.json({ success: false, error: 'Invalid date format' }, 400);
    }

    const missing_items: string[] = [];

    // 1. Milk
    const activeCowsResult = await db
      .prepare(`SELECT COUNT(*) as cnt FROM cows WHERE company_id = ? AND status = 'active' AND deleted_at IS NULL`)
      .bind(user.company_id).first<any>();
    const activeCowCount = activeCowsResult?.cnt ?? 0;

    const milkRecordedResult = await db
      .prepare(`SELECT COUNT(DISTINCT cow_id) as cnt FROM milk_records WHERE company_id = ? AND collection_date = ?`)
      .bind(user.company_id, dateParam).first<any>();
    const milkRecorded = milkRecordedResult?.cnt ?? 0;
    const milkComplete = activeCowCount > 0 && milkRecorded >= activeCowCount;
    if (!milkComplete) missing_items.push(`Milk entries: ${milkRecorded}/${activeCowCount} cows recorded`);

    // 2. Feed
    const feedResult = await db
      .prepare(`SELECT COUNT(*) as cnt, COALESCE(SUM(quantity), 0) as total_kg FROM feed_distributions WHERE company_id = ? AND distribution_date = ?`)
      .bind(user.company_id, dateParam).first<any>();
    const feedCount = feedResult?.cnt ?? 0;
    const feedKg = feedResult?.total_kg ?? 0;
    const feedComplete = feedCount > 0;
    if (!feedComplete) missing_items.push('Feed distribution: no records for today');

    // 3. Medicine
    const medicinePendingResult = await db
      .prepare(`SELECT COUNT(*) as cnt FROM medicine_schedules WHERE company_id = ? AND scheduled_date = ? AND status = 'pending'`)
      .bind(user.company_id, dateParam).first<any>();
    const medicinePending = medicinePendingResult?.cnt ?? 0;

    const medicineTotalResult = await db
      .prepare(`SELECT COUNT(*) as total,
                SUM(CASE WHEN status = 'given' THEN 1 ELSE 0 END) as given_cnt,
                SUM(CASE WHEN status = 'missed' THEN 1 ELSE 0 END) as missed_cnt,
                SUM(CASE WHEN status = 'skipped' THEN 1 ELSE 0 END) as skipped_cnt
         FROM medicine_schedules WHERE company_id = ? AND scheduled_date = ?`)
      .bind(user.company_id, dateParam).first<any>();
    const medicineTotal = medicineTotalResult?.total ?? 0;
    const medicineGiven = medicineTotalResult?.given_cnt ?? 0;
    const medicineMissed = medicineTotalResult?.missed_cnt ?? 0;
    const medicineSkipped = medicineTotalResult?.skipped_cnt ?? 0;
    const medicineComplete = medicinePending === 0;
    if (!medicineComplete && medicineTotal > 0) missing_items.push(`Medicine: ${medicinePending} pending dose(s) unresolved`);

    // 4. Cleaning
    const cleaningResult = await db
      .prepare(`SELECT COUNT(*) as cnt FROM cleaning_logs WHERE company_id = ? AND log_date = ?`)
      .bind(user.company_id, dateParam).first<any>();
    const cleaningCount = cleaningResult?.cnt ?? 0;
    const cleaningComplete = cleaningCount > 0;
    if (!cleaningComplete) missing_items.push('Cleaning: no cleaning logs recorded today');

    // 5. Dung (optional)
    const dungResult = await db
      .prepare(`SELECT COUNT(*) as cnt, COALESCE(SUM(quantity), 0) as total_kg FROM dung_collections WHERE company_id = ? AND collection_date = ?`)
      .bind(user.company_id, dateParam).first<any>();
    const dungCount = dungResult?.cnt ?? 0;
    const dungKg = dungResult?.total_kg ?? 0;

    const all_complete = missing_items.length === 0;
    const checkTs = now();
    await db
      .prepare(`UPDATE daily_closings SET last_check_at = ?, check_result = ?, updated_at = ? WHERE company_id = ? AND closing_date = ?`)
      .bind(checkTs, JSON.stringify({ missing_items, all_complete }), checkTs, user.company_id, dateParam)
      .run();

    return c.json({
      success: true,
      data: {
        date: dateParam, all_complete, missing_items,
        details: {
          milk: { complete: milkComplete, recorded: milkRecorded, total: activeCowCount },
          feed: { complete: feedComplete, distributions: feedCount, total_kg: feedKg },
          medicine: { complete: medicineComplete, total: medicineTotal, given: medicineGiven, missed: medicineMissed, skipped: medicineSkipped, pending: medicinePending },
          cleaning: { complete: cleaningComplete, count: cleaningCount },
          dung: { complete: true, count: dungCount, total_kg: dungKg },
        },
      },
    });
  } catch (err: any) {
    console.error('closing /check error:', err);
    return c.json({ success: false, error: err.message || 'Check failed' }, 500);
  }
});

// ── PATCH /:date/review ───────────────────────────────────────────────────────

closing.patch('/:date/review', async (c) => {
  try {
    const user = c.get('user');
    const db = c.env.DB;
    const dateParam = c.req.param('date');
    if (!/^\d{4}-\d{2}-\d{2}$/.test(dateParam)) return c.json({ success: false, error: 'Invalid date format' }, 400);

    const body = await c.req.json().catch(() => ({}));
    const parsed = ReviewSchema.safeParse(body);
    if (!parsed.success) return c.json({ success: false, error: parsed.error.issues[0]?.message }, 400);
    const { notes, override, override_reason } = parsed.data;

    const record = await db.prepare(`SELECT * FROM daily_closings WHERE company_id = ? AND closing_date = ?`).bind(user.company_id, dateParam).first<any>();
    if (!record) return c.json({ success: false, error: 'Closing record not found. Run check first.' }, 404);
    if (record.status === 'closed') return c.json({ success: false, error: 'Day is already closed. Reopen first.' }, 400);

    if (!override) {
      const checkResult = record.check_result ? JSON.parse(record.check_result) : null;
      if (!checkResult || !checkResult.all_complete) {
        return c.json({ success: false, error: 'Not all checks are complete. Run check first or provide override.', missing_items: checkResult?.missing_items ?? [] }, 422);
      }
    }

    const ts = now();
    await db.prepare(`UPDATE daily_closings SET status = 'reviewed', reviewed_by = ?, reviewed_at = ?, review_notes = ?, override_used = ?, override_reason = ?, updated_at = ? WHERE company_id = ? AND closing_date = ?`)
      .bind(user.id, ts, notes ?? null, override ? 1 : 0, override_reason ?? null, ts, user.company_id, dateParam).run();

    const updated = await db.prepare(`SELECT * FROM daily_closings WHERE company_id = ? AND closing_date = ?`).bind(user.company_id, dateParam).first();
    return c.json({ success: true, data: updated });
  } catch (err: any) {
    return c.json({ success: false, error: err.message || 'Review failed' }, 500);
  }
});

// ── PATCH /:date/close ────────────────────────────────────────────────────────

closing.patch('/:date/close', async (c) => {
  try {
    const user = c.get('user');
    const db = c.env.DB;
    const dateParam = c.req.param('date');
    if (!/^\d{4}-\d{2}-\d{2}$/.test(dateParam)) return c.json({ success: false, error: 'Invalid date format' }, 400);

    const body = await c.req.json().catch(() => ({}));
    const { notes } = CloseSchema.parse(body);

    const record = await db.prepare(`SELECT * FROM daily_closings WHERE company_id = ? AND closing_date = ?`).bind(user.company_id, dateParam).first<any>();
    if (!record) return c.json({ success: false, error: 'Closing record not found.' }, 404);
    if (record.status !== 'reviewed') return c.json({ success: false, error: 'Day must be reviewed before closing.' }, 400);

    const ts = now();
    await db.prepare(`UPDATE daily_closings SET status = 'closed', closed_by = ?, closed_at = ?, close_notes = ?, updated_at = ? WHERE company_id = ? AND closing_date = ?`)
      .bind(user.id, ts, notes ?? null, ts, user.company_id, dateParam).run();

    const updated = await db.prepare(`SELECT * FROM daily_closings WHERE company_id = ? AND closing_date = ?`).bind(user.company_id, dateParam).first();
    return c.json({ success: true, data: updated });
  } catch (err: any) {
    return c.json({ success: false, error: err.message || 'Close failed' }, 500);
  }
});

// ── PATCH /:date/reopen ───────────────────────────────────────────────────────

closing.patch('/:date/reopen', async (c) => {
  try {
    const user = c.get('user');
    const db = c.env.DB;
    const dateParam = c.req.param('date');
    if (!/^\d{4}-\d{2}-\d{2}$/.test(dateParam)) return c.json({ success: false, error: 'Invalid date format' }, 400);

    const body = await c.req.json().catch(() => ({}));
    const parsed = ReopenSchema.safeParse(body);
    if (!parsed.success) return c.json({ success: false, error: parsed.error.issues[0]?.message }, 400);
    const { reason } = parsed.data;

    const record = await db.prepare(`SELECT * FROM daily_closings WHERE company_id = ? AND closing_date = ?`).bind(user.company_id, dateParam).first<any>();
    if (!record) return c.json({ success: false, error: 'Closing record not found.' }, 404);
    if (record.status !== 'closed') return c.json({ success: false, error: 'Day is not closed. Nothing to reopen.' }, 400);

    const ts = now();
    await db.prepare(`UPDATE daily_closings SET status = 'open', reopened_by = ?, reopened_at = ?, reopen_reason = ?, updated_at = ? WHERE company_id = ? AND closing_date = ?`)
      .bind(user.id, ts, reason, ts, user.company_id, dateParam).run();

    const auditId = generateId();
    await db.prepare(`INSERT INTO audit_logs (id, company_id, user_id, action, entity_type, entity_id, metadata, created_at) VALUES (?, ?, ?, 'reopen_closing', 'daily_closing', ?, ?, ?)`)
      .bind(auditId, user.company_id, user.id, record.id, JSON.stringify({ reason, date: dateParam }), ts).run().catch(() => {});

    const updated = await db.prepare(`SELECT * FROM daily_closings WHERE company_id = ? AND closing_date = ?`).bind(user.company_id, dateParam).first();
    return c.json({ success: true, data: updated });
  } catch (err: any) {
    return c.json({ success: false, error: err.message || 'Reopen failed' }, 500);
  }
});

export default closing;
