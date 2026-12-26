import { NextRequest, NextResponse } from 'next/server';

/**
 * Page-level routing. The whole site is publicly viewable EXCEPT pages that show employee,
 * financial, document or audit data, which send visitors without an administrator cookie to the
 * sign-in page. This is a convenience redirect only: the cookie is not validated here.
 * Real enforcement is in the Worker API (every private read and every write needs a valid admin session).
 */
const ADMIN_ONLY_PAGES = [
  '/employees', '/finance', '/documents', '/partners', '/audit', '/settings',
  '/sales', '/approvals', '/reports/finance', '/dashboard',
  '/bank', '/bills', '/invoices', '/payments', '/milk-sales', '/backups', '/notifications',
];

const needsAdmin = (pathname: string) =>
  ADMIN_ONLY_PAGES.some((p) => pathname === p || pathname.startsWith(p + '/'));

export async function updateSession(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // ── Host canonicalisation (custom domain) ───────────────────────────────────
  // www.hrgroups.dev -> https://hrgroups.dev (permanent, path and query preserved).
  const host = (request.headers.get('host') ?? '').toLowerCase();
  if (host === 'www.hrgroups.dev') {
    return NextResponse.redirect(`https://hrgroups.dev${pathname}${request.nextUrl.search}`, 301);
  }
  // Old address -> canonical domain. OFF unless the owner sets NEXT_PUBLIC_REDIRECT_OLD_HOST=true at build
  // time, which must only happen after https://hrgroups.dev has been verified. Never applied to /api/ or /_next/.
  if (
    process.env.NEXT_PUBLIC_REDIRECT_OLD_HOST === 'true' &&
    host === 'hrgroups.pages.dev' &&
    !pathname.startsWith('/api/') &&
    !pathname.startsWith('/_next')
  ) {
    return NextResponse.redirect(`https://hrgroups.dev${pathname}${request.nextUrl.search}`, 308);
  }

  if (
    pathname.startsWith('/_next') ||
    pathname.startsWith('/api/') ||
    pathname.startsWith('/favicon') ||
    /\.(svg|png|jpg|jpeg|gif|webp|ico|css|js|woff2?|webmanifest)$/.test(pathname)
  ) {
    return NextResponse.next();
  }

  const hasAdminCookie = !!request.cookies.get('hrg_admin')?.value;

  // Signed-in admin opening the sign-in page: send them on.
  if (pathname.startsWith('/auth/login') && hasAdminCookie) {
    return NextResponse.redirect(new URL(request.nextUrl.searchParams.get('next') || '/dairy', request.url));
  }

  if (needsAdmin(pathname) && !hasAdminCookie) {
    const url = new URL('/auth/login', request.url);
    url.searchParams.set('next', pathname + request.nextUrl.search);
    return NextResponse.redirect(url);
  }

  return NextResponse.next();
}
