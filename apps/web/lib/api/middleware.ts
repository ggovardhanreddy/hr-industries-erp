import { NextRequest, NextResponse } from 'next/server';

/** Decode JWT payload and check if it's expired — no secret needed */
function isTokenAlive(token: string): boolean {
  try {
    const parts = token.split('.');
    if (parts.length !== 3) return false;
    // Base64url → Base64 (replace chars + add required padding)
    const b64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
    const padded = b64 + '=='.slice(0, (4 - (b64.length % 4)) % 4);
    const payload = JSON.parse(atob(padded)) as { exp?: number };
    if (!payload.exp) return false;
    // Allow 10s clock skew
    return Date.now() / 1000 < payload.exp - 10;
  } catch {
    return false;
  }
}

/**
 * Public marketing routes — no auth required.
 * Matches exact paths or prefixes (e.g. /about, /about/anything).
 */
const PUBLIC_PATHS = ['/', '/about', '/farm', '/operations', '/contact', '/install'];

function isPublicPath(pathname: string): boolean {
  if (PUBLIC_PATHS.includes(pathname)) return true;
  // Allow sub-paths of public marketing pages
  return PUBLIC_PATHS.slice(1).some((p) => pathname.startsWith(p + '/'));
}

/** JWT cookie auth guard */
export async function updateSession(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // Skip static assets and internal API routes immediately
  if (
    pathname.startsWith('/_next') ||
    pathname.startsWith('/api/') ||
    pathname.startsWith('/favicon') ||
    /\.(svg|png|jpg|jpeg|gif|webp|ico|css|js|woff2?|webmanifest)$/.test(pathname)
  ) {
    return NextResponse.next();
  }

  // ── Public marketing pages — always accessible without auth ──
  if (isPublicPath(pathname)) {
    return NextResponse.next();
  }

  // Login disabled (NEXT_PUBLIC_AUTH_DISABLED=true): never redirect to the login page.
  if (process.env.NEXT_PUBLIC_AUTH_DISABLED === 'true') {
    if (pathname.startsWith('/auth')) {
      return NextResponse.redirect(new URL('/dashboard', request.url));
    }
    return NextResponse.next();
  }

  // Read token from cookie — works reliably in middleware
  const rawToken = request.cookies.get('hrg_session')?.value;
  const isAuthRoute = pathname.startsWith('/auth');

  // Check if the token is actually valid (not just present)
  const hasValidToken = !!rawToken && isTokenAlive(rawToken);

  // Token exists but is expired/malformed → clear it and redirect to login
  if (rawToken && !hasValidToken) {
    const response = NextResponse.redirect(new URL('/auth/login', request.url));
    response.cookies.delete('hrg_session');
    return response;
  }

  // No valid token and not on an auth page → redirect to login
  if (!hasValidToken && !isAuthRoute) {
    return NextResponse.redirect(new URL('/auth/login', request.url));
  }

  // Valid token on an auth page → redirect to dashboard
  if (hasValidToken && isAuthRoute) {
    return NextResponse.redirect(new URL('/dashboard', request.url));
  }

  // ── Inject token into a request header so server components can read it
  // via headers() — more reliable than cookies() on Cloudflare Pages edge
  if (hasValidToken && rawToken) {
    const requestHeaders = new Headers(request.headers);
    requestHeaders.set('x-auth-token', rawToken);
    return NextResponse.next({ request: { headers: requestHeaders } });
  }

  return NextResponse.next();
}
