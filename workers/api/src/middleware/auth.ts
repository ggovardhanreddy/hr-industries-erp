import { Context, Next } from 'hono';
import { type Env } from '../lib/db';

/**
 * Per-route guard. Identity is established ONCE, globally, by accessControl() in
 * middleware/access.ts (admin session, or the read-only public identity for GETs).
 * This guard only confirms that identity exists. There is no login-bypass mode:
 * AUTH_DISABLED and legacy JWT tokens are no longer honoured.
 */
export async function authMiddleware(c: Context<Env>, next: Next) {
  if (!c.get('user')) return c.json({ success: false, error: 'Unauthorized' }, 401);
  return next();
}
