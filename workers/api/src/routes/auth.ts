import { Hono } from 'hono';
import { setCookie, deleteCookie } from 'hono/cookie';
import { z } from 'zod';
import { signJWT, verifyPassword, hashPassword } from '../lib/jwt';
import { type Env } from '../lib/db';
import { authMiddleware } from '../middleware/auth';

const auth = new Hono<Env>();

const LoginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(6),
});

const ChangePasswordSchema = z.object({
  old_password: z.string().min(6),
  new_password: z.string().min(8),
});

/** POST /login */
auth.post('/login', async (c) => {
  try {
    const body = await c.req.json();
    const parsed = LoginSchema.safeParse(body);
    if (!parsed.success) {
      return c.json({ success: false, error: parsed.error.flatten() }, 400);
    }

    const { email, password } = parsed.data;
    const db = c.env.DB;

    // Look up user by email
    const userRow = await db
      .prepare(
        `SELECT u.id, u.email, u.full_name, u.password_hash, u.avatar_url,
                p.id as partner_id, p.company_id, p.role
         FROM users u
         JOIN partners p ON p.user_id = u.id
         WHERE u.email = ?
         LIMIT 1`,
      )
      .bind(email.toLowerCase().trim())
      .first<{
        id: string;
        email: string;
        full_name: string;
        password_hash: string;
        avatar_url: string | null;
        partner_id: string;
        company_id: string;
        role: string;
      }>();

    if (!userRow) {
      return c.json({ success: false, error: 'Invalid email or password' }, 401);
    }

    // Reject placeholder passwords
    if (userRow.password_hash === 'CHANGE_ME') {
      return c.json(
        { success: false, error: 'Account not fully set up. Please reset your password.' },
        403,
      );
    }

    const valid = await verifyPassword(password, userRow.password_hash);
    if (!valid) {
      return c.json({ success: false, error: 'Invalid email or password' }, 401);
    }

    const expiresIn = 60 * 60 * 24 * 7; // 7 days
    const payload = {
      sub: userRow.id,
      email: userRow.email,
      role: userRow.role,
      company_id: userRow.company_id,
      partner_id: userRow.partner_id,
      iat: Math.floor(Date.now() / 1000),
      exp: Math.floor(Date.now() / 1000) + expiresIn,
    };

    const token = await signJWT(payload, c.env.JWT_SECRET);

    // Set HttpOnly cookie
    setCookie(c, 'hrg_session', token, {
      httpOnly: true,
      secure: true,
      sameSite: 'Strict',
      maxAge: expiresIn,
      path: '/',
    });

    return c.json({
      success: true,
      token,
      user: {
        id: userRow.id,
        email: userRow.email,
        full_name: userRow.full_name,
        avatar_url: userRow.avatar_url,
        role: userRow.role,
        company_id: userRow.company_id,
        partner_id: userRow.partner_id,
      },
    });
  } catch (err) {
    console.error('Login error:', err);
    return c.json({ success: false, error: 'Login failed' }, 500);
  }
});

/** POST /logout */
auth.post('/logout', async (c) => {
  deleteCookie(c, 'hrg_session', { path: '/' });
  return c.json({ success: true, message: 'Logged out successfully' });
});

/** GET /me — requires auth */
auth.get('/me', authMiddleware, async (c) => {
  try {
    const user = c.get('user');
    const db = c.env.DB;

    const row = await db
      .prepare(
        `SELECT u.id, u.email, u.full_name, u.avatar_url, u.created_at,
                p.id as partner_id, p.company_id, p.role, p.capital_share,
                p.permissions, p.status as partner_status,
                co.name as company_name, co.currency, co.timezone
         FROM users u
         JOIN partners p ON p.user_id = u.id
         JOIN companies co ON co.id = p.company_id
         WHERE u.id = ? AND p.company_id = ?
         LIMIT 1`,
      )
      .bind(user.id, user.company_id)
      .first<Record<string, unknown>>();

    if (!row) {
      return c.json({ success: false, error: 'User not found' }, 404);
    }

    return c.json({ success: true, user: row });
  } catch (err) {
    console.error('GET /me error:', err);
    return c.json({ success: false, error: 'Failed to fetch user' }, 500);
  }
});

/** POST /change-password — requires auth */
auth.post('/change-password', authMiddleware, async (c) => {
  try {
    const user = c.get('user');
    const body = await c.req.json();
    const parsed = ChangePasswordSchema.safeParse(body);
    if (!parsed.success) {
      return c.json({ success: false, error: parsed.error.flatten() }, 400);
    }

    const { old_password, new_password } = parsed.data;
    const db = c.env.DB;

    const userRow = await db
      .prepare(`SELECT id, password_hash FROM users WHERE id = ? LIMIT 1`)
      .bind(user.id)
      .first<{ id: string; password_hash: string }>();

    if (!userRow) {
      return c.json({ success: false, error: 'User not found' }, 404);
    }

    const valid = await verifyPassword(old_password, userRow.password_hash);
    if (!valid) {
      return c.json({ success: false, error: 'Current password is incorrect' }, 403);
    }

    const newHash = await hashPassword(new_password);
    const ts = new Date().toISOString();

    await db
      .prepare(`UPDATE users SET password_hash = ?, updated_at = ? WHERE id = ?`)
      .bind(newHash, ts, user.id)
      .run();

    return c.json({ success: true, message: 'Password updated successfully' });
  } catch (err) {
    console.error('Change password error:', err);
    return c.json({ success: false, error: 'Failed to change password' }, 500);
  }
});

export default auth;
