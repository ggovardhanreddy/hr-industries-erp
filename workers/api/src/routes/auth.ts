import { Hono } from 'hono';
import { setCookie, deleteCookie } from 'hono/cookie';
import { z } from 'zod';
import { type Env } from '../lib/db';
import {
  SESSION_COOKIE, MAX_FAILED_ATTEMPTS, LOCK_MINUTES, IP_FAILURE_LIMIT, MIN_PASSWORD_LENGTH, MAX_PASSWORD_LENGTH,
  verifyAdminPassword, hashAdminPassword, burnPasswordCheck, createSession, writeAudit, clientIp,
} from '../lib/admin';
import { extractToken } from '../middleware/access';

// Administrator authentication. There is NO registration route: the only way to create an
// administrator is scripts/provision-admins.mjs, run by the owner against the database.
const auth = new Hono<Env>();

const LoginSchema = z.object({
  username: z.string().min(1).max(64),
  password: z.string().min(1).max(256),
  client: z.enum(['web', 'mobile']).optional(),
});

const publicAdmin = (a: { admin_id: string; username: string; display_name: string; must_change_password: boolean }) =>
  ({ id: a.admin_id, username: a.username, display_name: a.display_name, must_change_password: a.must_change_password });

auth.post('/login', async (c) => {
  const db = c.env.DB;
  const ip = clientIp(c.req.raw);
  const parsed = LoginSchema.safeParse(await c.req.json().catch(() => null));
  if (!parsed.success) return c.json({ success: false, error: 'Username and password are required' }, 400);
  const { username, password } = parsed.data;
  const client = parsed.data.client ?? 'web';

  // IP throttle (failed attempts in the last 15 minutes)
  const since = new Date(Date.now() - LOCK_MINUTES * 60e3).toISOString().replace('T', ' ').slice(0, 19);
  const ipFails = await db.prepare(`SELECT COUNT(*) AS n FROM admin_login_attempts WHERE ip_address = ? AND success = 0 AND created_at > ?`).bind(ip, since).first<{ n: number }>();
  if ((ipFails?.n ?? 0) >= IP_FAILURE_LIMIT) {
    return c.json({ success: false, error: 'Too many failed attempts. Try again in a few minutes.' }, 429);
  }

  const row = await db
    .prepare(`SELECT id, username, display_name, password_hash, must_change_password, failed_attempts, locked_until, is_active FROM admin_users WHERE username = ? COLLATE NOCASE`)
    .bind(username.trim())
    .first<{ id: string; username: string; display_name: string; password_hash: string; must_change_password: number; failed_attempts: number; locked_until: string | null; is_active: number }>();

  const fail = async (status: 401 | 423, msg: string, userId?: string) => {
    await db.prepare(`INSERT INTO admin_login_attempts (username, ip_address, success) VALUES (?,?,0)`).bind(username.slice(0, 64), ip).run();
    await writeAudit(db, { admin: userId ? { admin_id: userId, username: row!.username, session_id: '' } : null, action: 'LOGIN_FAILED', module: 'auth', method: 'POST', path: '/api/v1/auth/login', http_status: status, success: false, ip, new_data: { username: username.slice(0, 64) } });
    return c.json({ success: false, error: msg }, status);
  };

  if (!row || !row.is_active) { await burnPasswordCheck(password); return fail(401, 'Invalid username or password'); }
  if (row.locked_until && row.locked_until > new Date().toISOString()) {
    return fail(423, `Account temporarily locked after repeated failed sign-ins. Try again after ${LOCK_MINUTES} minutes.`, row.id);
  }
  if (!(await verifyAdminPassword(password, row.password_hash))) {
    const attempts = row.failed_attempts + 1;
    const lock = attempts >= MAX_FAILED_ATTEMPTS ? new Date(Date.now() + LOCK_MINUTES * 60e3).toISOString() : null;
    await db.prepare(`UPDATE admin_users SET failed_attempts = ?, locked_until = ? WHERE id = ?`).bind(lock ? 0 : attempts, lock, row.id).run();
    return fail(401, 'Invalid username or password', row.id);
  }

  await db.prepare(`UPDATE admin_users SET failed_attempts = 0, locked_until = NULL, last_login_at = ? WHERE id = ?`).bind(new Date().toISOString(), row.id).run();
  await db.prepare(`INSERT INTO admin_login_attempts (username, ip_address, success) VALUES (?,?,1)`).bind(row.username, ip).run();
  const s = await createSession(db, row.id, c.req.raw, client);
  const secure = new URL(c.req.url).protocol === 'https:' || c.req.header('X-Forwarded-Proto') === 'https';
  if (client === 'web') {
    setCookie(c, SESSION_COOKIE, s.token, { httpOnly: true, secure, sameSite: 'Strict', path: '/', maxAge: s.maxAgeSeconds });
  }
  const who = { admin_id: row.id, username: row.username, session_id: '' };
  await writeAudit(db, { admin: who, action: 'LOGIN', module: 'auth', method: 'POST', path: '/api/v1/auth/login', http_status: 200, success: true, ip });
  return c.json({
    success: true,
    data: {
      admin: publicAdmin({ admin_id: row.id, username: row.username, display_name: row.display_name, must_change_password: !!row.must_change_password }),
      csrf_token: s.csrf,
      expires_at: s.expires,
      // Mobile clients cannot use the HttpOnly cookie; the web client never receives the raw token.
      ...(client === 'mobile' ? { token: s.token } : {}),
    },
  });
});

/** Always 200 so the UI can ask "who am I?" without a login prompt. */
auth.get('/me', (c) => {
  const a = c.get('admin');
  if (!a) return c.json({ success: true, data: { admin: null } });
  return c.json({ success: true, data: { admin: publicAdmin(a), csrf_token: a.csrf_token } });
});

auth.post('/logout', async (c) => {
  const a = c.get('admin');
  if (a) {
    await c.env.DB.prepare(`UPDATE admin_sessions SET revoked_at = ? WHERE id = ?`).bind(new Date().toISOString(), a.session_id).run();
    await writeAudit(c.env.DB, { admin: a, action: 'LOGOUT', module: 'auth', method: 'POST', path: c.req.path, http_status: 200, success: true, ip: clientIp(c.req.raw) });
  }
  deleteCookie(c, SESSION_COOKIE, { path: '/' });
  return c.json({ success: true });
});

const ChangePw = z.object({ current_password: z.string().min(1), new_password: z.string().min(MIN_PASSWORD_LENGTH).max(MAX_PASSWORD_LENGTH) });
auth.post('/change-password', async (c) => {
  const a = c.get('admin');
  if (!a) return c.json({ success: false, error: 'Administrator sign-in required', code: 'admin_required' }, 401);
  const parsed = ChangePw.safeParse(await c.req.json().catch(() => null));
  if (!parsed.success) return c.json({ success: false, error: `New password must be ${MIN_PASSWORD_LENGTH} to ${MAX_PASSWORD_LENGTH} characters` }, 400);
  const { current_password, new_password } = parsed.data;
  const row = await c.env.DB.prepare(`SELECT password_hash FROM admin_users WHERE id = ?`).bind(a.admin_id).first<{ password_hash: string }>();
  if (!row || !(await verifyAdminPassword(current_password, row.password_hash))) {
    await writeAudit(c.env.DB, { admin: a, action: 'PASSWORD_CHANGE_FAILED', module: 'auth', method: 'POST', path: c.req.path, http_status: 403, success: false, ip: clientIp(c.req.raw) });
    return c.json({ success: false, error: 'Current password is incorrect' }, 403);
  }
  if (new_password === current_password) return c.json({ success: false, error: 'New password must be different' }, 400);
  await c.env.DB.prepare(`UPDATE admin_users SET password_hash = ?, must_change_password = 0, updated_at = ? WHERE id = ?`)
    .bind(await hashAdminPassword(new_password), new Date().toISOString(), a.admin_id).run();
  // Invalidate every OTHER session for this admin.
  await c.env.DB.prepare(`UPDATE admin_sessions SET revoked_at = ? WHERE admin_id = ? AND id != ? AND revoked_at IS NULL`).bind(new Date().toISOString(), a.admin_id, a.session_id).run();
  await writeAudit(c.env.DB, { admin: a, action: 'PASSWORD_CHANGED', module: 'auth', method: 'POST', path: c.req.path, http_status: 200, success: true, ip: clientIp(c.req.raw) });
  return c.json({ success: true });
});

/** Admin-only (enforced globally as a private GET prefix). */
auth.get('/audit-log', async (c) => {
  const limit = Math.min(Number(c.req.query('limit')) || 100, 500);
  const offset = Math.max(Number(c.req.query('offset')) || 0, 0);
  const module = c.req.query('module');
  const rows = await c.env.DB
    .prepare(`SELECT id, datetime(created_at, '+5 hours', '+30 minutes') AS created_at_ist, created_at, username, action, module, record_id, method, path, http_status, success, ip_address, old_data, new_data
              FROM admin_audit_log ${module ? 'WHERE module = ?' : ''} ORDER BY created_at DESC, rowid DESC LIMIT ? OFFSET ?`)
    .bind(...(module ? [module] : []), limit, offset)
    .all();
  return c.json({ success: true, data: rows.results, timezone: 'Asia/Kolkata' });
});

export default auth;
