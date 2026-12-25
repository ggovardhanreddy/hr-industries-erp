import { Hono } from 'hono';
import { z } from 'zod';
import { type Env, generateId, now } from '../lib/db';
import { authMiddleware } from '../middleware/auth';

const notifications = new Hono<Env>();
notifications.use('*', authMiddleware);

// ── Zod Schemas ────────────────────────────────────────────────────────────────

const PushTokenSchema = z.object({
  platform: z.enum(['web', 'android', 'ios']),
  token: z.string().min(1),
  device_info: z.record(z.unknown()).optional(),
});

const PreferencePatchSchema = z.object({
  event_type: z.string().min(1),
  in_app: z.boolean().optional(),
  web_push: z.boolean().optional(),
  fcm: z.boolean().optional(),
  email: z.boolean().optional(),
  advance_minutes: z.number().int().nonnegative().optional(),
});

// ── Notifications List ─────────────────────────────────────────────────────────

notifications.get('/', async (c) => {
  try {
    const user = c.get('user');
    const db = c.env.DB;
    const { unread_only, limit: limitStr, page: pageStr } = c.req.query();

    const limit = Math.min(Number(limitStr) || 50, 200);
    const offset = (Math.max(Number(pageStr) || 1, 1) - 1) * limit;

    let query = `SELECT * FROM notification_events WHERE company_id = ?`;
    const binds: unknown[] = [user.company_id];

    if (unread_only === 'true') {
      query += ` AND status != 'read'`;
    }
    query += ` ORDER BY scheduled_for DESC LIMIT ? OFFSET ?`;
    binds.push(limit, offset);

    const rows = await db.prepare(query).bind(...binds).all<Record<string, unknown>>();
    return c.json({ success: true, data: rows.results, count: rows.results.length });
  } catch (err) {
    console.error('GET /notifications error:', err);
    return c.json({ success: false, error: 'Failed to fetch notifications' }, 500);
  }
});

notifications.get('/unread-count', async (c) => {
  try {
    const user = c.get('user');
    const db = c.env.DB;

    const row = await db
      .prepare(
        `SELECT COUNT(*) AS count FROM notification_events
         WHERE company_id = ? AND status IN ('pending', 'sent')`,
      )
      .bind(user.company_id)
      .first<{ count: number }>();

    return c.json({ success: true, count: row?.count ?? 0 });
  } catch (err) {
    return c.json({ success: false, error: 'Failed to fetch unread count' }, 500);
  }
});

notifications.patch('/:id/read', async (c) => {
  try {
    const user = c.get('user');
    const db = c.env.DB;
    const id = c.req.param('id');
    const ts = now();

    const result = await db
      .prepare(
        `UPDATE notification_events SET status = 'read', sent_at = ?
         WHERE id = ? AND company_id = ?`,
      )
      .bind(ts, id, user.company_id)
      .run();

    if (!result.meta?.changes || result.meta.changes === 0) {
      return c.json({ success: false, error: 'Notification not found' }, 404);
    }
    return c.json({ success: true, message: 'Marked as read' });
  } catch (err) {
    return c.json({ success: false, error: 'Failed to mark as read' }, 500);
  }
});

notifications.patch('/read-all', async (c) => {
  try {
    const user = c.get('user');
    const db = c.env.DB;
    const ts = now();

    const result = await db
      .prepare(
        `UPDATE notification_events SET status = 'read', sent_at = ?
         WHERE company_id = ? AND status IN ('pending', 'sent')`,
      )
      .bind(ts, user.company_id)
      .run();

    return c.json({
      success: true,
      message: 'All notifications marked as read',
      updated: result.meta?.changes ?? 0,
    });
  } catch (err) {
    return c.json({ success: false, error: 'Failed to mark all as read' }, 500);
  }
});

// ── Push Tokens ────────────────────────────────────────────────────────────────

notifications.post('/push-tokens', async (c) => {
  try {
    const user = c.get('user');
    const db = c.env.DB;
    const body = await c.req.json();
    const parsed = PushTokenSchema.safeParse(body);
    if (!parsed.success) return c.json({ success: false, error: parsed.error.flatten() }, 400);

    const d = parsed.data;
    const ts = now();
    const id = generateId();

    // Deactivate old tokens for same user+platform
    await db
      .prepare(
        `UPDATE push_tokens SET is_active = 0, updated_at = ?
         WHERE user_id = ? AND platform = ? AND company_id = ?`,
      )
      .bind(ts, user.id, d.platform, user.company_id)
      .run();

    // Upsert new token
    await db
      .prepare(
        `INSERT INTO push_tokens
           (id, company_id, user_id, platform, token, device_info, is_active, created_at, updated_at)
         VALUES (?,?,?,?,?,?,1,?,?)
         ON CONFLICT(token) DO UPDATE SET
           is_active = 1,
           user_id = excluded.user_id,
           company_id = excluded.company_id,
           platform = excluded.platform,
           device_info = excluded.device_info,
           updated_at = excluded.updated_at`,
      )
      .bind(
        id, user.company_id, user.id, d.platform, d.token,
        d.device_info ? JSON.stringify(d.device_info) : null,
        ts, ts,
      )
      .run();

    return c.json({ success: true, message: 'Push token registered' }, 201);
  } catch (err) {
    console.error('POST /notifications/push-tokens error:', err);
    return c.json({ success: false, error: 'Failed to register push token' }, 500);
  }
});

notifications.delete('/push-tokens/:tokenId', async (c) => {
  try {
    const user = c.get('user');
    const db = c.env.DB;
    const tokenId = c.req.param('tokenId');
    const ts = now();

    await db
      .prepare(
        `UPDATE push_tokens SET is_active = 0, updated_at = ?
         WHERE id = ? AND user_id = ? AND company_id = ?`,
      )
      .bind(ts, tokenId, user.id, user.company_id)
      .run();

    return c.json({ success: true, message: 'Push token deregistered' });
  } catch (err) {
    return c.json({ success: false, error: 'Failed to deregister push token' }, 500);
  }
});

// ── Notification Preferences ───────────────────────────────────────────────────

notifications.get('/preferences', async (c) => {
  try {
    const user = c.get('user');
    const db = c.env.DB;

    const rows = await db
      .prepare(
        `SELECT * FROM notification_preferences
         WHERE user_id = ? AND company_id = ?
         ORDER BY event_type ASC`,
      )
      .bind(user.id, user.company_id)
      .all<Record<string, unknown>>();

    return c.json({ success: true, data: rows.results });
  } catch (err) {
    return c.json({ success: false, error: 'Failed to fetch preferences' }, 500);
  }
});

notifications.patch('/preferences', async (c) => {
  try {
    const user = c.get('user');
    const db = c.env.DB;
    const body = await c.req.json();
    const parsed = PreferencePatchSchema.safeParse(body);
    if (!parsed.success) return c.json({ success: false, error: parsed.error.flatten() }, 400);

    const d = parsed.data;
    const ts = now();
    const id = generateId();

    const existing = await db
      .prepare(
        `SELECT id FROM notification_preferences
         WHERE user_id = ? AND company_id = ? AND event_type = ?`,
      )
      .bind(user.id, user.company_id, d.event_type)
      .first<{ id: string }>();

    if (existing) {
      const fields: string[] = ['updated_at = ?'];
      const vals: unknown[] = [ts];
      if (d.in_app          !== undefined) { fields.push('in_app = ?');          vals.push(d.in_app ? 1 : 0); }
      if (d.web_push        !== undefined) { fields.push('web_push = ?');         vals.push(d.web_push ? 1 : 0); }
      if (d.fcm             !== undefined) { fields.push('fcm = ?');              vals.push(d.fcm ? 1 : 0); }
      if (d.email           !== undefined) { fields.push('email = ?');            vals.push(d.email ? 1 : 0); }
      if (d.advance_minutes !== undefined) { fields.push('advance_minutes = ?');  vals.push(d.advance_minutes); }
      vals.push(existing.id, user.company_id);
      await db
        .prepare(
          `UPDATE notification_preferences SET ${fields.join(', ')}
           WHERE id = ? AND company_id = ?`,
        )
        .bind(...vals)
        .run();
    } else {
      await db
        .prepare(
          `INSERT INTO notification_preferences
             (id, company_id, user_id, event_type, in_app, web_push, fcm, email,
              advance_minutes, created_at, updated_at)
           VALUES (?,?,?,?,?,?,?,?,?,?,?)`,
        )
        .bind(
          id, user.company_id, user.id, d.event_type,
          d.in_app          != null ? (d.in_app ? 1 : 0) : 1,
          d.web_push        != null ? (d.web_push ? 1 : 0) : 1,
          d.fcm             != null ? (d.fcm ? 1 : 0) : 1,
          d.email           != null ? (d.email ? 1 : 0) : 0,
          d.advance_minutes ?? 15,
          ts, ts,
        )
        .run();
    }

    const row = await db
      .prepare(
        `SELECT * FROM notification_preferences
         WHERE user_id = ? AND company_id = ? AND event_type = ?`,
      )
      .bind(user.id, user.company_id, d.event_type)
      .first();
    return c.json({ success: true, data: row });
  } catch (err) {
    console.error('PATCH /notifications/preferences error:', err);
    return c.json({ success: false, error: 'Failed to update preferences' }, 500);
  }
});

// ── Admin: Process Due Notifications (internal cron endpoint) ─────────────────

notifications.post('/process-due', async (c) => {
  try {
    const user = c.get('user');
    if (user.role !== 'admin' && user.role !== 'owner') {
      return c.json({ success: false, error: 'Forbidden: admin role required' }, 403);
    }

    const db = c.env.DB;
    const ts = now();

    const due = await db
      .prepare(
        `SELECT * FROM notification_events
         WHERE status = 'pending' AND scheduled_for <= ?
         ORDER BY priority DESC, scheduled_for ASC
         LIMIT 200`,
      )
      .bind(ts)
      .all<Record<string, unknown>>();

    if (due.results.length === 0) {
      return c.json({ success: true, processed: 0, message: 'No pending events' });
    }

    const updateStmts = due.results.map((evt) =>
      db
        .prepare(`UPDATE notification_events SET status = 'sent', sent_at = ? WHERE id = ?`)
        .bind(ts, evt.id as string),
    );

    for (let i = 0; i < updateStmts.length; i += 100) {
      await db.batch(updateStmts.slice(i, i + 100));
    }

    return c.json({
      success: true,
      processed: due.results.length,
      message: `Processed ${due.results.length} notification event(s)`,
    });
  } catch (err) {
    console.error('POST /notifications/process-due error:', err);
    return c.json({ success: false, error: 'Failed to process notifications' }, 500);
  }
});

export default notifications;
