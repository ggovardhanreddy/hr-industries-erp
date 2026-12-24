import { headers } from 'next/headers';

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'https://hrgroups-api.govardhan-reddy-g-94.workers.dev';

export async function serverApi<T>(path: string, options: RequestInit = {}): Promise<T> {
  // Read from x-auth-token injected by middleware — works reliably on Cloudflare Pages.
  // cookies() from next/headers does NOT work in CF Pages edge runtime.
  const headerStore = await headers();
  const token = headerStore.get('x-auth-token') ?? undefined;
  const res = await fetch(`${API_URL}${path}`, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...options.headers,
    },
    cache: 'no-store',
  });
  if (res.status === 401) throw new Error('UNAUTHORIZED');
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'API error');
  return data;
}

export async function getServerUser() {
  try {
    const data = await serverApi<{ success: boolean; user: any }>('/api/v1/auth/me');
    return data.success ? data.user : null;
  } catch {
    return null;
  }
}
