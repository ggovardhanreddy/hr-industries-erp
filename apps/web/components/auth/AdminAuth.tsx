'use client';

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Loader2, Lock, X } from 'lucide-react';

export interface AdminInfo { id: string; username: string; display_name: string; must_change_password: boolean }
interface Ctx {
  admin: AdminInfo | null;
  ready: boolean;
  /** Resolves true if an administrator session exists (prompting for login if needed), false if cancelled. */
  requireAdmin: () => Promise<boolean>;
  logout: () => Promise<void>;
}
const AuthCtx = createContext<Ctx>({ admin: null, ready: false, requireAdmin: async () => false, logout: async () => {} });
export const useAdminAuth = () => useContext(AuthCtx);

// ── Module state shared with the fetch interceptor ───────────────────────────
const API_HOST = process.env.NEXT_PUBLIC_API_URL || 'https://hrgroups-api.govardhan-reddy-g-94.workers.dev';
let csrf: string | null = null;
let currentAdmin: AdminInfo | null = null;
let promptLogin: (() => Promise<boolean>) | null = null;
let onChange: ((a: AdminInfo | null) => void) | null = null;
let origFetch: typeof fetch | null = null;
let installed = false;

function setSession(a: AdminInfo | null, token: string | null) {
  currentAdmin = a; csrf = a ? token : null; onChange?.(a);
}
async function refreshSession(): Promise<AdminInfo | null> {
  try {
    const r = await origFetch!('/api/v1/auth/me', { credentials: 'same-origin', cache: 'no-store' });
    const j = await r.json();
    setSession(j?.data?.admin ?? null, j?.data?.csrf_token ?? null);
  } catch { /* offline: leave state */ }
  return currentAdmin;
}
const toSameOrigin = (u: string) => (u.startsWith(API_HOST) ? u.slice(API_HOST.length) : u);
const isApi = (u: string) => u.startsWith(API_HOST + '/api/') || u.startsWith('/api/v1/');
const denied = () => new Response(JSON.stringify({ success: false, error: 'Administrator sign-in required', code: 'admin_required' }), { status: 401, headers: { 'content-type': 'application/json' } });

function installFetch() {
  if (installed || typeof window === 'undefined') return;
  installed = true;
  origFetch = window.fetch.bind(window);
  window.fetch = async (input: RequestInfo | URL, init?: RequestInit) => {
    const raw = typeof input === 'string' ? input : input instanceof URL ? input.href : null;
    if (!raw || !isApi(raw)) return origFetch!(input as any, init);
    const path = toSameOrigin(raw);
    const method = (init?.method ?? 'GET').toUpperCase();
    const mutation = !['GET', 'HEAD', 'OPTIONS'].includes(method);
    const isAuthCall = path.startsWith('/api/v1/auth/login') || path.startsWith('/api/v1/auth/logout') || path.startsWith('/api/v1/auth/me');

    const send = () => {
      const headers = new Headers(init?.headers);
      headers.delete('Authorization'); // the session is an HttpOnly cookie; never a JS-visible token
      if (mutation && csrf) headers.set('X-CSRF-Token', csrf);
      return origFetch!(path, { ...init, method, headers, credentials: 'same-origin' });
    };

    if (mutation && !isAuthCall) {
      if (!currentAdmin) await refreshSession();
      if (!currentAdmin) { // ask BEFORE sending: public users never reach the API with a write
        if (!promptLogin || !(await promptLogin())) return denied();
      }
    }
    let res = await send();
    if (mutation && !isAuthCall && (res.status === 401 || res.status === 403)) {
      const body = await res.clone().json().catch(() => null);
      if (body?.code === 'admin_required' || /csrf/i.test(body?.error ?? '')) {
        setSession(null, null); await refreshSession();
        if (!currentAdmin && promptLogin && (await promptLogin())) res = await send();
        else if (currentAdmin) res = await send();
      }
    }
    return res;
  };
}

export function AdminAuthProvider({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const [admin, setAdmin] = useState<AdminInfo | null>(null);
  const [ready, setReady] = useState(false);
  const [open, setOpen] = useState(false);
  const waiters = useRef<Array<(ok: boolean) => void>>([]);

  useEffect(() => {
    installFetch();
    onChange = setAdmin;
    promptLogin = () => new Promise<boolean>((resolve) => { waiters.current.push(resolve); setOpen(true); });
    refreshSession().finally(() => setReady(true));
    return () => { onChange = null; promptLogin = null; };
  }, []);

  const settle = useCallback((ok: boolean) => {
    setOpen(false);
    waiters.current.splice(0).forEach((w) => w(ok));
    if (ok) router.refresh();
  }, [router]);

  const requireAdmin = useCallback(async () => {
    if (currentAdmin) return true;
    await refreshSession();
    if (currentAdmin) return true;
    return promptLogin ? promptLogin() : false;
  }, []);

  const logout = useCallback(async () => {
    try { await window.fetch('/api/v1/auth/logout', { method: 'POST' }); } catch { /* ignore */ }
    setSession(null, null);
    router.refresh();
    router.push('/dashboard');
  }, [router]);

  const value = useMemo(() => ({ admin, ready, requireAdmin, logout }), [admin, ready, requireAdmin, logout]);
  return (
    <AuthCtx.Provider value={value}>
      {children}
      {open && <LoginModal onDone={settle} />}
    </AuthCtx.Provider>
  );
}

export async function adminLogin(username: string, password: string): Promise<{ ok: true } | { ok: false; error: string }> {
  try {
    const r = await (origFetch ?? fetch)('/api/v1/auth/login', {
      method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username, password }),
    });
    const j = await r.json().catch(() => ({}));
    if (!r.ok || !j.success) return { ok: false, error: j.error || 'Sign-in failed' };
    setSession(j.data.admin, j.data.csrf_token);
    return { ok: true };
  } catch {
    return { ok: false, error: 'Unable to connect. Check your connection and try again.' };
  }
}

export function LoginModal({ onDone }: { onDone: (ok: boolean) => void }) {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    const k = (e: KeyboardEvent) => e.key === 'Escape' && onDone(false);
    window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k);
  }, [onDone]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault(); setBusy(true); setError(null);
    const r = await adminLogin(username.trim(), password);
    setBusy(false);
    if (r.ok) { setPassword(''); onDone(true); } else setError(r.error);
  };
  const input = 'w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-amber-500 bg-white text-gray-900';
  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/50 p-4" role="dialog" aria-modal="true" aria-labelledby="admin-login-title">
      <form onSubmit={submit} className="w-full max-w-sm bg-white rounded-2xl shadow-2xl p-6 space-y-4">
        <div className="flex items-start justify-between">
          <div className="flex items-center gap-2">
            <span className="p-2 rounded-lg bg-[#0B1F3A] text-[#C9A227]"><Lock className="w-4 h-4" /></span>
            <div>
              <h2 id="admin-login-title" className="font-semibold text-gray-900">Administrator sign-in</h2>
              <p className="text-xs text-gray-500">Required to add, edit, delete or upload.</p>
            </div>
          </div>
          <button type="button" onClick={() => onDone(false)} aria-label="Cancel" className="text-gray-400 hover:text-gray-600"><X className="w-4 h-4" /></button>
        </div>
        <label className="block text-sm text-gray-700">Username
          <input className={input + ' mt-1'} autoFocus autoComplete="username" value={username} onChange={(e) => setUsername(e.target.value)} required />
        </label>
        <label className="block text-sm text-gray-700">Password
          <input className={input + ' mt-1'} type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} required />
        </label>
        {error && <p role="alert" className="text-sm text-red-700 bg-red-50 rounded-lg px-3 py-2">{error}</p>}
        <div className="flex justify-end gap-2 pt-1">
          <button type="button" onClick={() => onDone(false)} className="px-4 py-2 text-sm rounded-lg border border-gray-300 text-gray-700 hover:bg-gray-50">Cancel</button>
          <button type="submit" disabled={busy} className="px-4 py-2 text-sm rounded-lg bg-[#0B1F3A] text-white hover:bg-[#12305a] disabled:opacity-60 inline-flex items-center gap-2">
            {busy && <Loader2 className="w-4 h-4 animate-spin" />}Sign in
          </button>
        </div>
      </form>
    </div>
  );
}
