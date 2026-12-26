import { Context, Next } from 'hono';
import { getCookie } from 'hono/cookie';
import { type Env, type UserContext } from '../lib/db';
import { isAllowedOrigin } from '../lib/origins';
import { SESSION_COOKIE, resolveSession, timingSafeEqual, writeAudit, clientIp, type AdminIdentity } from '../lib/admin';

/**
 * Global access control for /api/v1/*.
 *   - GET/HEAD/OPTIONS on public modules  -> read-only PUBLIC identity (no login).
 *   - GET on PRIVATE modules              -> administrator session required.
 *   - Every other method (POST/PUT/PATCH/DELETE, uploads, ...) -> administrator session required,
 *     plus CSRF token for cookie sessions, plus an Origin check.
 * Default-deny: anything not explicitly public needs an admin.
 */

// Modules whose GET responses contain employee, financial, credential or document data.
export const PRIVATE_GET_PREFIXES = [
  '/api/v1/billing',
  '/api/v1/approval-items',
  '/api/v1/employees',
  '/api/v1/finance',
  '/api/v1/partners',
  '/api/v1/documents',
  '/api/v1/backups',
  '/api/v1/sales',
  '/api/v1/notifications',
  '/api/v1/dashboard',
  '/api/v1/auth/audit-log',
  '/api/v1/records',
  '/api/v1/purchasing',
];
// Routes that must be reachable without a session.
const OPEN_PATHS = new Set(['/api/v1/auth/login', '/api/v1/auth/me']);

const underPrefix = (path: string, prefixes: string[]) => prefixes.some((p) => path === p || path.startsWith(p + '/'));

/**
 * The company every request is scoped to: the first OWNER partner that is linked to a real user.
 * (Same selection the previous login-free mode used; partner rows with no linked user, such as
 * seed or orphaned rows, must never decide which company's data is shown or written.)
 */
interface CompanyOwner { partner_id: string; company_id: string; user_id: string }
async function companyOwner(c: Context<Env>): Promise<CompanyOwner | null> {
  // COMPANY_ID pins the company explicitly (wrangler.toml [vars]). Without it we fall back to the first
  // owner partner by creation order, which is deterministic (rowid) instead of depending on the query plan.
  const pinned = c.env.COMPANY_ID?.trim() || null;
  return c.env.DB
    .prepare(
      `SELECT p.id AS partner_id, p.company_id, u.id AS user_id
       FROM partners p JOIN users u ON u.id = p.user_id
       WHERE (? IS NULL OR p.company_id = ?)
       ORDER BY CASE WHEN p.role = 'owner' THEN 0 ELSE 1 END, p.rowid
       LIMIT 1`,
    )
    .bind(pinned, pinned)
    .first<CompanyOwner>();
}

async function publicIdentity(c: Context<Env>): Promise<UserContext | null> {
  const row = await companyOwner(c);
  return row ? { id: 'public', email: '', role: 'public', company_id: row.company_id, partner_id: null } : null;
}

declare module 'hono' {
  interface ContextVariableMap { admin: AdminIdentity | null }
}

export function extractToken(c: Context<Env>): { token?: string; viaCookie: boolean } {
  const h = c.req.header('Authorization');
  if (h?.startsWith('Bearer ')) return { token: h.slice(7).trim(), viaCookie: false };
  const ck = getCookie(c, SESSION_COOKIE);
  return { token: ck, viaCookie: !!ck };
}

export async function accessControl(c: Context<Env>, next: Next) {
  const path = c.req.path;
  const method = c.req.method;
  const { token, viaCookie } = extractToken(c);
  const admin = await resolveSession(c.env.DB, token);
  c.set('admin', admin);

  const isRead = method === 'GET' || method === 'HEAD' || method === 'OPTIONS';
  if (method === 'OPTIONS') return next();

  if (admin) {
    // Admin acts as the company owner for existing permission checks; identity is the admin account.
    const ownerRow = await companyOwner(c);
    if (!ownerRow) return c.json({ success: false, error: 'Company not configured' }, 500);
    c.set('user', { id: ownerRow.user_id, email: admin.username, role: 'owner', company_id: ownerRow.company_id, partner_id: ownerRow.partner_id });

    if (!isRead && !OPEN_PATHS.has(path)) {
      if (viaCookie) {
        const origin = c.req.header('Origin');
        if (origin && !isAllowedOrigin(origin)) {
          return c.json({ success: false, error: 'Cross-origin request refused' }, 403);
        }
        const csrf = c.req.header('X-CSRF-Token') ?? '';
        if (!timingSafeEqual(csrf, admin.csrf_token)) {
          await writeAudit(c.env.DB, { admin, action: 'CSRF_REJECTED', method, path, http_status: 403, success: false, ip: clientIp(c.req.raw) });
          return c.json({ success: false, error: 'CSRF token missing or invalid' }, 403);
        }
      }
      if (admin.must_change_password && path !== '/api/v1/auth/change-password' && path !== '/api/v1/auth/logout') {
        return c.json({ success: false, error: 'You must change your password before making changes', code: 'password_change_required' }, 403);
      }
    }
    return next();
  }

  // ── No admin session ───────────────────────────────────────────────────────
  if (OPEN_PATHS.has(path)) return next();
  if (isRead && !underPrefix(path, PRIVATE_GET_PREFIXES)) {
    const pub = await publicIdentity(c);
    if (!pub) return c.json({ success: false, error: 'Service not configured' }, 503);
    c.set('user', pub);
    return next();
  }
  return c.json(
    { success: false, error: isRead ? 'Administrator sign-in required to view this data' : 'Administrator sign-in required to make changes', code: 'admin_required' },
    401,
  );
}

const TABLE_FOR: Record<string, string> = { cows: 'cows', calves: 'calves', employees: 'employees', documents: 'documents', 'medicines/items': 'medicine_items' };

function describe(path: string) {
  const parts = path.replace(/^\/api\/v1\//, '').split('/').filter(Boolean);
  const module = parts[0] ?? 'unknown';
  const id = parts.find((p) => /^[0-9a-f]{8}-[0-9a-f]{4}-/i.test(p)) ?? null;
  const key = parts.slice(0, 2).join('/');
  const table = TABLE_FOR[key] ?? TABLE_FOR[module === 'dairy' ? parts[1] : module] ?? null;
  return { module, id, table };
}

/** Audit every admin mutation (success or failure). Runs after accessControl. */
export async function auditMutations(c: Context<Env>, next: Next) {
  const method = c.req.method;
  const admin = c.get('admin');
  if (!admin || method === 'GET' || method === 'HEAD' || method === 'OPTIONS' || c.req.path.startsWith('/api/v1/auth/')) return next();

  const { module, id, table } = describe(c.req.path);
  let oldData: unknown; let body: unknown;
  try {
    if (id && table && method !== 'POST') oldData = await c.env.DB.prepare(`SELECT * FROM ${table} WHERE id = ?`).bind(id).first();
    const ct = c.req.header('content-type') ?? '';
    if (ct.includes('application/json')) body = await c.req.raw.clone().json();
    else if (ct.includes('multipart/')) body = { upload: true };
  } catch { /* body not JSON — audit without it */ }

  await next();
  const status = c.res.status;
  await writeAudit(c.env.DB, {
    admin, action: method, module, record_id: id, method, path: c.req.path, http_status: status,
    success: status < 400, ip: clientIp(c.req.raw), old_data: oldData, new_data: body,
  });
}

// ── Public read-only responses never carry commercial or financial values ────────────────
// Public visitors may see stock, animals and production, but not what things cost, who supplied them,
// or what was earned. These keys are removed from every JSON body served without an admin session.
const PUBLIC_HIDDEN_KEYS = new Set([
  'unit_cost', 'total_cost', 'cost', 'bill_id', 'supplier_id', 'supplier_name', 'purchase_price', 'seller_id',
  'rate_per_unit', 'total_amount', 'amount_received', 'total_revenue', 'total_value', 'unit_price',
  'price', 'price_per_unit', 'purchase_cost', 'sale_price', 'selling_price', 'balance_due', 'paid_amount',
  'salary', 'base_salary', 'daily_wage', 'phone', 'email', 'address', 'aadhaar', 'pan',
]);
function scrub(v: unknown, money = true): unknown {
  if (Array.isArray(v)) return v.map(x => scrub(x, money));
  if (v && typeof v === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, val] of Object.entries(v as Record<string, unknown>)) if (!PUBLIC_HIDDEN_KEYS.has(k) && !(money && k === 'total_received')) out[k] = scrub(val, money);
    return out;
  }
  return v;
}
export async function scrubPublicResponses(c: Context<Env>, next: Next) {
  await next();
  if (c.get('admin')) return;
  if (c.req.method !== 'GET' || !c.res.ok) return;
  if (!(c.res.headers.get('content-type') ?? '').includes('application/json')) return;
  const json = await c.res.clone().json().catch(() => undefined);
  if (json === undefined) return;
  const headers = new Headers(c.res.headers); headers.delete('content-length');
  c.res = new Response(JSON.stringify(scrub(json, !/^\/api\/v1\/(medicines|feed)\b/.test(c.req.path))), { status: c.res.status, headers });
}

// ── Closed-day lock ─────────────────────────────────────────────────────────────────────
// Once an administrator has finalised a day (daily_farm_closing.status = 'closed'), new operational records
// dated that day are refused with 423 until the day is reopened (with a reason, audited).
// Limits: the date is read from the request body, so edits to an existing record that do not resend its date
// are not caught, and uploads (multipart) are not inspected.
const LOCKED_PREFIXES = ['/api/v1/dairy', '/api/v1/feed', '/api/v1/dung', '/api/v1/medicines', '/api/v1/cleaning', '/api/v1/health', '/api/v1/facilities', '/api/v1/breeding'];
const DAY_KEYS = ['record_date', 'collection_date', 'weigh_date', 'transaction_date', 'sale_date', 'observation_date', 'log_date', 'feed_date', 'event_date', 'distribution_date', 'admin_date', 'adjusted_on', 'transfer_date'];
export async function closedDayGuard(c: Context<Env>, next: Next) {
  const m = c.req.method;
  if (m === 'GET' || m === 'HEAD' || m === 'OPTIONS' || !c.get('admin') || !underPrefix(c.req.path, LOCKED_PREFIXES)) return next();
  if (!(c.req.header('content-type') ?? '').includes('application/json')) return next();
  const body: any = await c.req.raw.clone().json().catch(() => null);
  if (!body || typeof body !== 'object') return next();
  const dates = new Set<string>();
  for (const k of DAY_KEYS) if (typeof body[k] === 'string' && /^\d{4}-\d{2}-\d{2}/.test(body[k])) dates.add(body[k].slice(0, 10));
  if (dates.size === 0) return next();
  const co = c.get('user')?.company_id;
  if (!co) return next();
  for (const d of dates) {
    const row = await c.env.DB.prepare(`SELECT 1 AS x FROM daily_farm_closing WHERE company_id = ? AND closing_date = ? AND status = 'closed'`).bind(co, d).first();
    if (row) return c.json({ success: false, code: 'day_closed', error: `${d} has been closed. Reopen the day (with a reason) before adding or changing records for it.` }, 423);
  }
  return next();
}

// ── Employee references are checked up front ─────────────────────────────────────────────
// Fields that point at an employee must name one that exists; otherwise the database refuses the row and the
// caller sees a bare 500. Answer 400 with the field name instead.
const EMP_KEYS = ['worker_id', 'assigned_to', 'verified_by', 'collector_id', 'released_by', 'administered_by', 'recorded_by', 'distributed_by', 'reported_by'];
export async function employeeRefGuard(c: Context<Env>, next: Next) {
  const m = c.req.method;
  if (m === 'GET' || m === 'HEAD' || m === 'OPTIONS' || !c.get('admin') || !underPrefix(c.req.path, LOCKED_PREFIXES)) return next();
  if (!(c.req.header('content-type') ?? '').includes('application/json')) return next();
  const body: any = await c.req.raw.clone().json().catch(() => null);
  if (!body || typeof body !== 'object') return next();
  const co = c.get('user')?.company_id;
  for (const k of EMP_KEYS) {
    const v = body[k];
    if (typeof v !== 'string' || v === '') continue;
    const row = await c.env.DB.prepare(`SELECT 1 AS x FROM employees WHERE id = ? AND company_id = ?`).bind(v, co).first();
    if (!row) return c.json({ success: false, code: 'invalid_employee', field: k, error: `${k} does not match any employee` }, 400);
  }
  return next();
}
