/**
 * Administrator authentication primitives (Web Crypto only; runs on Workers and Node 22).
 *
 * Password hashing: PBKDF2-HMAC-SHA256 with a per-user random salt. Cloudflare Workers caps
 * PBKDF2 at 100,000 iterations and offers no native Argon2id/bcrypt, so 100,000 is the maximum
 * the platform allows. Stored format: pbkdf2:<iterations>:<saltHex>:<hashHex>.
 *
 * Session tokens: 32 random bytes. Only SHA-256(token) is stored in D1.
 */
import { type Env } from './db';

export const SESSION_COOKIE = 'hrg_admin';
export const WEB_SESSION_HOURS = 12;
export const MOBILE_SESSION_DAYS = 7;
export const MAX_FAILED_ATTEMPTS = 5;
export const LOCK_MINUTES = 15;
export const IP_FAILURE_LIMIT = 30; // failures per IP per 15 minutes (the web proxy may share one egress IP)
export const MIN_PASSWORD_LENGTH = 4;
export const MAX_PASSWORD_LENGTH = 12;

const hex = (b: ArrayBuffer | Uint8Array) => Array.from(new Uint8Array(b)).map((x) => x.toString(16).padStart(2, '0')).join('');
const b64url = (b: Uint8Array) => btoa(String.fromCharCode(...b)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=/g, '');

export function timingSafeEqual(a: string, b: string): boolean {
  const ea = new TextEncoder().encode(a), eb = new TextEncoder().encode(b);
  let diff = ea.length ^ eb.length;
  const n = Math.max(ea.length, eb.length);
  for (let i = 0; i < n; i++) diff |= (ea[i] ?? 0) ^ (eb[i] ?? 0);
  return diff === 0;
}

async function pbkdf2(password: string, saltHex: string, iterations: number): Promise<string> {
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey('raw', enc.encode(password), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', salt: enc.encode(saltHex), iterations, hash: 'SHA-256' }, key, 256);
  return hex(bits);
}

export async function hashAdminPassword(password: string, iterations = 100000): Promise<string> {
  const saltHex = hex(crypto.getRandomValues(new Uint8Array(16)));
  return `pbkdf2:${iterations}:${saltHex}:${await pbkdf2(password, saltHex, iterations)}`;
}

export async function verifyAdminPassword(password: string, stored: string): Promise<boolean> {
  const p = stored.split(':');
  if (p.length !== 4 || p[0] !== 'pbkdf2') return false;
  const iterations = parseInt(p[1], 10);
  if (!Number.isFinite(iterations) || iterations < 1000) return false;
  return timingSafeEqual(await pbkdf2(password, p[2], iterations), p[3]);
}

// A fixed hash so unknown usernames cost the same time as known ones.
const DUMMY_HASH = 'pbkdf2:100000:00000000000000000000000000000000:0000000000000000000000000000000000000000000000000000000000000000';
export const burnPasswordCheck = (pw: string) => verifyAdminPassword(pw, DUMMY_HASH);

export async function sha256Hex(s: string): Promise<string> {
  return hex(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)));
}
export const newToken = () => b64url(crypto.getRandomValues(new Uint8Array(32)));

export interface AdminIdentity {
  admin_id: string;
  username: string;
  display_name: string;
  session_id: string;
  csrf_token: string;
  must_change_password: boolean;
  client_type: string;
}

export function clientIp(req: Request): string {
  return req.headers.get('CF-Connecting-IP') || req.headers.get('X-Forwarded-For')?.split(',')[0].trim() || 'unknown';
}

/** Resolve an admin session from a raw token. Returns null for unknown/expired/revoked/inactive. */
export async function resolveSession(db: D1Database, token: string | undefined): Promise<AdminIdentity | null> {
  if (!token || token.length < 20) return null;
  const row = await db
    .prepare(
      `SELECT s.id AS session_id, s.csrf_token, s.client_type, a.id AS admin_id, a.username, a.display_name, a.must_change_password
       FROM admin_sessions s JOIN admin_users a ON a.id = s.admin_id
       WHERE s.token_hash = ? AND s.revoked_at IS NULL AND s.expires_at > ? AND a.is_active = 1`,
    )
    .bind(await sha256Hex(token), new Date().toISOString())
    .first<{ session_id: string; csrf_token: string; client_type: string; admin_id: string; username: string; display_name: string; must_change_password: number }>();
  if (!row) return null;
  return { ...row, must_change_password: !!row.must_change_password };
}

export async function createSession(db: D1Database, adminId: string, req: Request, clientType: 'web' | 'mobile') {
  const token = newToken();
  const csrf = newToken();
  const ttlMs = clientType === 'mobile' ? MOBILE_SESSION_DAYS * 86400e3 : WEB_SESSION_HOURS * 3600e3;
  const expires = new Date(Date.now() + ttlMs).toISOString();
  await db
    .prepare(`INSERT INTO admin_sessions (id, token_hash, admin_id, csrf_token, ip_address, user_agent, client_type, expires_at) VALUES (?,?,?,?,?,?,?,?)`)
    .bind(crypto.randomUUID(), await sha256Hex(token), adminId, csrf, clientIp(req), (req.headers.get('User-Agent') ?? '').slice(0, 200), clientType, expires)
    .run();
  return { token, csrf, expires, maxAgeSeconds: Math.floor(ttlMs / 1000) };
}

/** Never store secrets in audit rows. */
export function redact(value: unknown, depth = 0): unknown {
  if (depth > 4 || value == null) return value;
  if (Array.isArray(value)) return value.slice(0, 50).map((v) => redact(v, depth + 1));
  if (typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      out[k] = /pass|token|secret|hash|otp|pin/i.test(k) ? '[redacted]' : redact(v, depth + 1);
    }
    return out;
  }
  if (typeof value === 'string' && value.length > 500) return value.slice(0, 500) + '…';
  return value;
}
const clip = (v: unknown) => (v === undefined ? null : JSON.stringify(redact(v)).slice(0, 6000));

export interface AuditEntry {
  admin?: Pick<AdminIdentity, 'admin_id' | 'username' | 'session_id'> | null;
  action: string; module?: string | null; record_id?: string | null;
  method?: string; path?: string; http_status?: number; success: boolean; ip?: string;
  old_data?: unknown; new_data?: unknown;
}
export async function writeAudit(db: D1Database, e: AuditEntry) {
  try {
    await db
      .prepare(`INSERT INTO admin_audit_log (id, admin_id, username, action, module, record_id, method, path, http_status, success, ip_address, session_id, old_data, new_data)
                VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?)`)
      .bind(crypto.randomUUID(), e.admin?.admin_id ?? null, e.admin?.username ?? null, e.action, e.module ?? null, e.record_id ?? null,
        e.method ?? null, e.path ?? null, e.http_status ?? null, e.success ? 1 : 0, e.ip ?? null, e.admin?.session_id ?? null, clip(e.old_data), clip(e.new_data))
      .run();
  } catch (err) {
    console.error('audit write failed', err); // never break the request because the audit insert failed
  }
}

export type { Env };
