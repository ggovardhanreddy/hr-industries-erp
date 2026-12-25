import { Hono } from 'hono';
import { z } from 'zod';
import { type Env, generateId, now, today } from '../lib/db';
import { authMiddleware } from '../middleware/auth';

const health = new Hono<Env>();
health.use('*', authMiddleware);

// ── Zod Schemas ────────────────────────────────────────────────────────────────

const ObservationSchema = z.object({
  entity_type: z.enum(['cow', 'calf']),
  entity_id: z.string(),
  observation_date: z.string(),
  observation_time: z.string().optional(),
  symptom: z.enum([
    'cough', 'nasal_discharge', 'fever', 'reduced_appetite',
    'reduced_milk', 'weakness', 'dullness', 'diarrhoea', 'abnormal_behaviour',
    'breathing_difficulty', 'wound', 'swelling', 'limping', 'eye_discharge',
    'udder_issue', 'skin_issue', 'other',
  ]),
  symptom_label: z.string().optional(),
  severity: z.enum(['mild', 'moderate', 'severe', 'critical']),
  duration_hours: z.number().optional(),
  temperature_c: z.number().optional(),
  measurements: z.record(z.unknown()).optional(),
  attachments: z.array(z.object({
    type: z.string(),
    url: z.string(),
    notes: z.string().optional(),
  })).optional(),
  reported_by: z.string().optional(),
  requires_vet: z.boolean().optional().default(false),
  health_record_id: z.string().optional(),
  recovery_status: z.enum(['ongoing', 'improving', 'recovered', 'worsened', 'unknown']).optional(),
  follow_up_date: z.string().optional(),
  notes: z.string().optional(),
});

// ── Health Observations ────────────────────────────────────────────────────────

health.get('/observations', async (c) => {
  try {
    const user = c.get('user');
    const db = c.env.DB;
    const { entity_type, entity_id, symptom, severity, date_from, date_to, requires_vet } = c.req.query();

    let query = `SELECT * FROM health_observations WHERE company_id = ?`;
    const binds: unknown[] = [user.company_id];

    if (entity_type) { query += ` AND entity_type = ?`; binds.push(entity_type); }
    if (entity_id)   { query += ` AND entity_id = ?`;   binds.push(entity_id); }
    if (symptom)     { query += ` AND symptom = ?`;      binds.push(symptom); }
    if (severity)    { query += ` AND severity = ?`;     binds.push(severity); }
    if (date_from)   { query += ` AND observation_date >= ?`; binds.push(date_from); }
    if (date_to)     { query += ` AND observation_date <= ?`; binds.push(date_to); }
    if (requires_vet === 'true')  { query += ` AND requires_vet = 1`; }
    if (requires_vet === 'false') { query += ` AND requires_vet = 0`; }

    query += ` ORDER BY observation_date DESC, observation_time DESC`;

    const rows = await db.prepare(query).bind(...binds).all<Record<string, unknown>>();
    return c.json({ success: true, data: rows.results, count: rows.results.length });
  } catch (err) {
    console.error('GET /health/observations error:', err);
    return c.json({ success: false, error: 'Failed to fetch observations' }, 500);
  }
});

health.post('/observations', async (c) => {
  try {
    const user = c.get('user');
    const db = c.env.DB;
    const body = await c.req.json();
    const parsed = ObservationSchema.safeParse(body);
    if (!parsed.success) return c.json({ success: false, error: parsed.error.flatten() }, 400);

    const d = parsed.data;
    const id = generateId();
    const ts = now();
    const entity_type = d.entity_type;
    const entity_id = d.entity_id;
    const observation_date = d.observation_date;

    // Resolve entity label for notifications
    let entity_label = entity_id;
    if (entity_type === 'cow') {
      const cow = await db
        .prepare(`SELECT name, cow_id FROM cows WHERE id = ? AND company_id = ?`)
        .bind(entity_id, user.company_id)
        .first<{ name: string | null; cow_id: string }>();
      if (cow) entity_label = cow.name ?? cow.cow_id;
    } else {
      const calf = await db
        .prepare(`SELECT name, calf_id FROM calves WHERE id = ? AND company_id = ?`)
        .bind(entity_id, user.company_id)
        .first<{ name: string | null; calf_id: string }>();
      if (calf) entity_label = calf.name ?? calf.calf_id;
    }

    await db
      .prepare(
        `INSERT INTO health_observations
           (id, company_id, entity_type, entity_id, observation_date, observation_time,
            symptom, symptom_label, severity, duration_hours, temperature_c,
            measurements, attachments, reported_by, requires_vet, vet_notified,
            health_record_id, recovery_status, follow_up_date, notes, created_at, updated_at)
         VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
      )
      .bind(
        id, user.company_id, entity_type, entity_id, observation_date,
        d.observation_time ?? null, d.symptom, d.symptom_label ?? null, d.severity,
        d.duration_hours ?? null, d.temperature_c ?? null,
        d.measurements ? JSON.stringify(d.measurements) : null,
        d.attachments ? JSON.stringify(d.attachments) : null,
        d.reported_by ?? user.id, d.requires_vet ? 1 : 0, 0,
        d.health_record_id ?? null,
        d.recovery_status ?? 'ongoing',
        d.follow_up_date ?? null, d.notes ?? null, ts, ts,
      )
      .run();

    // Auto-create urgent notification for critical severity or vet required
    if (d.severity === 'critical' || d.requires_vet) {
      const notifId = generateId();
      const key = `health_urgent_${entity_type}_${entity_id}_${observation_date}_${d.symptom}`;
      await db
        .prepare(
          `INSERT OR IGNORE INTO notification_events
             (id, company_id, event_type, entity_type, entity_id, entity_label,
              title, body, priority, scheduled_for, idempotency_key, status, created_at)
           VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)`,
        )
        .bind(
          notifId, user.company_id, 'health_alert_urgent',
          entity_type, entity_id, entity_label,
          `⚠️ Urgent: ${d.symptom} in ${entity_label}`,
          `Severity: ${d.severity}. Contact veterinarian immediately.`,
          'urgent', ts, key, 'pending', ts,
        )
        .run();
    }

    const row = await db
      .prepare(`SELECT * FROM health_observations WHERE id = ?`)
      .bind(id)
      .first();
    return c.json({ success: true, data: row }, 201);
  } catch (err) {
    console.error('POST /health/observations error:', err);
    return c.json({ success: false, error: 'Failed to create observation' }, 500);
  }
});

health.get('/observations/:id', async (c) => {
  try {
    const user = c.get('user');
    const db = c.env.DB;
    const row = await db
      .prepare(`SELECT * FROM health_observations WHERE id = ? AND company_id = ?`)
      .bind(c.req.param('id'), user.company_id)
      .first();
    if (!row) return c.json({ success: false, error: 'Observation not found' }, 404);
    return c.json({ success: true, data: row });
  } catch (err) {
    return c.json({ success: false, error: 'Failed to fetch observation' }, 500);
  }
});

health.patch('/observations/:id', async (c) => {
  try {
    const user = c.get('user');
    const db = c.env.DB;
    const id = c.req.param('id');
    const body = await c.req.json();

    const UpdateSchema = z.object({
      recovery_status: z.enum(['ongoing', 'improving', 'recovered', 'worsened', 'unknown']).optional(),
      follow_up_date: z.string().optional(),
      vet_notified: z.boolean().optional(),
      notes: z.string().optional(),
    });
    const parsed = UpdateSchema.safeParse(body);
    if (!parsed.success) return c.json({ success: false, error: parsed.error.flatten() }, 400);

    const d = parsed.data;
    const ts = now();
    const fields: string[] = [];
    const vals: unknown[] = [];

    if (d.recovery_status !== undefined) { fields.push('recovery_status = ?'); vals.push(d.recovery_status); }
    if (d.follow_up_date  !== undefined) { fields.push('follow_up_date = ?');  vals.push(d.follow_up_date); }
    if (d.vet_notified    !== undefined) { fields.push('vet_notified = ?');     vals.push(d.vet_notified ? 1 : 0); }
    if (d.notes           !== undefined) { fields.push('notes = ?');            vals.push(d.notes); }

    if (fields.length === 0) return c.json({ success: false, error: 'No fields to update' }, 400);

    fields.push('updated_at = ?');
    vals.push(ts, id, user.company_id);

    await db
      .prepare(`UPDATE health_observations SET ${fields.join(', ')} WHERE id = ? AND company_id = ?`)
      .bind(...vals)
      .run();

    const row = await db
      .prepare(`SELECT * FROM health_observations WHERE id = ?`)
      .bind(id)
      .first();
    return c.json({ success: true, data: row });
  } catch (err) {
    return c.json({ success: false, error: 'Failed to update observation' }, 500);
  }
});

// ── Health Dashboard ───────────────────────────────────────────────────────────

health.get('/dashboard', async (c) => {
  try {
    const user = c.get('user');
    const db = c.env.DB;
    const dateStr = today();
    const currentTime = now();
    // ±30 min window for "due now"
    const nowDate = new Date();
    const minus30 = new Date(nowDate.getTime() - 30 * 60 * 1000)
      .toISOString().slice(11, 16);
    const plus30 = new Date(nowDate.getTime() + 30 * 60 * 1000)
      .toISOString().slice(11, 16);

    const [
      cowsObsToday,
      cowsAwaitingVet,
      medicinesDueNow,
      medicinesDueToday,
      missedAdmins,
      upcomingVaccinations,
      upcomingFollowups,
      activeTreatments,
      criticalObs,
      calfAlerts,
    ] = await db.batch<Record<string, unknown>>([
      // cows_with_observations_today
      db.prepare(
        `SELECT COUNT(DISTINCT entity_id) AS count
         FROM health_observations
         WHERE company_id = ? AND entity_type = 'cow' AND observation_date = ?`,
      ).bind(user.company_id, dateStr),

      // cows_awaiting_vet
      db.prepare(
        `SELECT COUNT(*) AS count
         FROM health_observations
         WHERE company_id = ? AND requires_vet = 1 AND vet_notified = 0`,
      ).bind(user.company_id),

      // medicines_due_now (±30 min)
      db.prepare(
        `SELECT dl.*, ms.entity_type, ms.entity_id, mi.name AS medicine_name,
                mi.unit, dl.dose_amount, dl.dose_unit
         FROM medicine_dose_log dl
         JOIN medicine_schedules ms ON ms.id = dl.schedule_id
         JOIN medicine_items mi ON mi.id = dl.medicine_id
         WHERE dl.company_id = ?
           AND dl.status = 'pending'
           AND dl.scheduled_date = ?
           AND dl.scheduled_time >= ?
           AND dl.scheduled_time <= ?`,
      ).bind(user.company_id, dateStr, minus30, plus30),

      // medicines_due_today
      db.prepare(
        `SELECT dl.*, ms.entity_type, ms.entity_id, mi.name AS medicine_name, mi.unit
         FROM medicine_dose_log dl
         JOIN medicine_schedules ms ON ms.id = dl.schedule_id
         JOIN medicine_items mi ON mi.id = dl.medicine_id
         WHERE dl.company_id = ?
           AND dl.status = 'pending'
           AND dl.scheduled_date = ?`,
      ).bind(user.company_id, dateStr),

      // missed_administrations (last 7 days)
      db.prepare(
        `SELECT dl.*, ms.entity_type, ms.entity_id, mi.name AS medicine_name
         FROM medicine_dose_log dl
         JOIN medicine_schedules ms ON ms.id = dl.schedule_id
         JOIN medicine_items mi ON mi.id = dl.medicine_id
         WHERE dl.company_id = ?
           AND dl.status = 'missed'
           AND dl.scheduled_date >= date('now', '-7 days')
         ORDER BY dl.scheduled_date DESC`,
      ).bind(user.company_id),

      // upcoming_vaccinations (next_visit_date within 14 days)
      db.prepare(
        `SELECT * FROM cow_health_records
         WHERE company_id = ?
           AND record_type = 'vaccination'
           AND next_visit_date IS NOT NULL
           AND next_visit_date >= ?
           AND next_visit_date <= date('now', '+14 days')
         ORDER BY next_visit_date ASC`,
      ).bind(user.company_id, dateStr),

      // upcoming_followups (follow_up_date within 7 days)
      db.prepare(
        `SELECT * FROM health_observations
         WHERE company_id = ?
           AND follow_up_date IS NOT NULL
           AND follow_up_date >= ?
           AND follow_up_date <= date('now', '+7 days')
           AND recovery_status NOT IN ('recovered')
         ORDER BY follow_up_date ASC`,
      ).bind(user.company_id, dateStr),

      // active_treatments
      db.prepare(
        `SELECT ms.*, mi.name AS medicine_name, mi.unit
         FROM medicine_schedules ms
         JOIN medicine_items mi ON mi.id = ms.medicine_id
         WHERE ms.company_id = ? AND ms.status = 'active'
         ORDER BY ms.start_date DESC`,
      ).bind(user.company_id),

      // critical_observations today
      db.prepare(
        `SELECT * FROM health_observations
         WHERE company_id = ?
           AND severity = 'critical'
           AND observation_date = ?
         ORDER BY observation_date DESC`,
      ).bind(user.company_id, dateStr),

      // calf_alerts (calves with severity >= moderate today)
      db.prepare(
        `SELECT * FROM health_observations
         WHERE company_id = ?
           AND entity_type = 'calf'
           AND observation_date = ?
           AND severity IN ('moderate', 'severe', 'critical')
         ORDER BY severity DESC`,
      ).bind(user.company_id, dateStr),
    ]);

    return c.json({
      success: true,
      data: {
        cows_with_observations_today: (cowsObsToday.results[0]?.count as number) ?? 0,
        cows_awaiting_vet: (cowsAwaitingVet.results[0]?.count as number) ?? 0,
        medicines_due_now: medicinesDueNow.results,
        medicines_due_today: medicinesDueToday.results,
        missed_administrations: missedAdmins.results,
        upcoming_vaccinations: upcomingVaccinations.results,
        upcoming_followups: upcomingFollowups.results,
        active_treatments: activeTreatments.results,
        critical_observations: criticalObs.results,
        calf_alerts: calfAlerts.results,
      },
      generated_at: currentTime,
    });
  } catch (err) {
    console.error('GET /health/dashboard error:', err);
    return c.json({ success: false, error: 'Failed to fetch health dashboard' }, 500);
  }
});

// ── Entity Timelines ───────────────────────────────────────────────────────────

health.get('/cow/:cowId/timeline', async (c) => {
  try {
    const user = c.get('user');
    const db = c.env.DB;
    const cowId = c.req.param('cowId');

    // Verify cow belongs to company
    const cow = await db
      .prepare(`SELECT id, name, cow_id FROM cows WHERE id = ? AND company_id = ? AND deleted_at IS NULL`)
      .bind(cowId, user.company_id)
      .first<{ id: string; name: string | null; cow_id: string }>();
    if (!cow) return c.json({ success: false, error: 'Cow not found' }, 404);

    const [observations, healthRecords, breedingRecords, milkAnomalies] = await db.batch<
      Record<string, unknown>
    >([
      db.prepare(
        `SELECT *, 'health_observation' AS timeline_type FROM health_observations
         WHERE company_id = ? AND entity_type = 'cow' AND entity_id = ?
         ORDER BY observation_date DESC, observation_time DESC`,
      ).bind(user.company_id, cowId),

      db.prepare(
        `SELECT *, 'health_record' AS timeline_type FROM cow_health_records
         WHERE company_id = ? AND cow_id = ?
         ORDER BY record_date DESC`,
      ).bind(user.company_id, cowId),

      db.prepare(
        `SELECT *, 'breeding_record' AS timeline_type FROM cow_breeding_records
         WHERE company_id = ? AND cow_id = ?
         ORDER BY event_date DESC`,
      ).bind(user.company_id, cowId),

      // Milk anomalies: days where milk was < 50% of recent average (simple proxy: rejected_qty > 0)
      db.prepare(
        `SELECT *, 'milk_anomaly' AS timeline_type FROM milk_records
         WHERE company_id = ? AND cow_id = ? AND rejected_qty > 0
         ORDER BY collection_date DESC LIMIT 30`,
      ).bind(user.company_id, cowId),
    ]);

    // Merge and sort all events by date descending
    const timeline = [
      ...observations.results.map((r) => ({ ...r, event_date: r.observation_date })),
      ...healthRecords.results.map((r) => ({ ...r, event_date: r.record_date })),
      ...breedingRecords.results.map((r) => ({ ...r, event_date: r.event_date })),
      ...milkAnomalies.results.map((r) => ({ ...r, event_date: r.collection_date })),
    ].sort((a, b) => {
      const da = String(a.event_date ?? '');
      const db_ = String(b.event_date ?? '');
      return da < db_ ? 1 : da > db_ ? -1 : 0;
    });

    return c.json({
      success: true,
      cow: { id: cow.id, name: cow.name, cow_id: cow.cow_id },
      timeline,
      count: timeline.length,
    });
  } catch (err) {
    console.error('GET /health/cow/:cowId/timeline error:', err);
    return c.json({ success: false, error: 'Failed to fetch cow timeline' }, 500);
  }
});

health.get('/calf/:calfId/timeline', async (c) => {
  try {
    const user = c.get('user');
    const db = c.env.DB;
    const calfId = c.req.param('calfId');

    const calf = await db
      .prepare(`SELECT id, name, calf_id FROM calves WHERE id = ? AND company_id = ?`)
      .bind(calfId, user.company_id)
      .first<{ id: string; name: string | null; calf_id: string }>();
    if (!calf) return c.json({ success: false, error: 'Calf not found' }, 404);

    const [observations, healthRecords] = await db.batch<Record<string, unknown>>([
      db.prepare(
        `SELECT *, 'health_observation' AS timeline_type FROM health_observations
         WHERE company_id = ? AND entity_type = 'calf' AND entity_id = ?
         ORDER BY observation_date DESC, observation_time DESC`,
      ).bind(user.company_id, calfId),

      db.prepare(
        `SELECT *, 'health_record' AS timeline_type FROM cow_health_records
         WHERE company_id = ? AND cow_id = ?
         ORDER BY record_date DESC`,
      ).bind(user.company_id, calfId),
    ]);

    const timeline = [
      ...observations.results.map((r) => ({ ...r, event_date: r.observation_date })),
      ...healthRecords.results.map((r) => ({ ...r, event_date: r.record_date })),
    ].sort((a, b) => {
      const da = String(a.event_date ?? '');
      const db_ = String(b.event_date ?? '');
      return da < db_ ? 1 : da > db_ ? -1 : 0;
    });

    return c.json({
      success: true,
      calf: { id: calf.id, name: calf.name, calf_id: calf.calf_id },
      timeline,
      count: timeline.length,
    });
  } catch (err) {
    console.error('GET /health/calf/:calfId/timeline error:', err);
    return c.json({ success: false, error: 'Failed to fetch calf timeline' }, 500);
  }
});

export default health;
