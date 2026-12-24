import { Context, Next } from 'hono';
import { getCookie } from 'hono/cookie';
import { verifyJWT } from '../lib/jwt';
import { type Env, type UserContext } from '../lib/db';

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

    if (!token) {
      return c.json({ success: false, error: 'Unauthorized: no token provided' }, 401);
    }

    // ── Demo mode: accept the shared read-only demo token ──────────────────────
    if (c.env.DEMO_MODE === 'true' && token === c.env.DEMO_TOKEN) {
      const demoUser: UserContext = {
        id: 'demo-user',
        email: 'demo@hrgroups.com',
        role: 'demo',               // role 'demo' triggers the write-block guard
        company_id: 'comp-hrind-001',
        partner_id: null,
      };
      c.set('user', demoUser);
      await next();
      return;
    }

    // ── Normal JWT path ────────────────────────────────────────────────────────
    const payload = await verifyJWT(token, c.env.JWT_SECRET);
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
