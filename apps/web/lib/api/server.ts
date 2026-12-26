import { headers } from 'next/headers';

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'https://hrgroups-api.govardhan-reddy-g-94.workers.dev';

/** The administrator session cookie is forwarded to the Worker, which validates it. */
async function getAdminCookie(): Promise<string | undefined> {
  try {
    const raw = (await headers()).get('cookie') ?? '';
    const m = raw.match(/(?:^|;\s*)(hrg_admin=[^;]+)/);
    return m?.[1];
  } catch {
    return undefined;
  }
}

export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) { super(message); this.status = status; }
}

export async function serverApi<T>(path: string, options: RequestInit = {}): Promise<T> {
  const cookie = await getAdminCookie();
  const res = await fetch(`${API_URL}${path}`, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...(cookie ? { Cookie: cookie } : {}),
      ...options.headers,
    },
    cache: 'no-store',
  });
  if (res.status === 401) throw new ApiError('UNAUTHORIZED', 401);
  const data = await res.json().catch(() => ({} as any));
  if (!res.ok) throw new ApiError(data.error || 'API error', res.status);
  return data;
}

export interface ServerUser {
  id: string; email: string; full_name: string; role: string; company_id: string;
  partner_id: string | null; avatar_url: null; permissions: string[]; is_admin: boolean;
}

/**
 * Who is viewing? Never null: anonymous visitors are a read-only "Public viewer"
 * (the layout must not redirect them). Admin status comes from the Worker, which validates the cookie.
 */
export async function getServerUser(): Promise<ServerUser> {
  const viewer: ServerUser = {
    id: 'public', email: '', full_name: 'Public viewer', role: 'public',
    company_id: '', partner_id: null, avatar_url: null, permissions: [], is_admin: false,
  };
  try {
    const cookie = await getAdminCookie();
    if (!cookie) return viewer;
    const res = await fetch(`${API_URL}/api/v1/auth/me`, { cache: 'no-store', headers: { Cookie: cookie } });
    const a = ((await res.json()) as any)?.data?.admin;
    if (!a) return viewer;
    return { ...viewer, id: a.id, email: a.username, full_name: a.display_name, role: 'owner', is_admin: true };
  } catch {
    return viewer;
  }
}

/** True only when the API answered "<thing> not found". Outages and proxy errors are not "missing". */
export function isMissing(err: unknown): boolean {
  return err instanceof ApiError && err.status === 404 && /not found/i.test(err.message);
}
