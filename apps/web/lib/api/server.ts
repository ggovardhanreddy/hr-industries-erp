import { headers } from 'next/headers';

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'https://hrgroups-api.govardhan-reddy-g-94.workers.dev';

/**
 * Parse the hrg_session JWT from the raw Cookie header.
 * Works on Cloudflare Pages edge where cookies() from next/headers is unreliable.
 */
function getTokenFromCookieHeader(cookieHeader: string): string | undefined {
  const match = cookieHeader.match(/(?:^|;\s*)hrg_session=([^;]+)/);
  if (!match) return undefined;
  try {
    return decodeURIComponent(match[1]);
  } catch {
    return match[1];
  }
}

/**
 * Decode JWT payload without verification (signature already checked by middleware).
 * Returns null if the token is missing or malformed.
 */
export function decodeJwtPayload(token: string): Record<string, unknown> | null {
  try {
    const parts = token.split('.');
    if (parts.length !== 3) return null;
    const b64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
    const padded = b64 + '=='.slice(0, (4 - (b64.length % 4)) % 4);
    return JSON.parse(atob(padded)) as Record<string, unknown>;
  } catch {
    return null;
  }
}

export async function getToken(): Promise<string | undefined> {
  try {
    const headerStore = await headers();
    // 1. Try the x-auth-token header injected by middleware
    const fromMiddleware = headerStore.get('x-auth-token');
    if (fromMiddleware) return fromMiddleware;
    // 2. Fall back to parsing the raw Cookie header directly
    const cookieHeader = headerStore.get('cookie') ?? '';
    return getTokenFromCookieHeader(cookieHeader);
  } catch {
    return undefined;
  }
}

export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) { super(message); this.status = status; }
}

export async function serverApi<T>(path: string, options: RequestInit = {}): Promise<T> {
  const token = await getToken();
  const res = await fetch(`${API_URL}${path}`, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...options.headers,
    },
    cache: 'no-store',
  });
  if (res.status === 401) throw new ApiError('UNAUTHORIZED', 401);
  const data = await res.json().catch(() => ({} as any));
  if (!res.ok) throw new ApiError(data.error || 'API error', res.status);
  return data;
}

/**
 * Get the current user — decoded from JWT payload (no API round-trip needed).
 * The middleware already verified the signature, so payload data is trustworthy.
 */
export async function getServerUser() {
  try {
    const token = await getToken();
    const authDisabled = process.env.NEXT_PUBLIC_AUTH_DISABLED === 'true';
    const tokenPayload = token ? decodeJwtPayload(token) : null;
    const tokenOk =
      !!tokenPayload?.sub &&
      !(typeof tokenPayload.exp === 'number' && Date.now() / 1000 > tokenPayload.exp);
    if (authDisabled && !tokenOk) {
      // Login disabled: the API runs every request as the company owner.
      // Never return null here: the layout would redirect to /auth/login, which
      // the middleware redirects straight back to /dashboard (a redirect loop).
      const fallback = {
        id: 'owner',
        email: 'owner@hrindustries',
        full_name: 'Owner',
        role: 'owner',
        company_id: '',
        partner_id: null as string | null,
        avatar_url: null,
        permissions: [] as string[],
      };
      try {
        const res = await fetch(`${API_URL}/api/v1/auth/me`, { cache: 'no-store' });
        if (!res.ok) return fallback;
        const u = ((await res.json()) as any)?.user;
        if (!u) return fallback;
        return {
          id: u.id as string,
          email: u.email as string,
          full_name: (u.full_name as string | undefined) ?? (u.email as string),
          role: u.role as string,
          company_id: u.company_id as string,
          partner_id: (u.partner_id as string | null) ?? null,
          avatar_url: null,
          permissions: [] as string[],
        };
      } catch {
        return fallback;
      }
    }
    if (!token) return null;
    const payload = decodeJwtPayload(token);
    if (!payload || !payload.sub) return null;
    // Validate expiry one more time
    const exp = payload.exp as number | undefined;
    if (exp && Date.now() / 1000 > exp) return null;
    return {
      id: payload.sub as string,
      email: payload.email as string,
      full_name: (payload.full_name as string | undefined) ?? (payload.email as string),
      role: payload.role as string,
      company_id: payload.company_id as string,
      partner_id: payload.partner_id as string | null,
      avatar_url: null,
      permissions: [],
    };
  } catch {
    return null;
  }
}

/** True only when the API answered "<thing> not found". Outages and proxy errors are not "missing". */
export function isMissing(err: unknown): boolean {
  return err instanceof ApiError && err.status === 404 && /not found/i.test(err.message);
}
