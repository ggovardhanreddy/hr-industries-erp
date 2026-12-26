import { Context, Next } from 'hono';
import { getCookie } from 'hono/cookie';
import { verifyJWT } from '../lib/jwt';
import { type Env, type UserContext } from '../lib/db';

let cachedDefaultUser: UserContext | null = null;

/** Login-disabled mode: act as the company owner (first owner partner). */
async function getDefaultUser(c: Context<Env>): Promise<UserContext | null> {
  if (cachedDefaultUser) return cachedDefaultUser;
  const row = await c.env.DB
    .prepare(
      `SELECT u.id, u.email, p.id AS partner_id, p.company_id, p.role
       FROM partners p JOIN users u ON u.id = p.user_id
       ORDER BY CASE WHEN p.role = 'owner' THEN 0 ELSE 1 END
       LIMIT 1`,
    )
    .first<{ id: string; email: string; partner_id: string; company_id: string; role: string }>();
  if (!row) return null;
  cachedDefaultUser = { id: row.id, email: row.email, role: row.role, company_id: row.company_id, partner_id: row.partner_id };
  return cachedDefaultUser;
}

export async function authMiddleware(c: Context<Env>, next: Next) {
  try {
    let token: string | undefined;

    // 1. Try Authorization: Bearer <token>
    const authHeader = c.req.header('Authorization');
    if (authHeader && authHeader.startsWith('Bearer ')) {
      token = authHeader.slice(7).trim();
    }

    // 2. Fall back to HttpOnly cookie
    if (!token) {
      token = getCookie(c, 'hrg_session');
    }

    if (!token && c.env.AUTH_DISABLED === 'true') {
      const def = await getDefaultUser(c);
      if (def) {
        c.set('user', def);
        return next();
      }
    }

    if (!token) {
      return c.json({ success: false, error: 'Unauthorized: no token provided' }, 401);
    }

    // ── Normal JWT path ────────────────────────────────────────────────────────
    const payload = await verifyJWT(token, c.env.JWT_SECRET);
    if (!payload && c.env.AUTH_DISABLED === 'true') {
      const def = await getDefaultUser(c);
      if (def) {
        c.set('user', def);
        return next();
      }
    }
    if (!payload) {
      return c.json({ success: false, error: 'Unauthorized: invalid or expired token' }, 401);
    }

    const user: UserContext = {
      id: payload.sub as string,
      email: payload.email as string,
      role: payload.role as string,
      company_id: payload.company_id as string,
      partner_id: (payload.partner_id as string | null) ?? null,
    };

    c.set('user', user);
    await next();
  } catch (err) {
    return c.json({ success: false, error: 'Unauthorized: token validation failed' }, 401);
  }
}
