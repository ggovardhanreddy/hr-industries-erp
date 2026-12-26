import type { NextRequest } from 'next/server';

export const runtime = 'edge';

/**
 * Same-origin proxy to the Worker API. It exists so the administrator session cookie can be
 * HttpOnly + SameSite=Strict on this site's own origin (a cookie set by workers.dev would be a
 * third-party cookie that browsers block, and would not be HttpOnly-safe for the SPA).
 * The Worker still performs ALL authentication and authorisation; this only forwards bytes.
 */
const API = process.env.NEXT_PUBLIC_API_URL || 'https://hrgroups-api.govardhan-reddy-g-94.workers.dev';
const FORWARD = ['content-type', 'cookie', 'authorization', 'x-csrf-token', 'x-confirm-delete', 'accept', 'user-agent', 'if-none-match', 'range'];

async function proxy(req: NextRequest) {
  const url = new URL(req.url);
  const headers = new Headers();
  for (const h of FORWARD) { const v = req.headers.get(h); if (v) headers.set(h, v); }
  headers.set('origin', url.origin);
  const ip = req.headers.get('cf-connecting-ip');
  if (ip) headers.set('x-forwarded-for', ip);
  headers.set('x-forwarded-proto', url.protocol.replace(':', ''));
  const hasBody = !['GET', 'HEAD'].includes(req.method);
  const res = await fetch(`${API}${url.pathname}${url.search}`, {
    method: req.method,
    headers,
    body: hasBody ? await req.arrayBuffer() : undefined,
    redirect: 'manual',
  });
  const out = new Headers(res.headers);
  out.delete('content-encoding');
  out.delete('content-length');
  out.delete('access-control-allow-origin');
  out.delete('access-control-allow-credentials');
  out.set('cache-control', out.get('cache-control') ?? 'no-store');
  return new Response(res.body, { status: res.status, headers: out });
}

export const GET = proxy;
export const POST = proxy;
export const PUT = proxy;
export const PATCH = proxy;
export const DELETE = proxy;
