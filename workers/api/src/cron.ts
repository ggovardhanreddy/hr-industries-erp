// Cloudflare Workers Cron handler for scheduled reminders.
// Trigger: every 15 minutes (see wrangler.toml [triggers] crons).
// All operations are idempotent via INSERT OR IGNORE + idempotency_key.

import { type Env, generateId, now, today } from './lib/db';

/** Nightly verified snapshot (about 01:30 IST). Skipped when a verified one already exists from the last 20 hours. */
async function nightlyBackup(env: Env['Bindings']) {
  const d = new Date();
  if (d.getUTCHours() !== 20 || d.getUTCMinutes() >= 15) return;
  const cos = await env.DB.prepare(`SELECT id FROM companies`).all<{ id: string }>();
  for (const { id } of cos.results) {
    const recent = await env.DB.prepare(`SELECT 1 AS x FROM backup_log WHERE company_id = ? AND status = 'verified' AND created_at > datetime('now','-20 hours')`).bind(id).first();
    if (!recent) { const { createBackup } = await import('./routes/backup'); await createBackup(env, id, null); }
  }
}

export async function handleCron(_event: ScheduledEvent, env: Env['Bindings'], _ctx: ExecutionContext): Promise<void> {
  await nightlyBackup(env).catch((e) => console.error('nightly backup failed', e));
  const db = env.DB;
  const currentTime = now();
  const todayStr = today();
  console.log(`[cron] Starting cron run at ${currentTime}`);
  await Promise.allSettled([
    generateTodaysDoseReminders(db, todayStr, currentTime),
    markOverdueDoses(db, todayStr, currentTime),
    createLowStockAlerts(db, currentTime, todayStr),
    createExpiryAlerts(db, currentTime, todayStr),
    createFollowUpReminders(db, currentTime),
  ]);
  console.log(`[cron] Finished cron run at ${now()}`);
}

async function generateTodaysDoseReminders(db: D1Database, todayStr: string, currentTime: string): Promise<void> {
  try {
    const doses = await db.prepare(
      `SELECT dl.id, dl.scheduled_date, dl.scheduled_time, ms.dose_amount, ms.dose_unit, dl.company_id, ms.entity_type, ms.entity_id, mi.name AS medicine_name
       FROM medicine_dose_log dl
       JOIN medicine_schedules ms ON ms.id = dl.schedule_id
       JOIN medicine_items mi ON mi.id = dl.medicine_id
       WHERE dl.scheduled_date = ? AND dl.status = 'pending'
         AND NOT EXISTS (SELECT 1 FROM notification_events ne WHERE ne.idempotency_key = 'dose_' || dl.id)`
    ).bind(todayStr).all<Record<string, unknown>>();
    const inserts: D1PreparedStatement[] = [];
    for (const dose of doses.results) {
      const key = `dose_${dose.id as string}`;
      inserts.push(db.prepare(`INSERT OR IGNORE INTO notification_events (id, company_id, event_type, entity_type, entity_id, title, body, priority, scheduled_for, reference_id, reference_type, idempotency_key, status, created_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?)`)
        .bind(generateId(), dose.company_id as string, 'medicine_due', dose.entity_type as string, dose.entity_id as string,
          `Medicine Due: ${dose.medicine_name as string}`,
          `Dose at ${dose.scheduled_time as string}. Amount: ${dose.dose_amount ?? '?'} ${dose.dose_unit ?? 'units'}.`,
          'normal', `${dose.scheduled_date as string}T${dose.scheduled_time as string}:00`,
          dose.id as string, 'medicine_dose_log', key, 'pending', currentTime));
    }
    for (let i = 0; i < inserts.length; i += 100) await db.batch(inserts.slice(i, i + 100));
    console.log(`[cron] dose reminders: ${inserts.length}`);
  } catch (err) { console.error('[cron] generateTodaysDoseReminders error:', err); }
}

async function markOverdueDoses(db: D1Database, todayStr: string, currentTime: string): Promise<void> {
  try {
    await db.prepare(`UPDATE medicine_dose_log SET status = 'missed', updated_at = ? WHERE status = 'pending' AND scheduled_date < ?`).bind(currentTime, todayStr).run();
    await db.prepare(`UPDATE medicine_schedules SET doses_missed = (SELECT COUNT(*) FROM medicine_dose_log WHERE schedule_id = medicine_schedules.id AND status = 'missed'), updated_at = ? WHERE status = 'active'`).bind(currentTime).run();
  } catch (err) { console.error('[cron] markOverdueDoses error:', err); }
}

async function createLowStockAlerts(db: D1Database, currentTime: string, todayStr: string): Promise<void> {
  try {
    const lowStock = await db.prepare(`SELECT * FROM medicine_items WHERE current_stock <= reorder_level AND is_active = 1 AND NOT EXISTS (SELECT 1 FROM notification_events WHERE idempotency_key = 'low_stock_med_' || medicine_items.id || '_' || ?)`).bind(todayStr).all<Record<string, unknown>>();
    const inserts: D1PreparedStatement[] = [];
    for (const med of lowStock.results) {
      inserts.push(db.prepare(`INSERT OR IGNORE INTO notification_events (id, company_id, event_type, entity_type, entity_id, title, body, priority, scheduled_for, idempotency_key, status, created_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)`)
        .bind(generateId(), med.company_id as string, 'medicine_low_stock', 'medicine', med.id as string,
          `Low Stock: ${med.name as string}`, `Only ${med.current_stock} ${med.unit as string} remaining (reorder at ${med.reorder_level}).`,
          'high', currentTime, `low_stock_med_${med.id as string}_${todayStr}`, 'pending', currentTime));
    }
    for (let i = 0; i < inserts.length; i += 100) await db.batch(inserts.slice(i, i + 100));
    console.log(`[cron] low stock alerts: ${inserts.length}`);
  } catch (err) { console.error('[cron] createLowStockAlerts error:', err); }
}

async function createExpiryAlerts(db: D1Database, currentTime: string, todayStr: string): Promise<void> {
  try {
    const expiring = await db.prepare(
      `SELECT mb.*, mi.name AS medicine_name, mi.company_id FROM medicine_batches mb JOIN medicine_items mi ON mi.id = mb.medicine_id
       WHERE mb.expiry_date IS NOT NULL AND mb.expiry_date <= date('now', '+30 days') AND mb.remaining_qty > 0
         AND NOT EXISTS (SELECT 1 FROM notification_events WHERE idempotency_key = 'expiry_' || mb.id || '_' || ?)`
    ).bind(todayStr).all<Record<string, unknown>>();
    const inserts: D1PreparedStatement[] = [];
    for (const batch of expiring.results) {
      inserts.push(db.prepare(`INSERT OR IGNORE INTO notification_events (id, company_id, event_type, entity_type, entity_id, title, body, priority, scheduled_for, idempotency_key, status, created_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)`)
        .bind(generateId(), batch.company_id as string, 'medicine_expiry', 'medicine_batch', batch.id as string,
          `Expiry Alert: ${batch.medicine_name as string}`,
          `Batch ${(batch.batch_number as string) || 'unknown'} expires on ${batch.expiry_date as string}. ${batch.remaining_qty} units remaining.`,
          'high', currentTime, `expiry_${batch.id as string}_${todayStr}`, 'pending', currentTime));
    }
    for (let i = 0; i < inserts.length; i += 100) await db.batch(inserts.slice(i, i + 100));
    console.log(`[cron] expiry alerts: ${inserts.length}`);
  } catch (err) { console.error('[cron] createExpiryAlerts error:', err); }
}

async function createFollowUpReminders(db: D1Database, currentTime: string): Promise<void> {
  try {
    const tomorrow = new Date(); tomorrow.setDate(tomorrow.getDate() + 1);
    const tomorrowStr = tomorrow.toISOString().slice(0, 10);
    const followUps = await db.prepare(
      `SELECT ho.*, CASE ho.entity_type WHEN 'cow' THEN (SELECT name FROM cows WHERE id = ho.entity_id) WHEN 'calf' THEN (SELECT name FROM calves WHERE id = ho.entity_id) END AS entity_name
       FROM health_observations ho
       WHERE ho.follow_up_date = ? AND ho.recovery_status NOT IN ('recovered')
         AND NOT EXISTS (SELECT 1 FROM notification_events WHERE idempotency_key = 'followup_' || ho.id)`
    ).bind(tomorrowStr).all<Record<string, unknown>>();
    const inserts: D1PreparedStatement[] = [];
    for (const obs of followUps.results) {
      const entityName = (obs.entity_name as string | null) ?? (obs.entity_id as string);
      inserts.push(db.prepare(`INSERT OR IGNORE INTO notification_events (id, company_id, event_type, entity_type, entity_id, entity_label, title, body, priority, scheduled_for, reference_id, reference_type, idempotency_key, status, created_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`)
        .bind(generateId(), obs.company_id as string, 'vet_followup', obs.entity_type as string, obs.entity_id as string, entityName,
          `Follow-up Due: ${entityName}`, `Health follow-up for ${obs.symptom as string} from ${obs.observation_date as string}.`,
          'high', `${tomorrowStr}T08:00:00`, obs.id as string, 'health_observation',
          `followup_${obs.id as string}`, 'pending', currentTime));
    }
    for (let i = 0; i < inserts.length; i += 100) await db.batch(inserts.slice(i, i + 100));
    console.log(`[cron] follow-up reminders: ${inserts.length}`);
  } catch (err) { console.error('[cron] createFollowUpReminders error:', err); }
}
