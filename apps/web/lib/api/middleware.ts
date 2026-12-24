import { NextRequest, NextResponse } from 'next/server';

export async function updateSession(request: NextRequest) {
  const token = request.cookies.get('hrg_session')?.value;
  const isAuthRoute = request.nextUrl.pathname.startsWith('/auth');
  const isPublic = request.nextUrl.pathname === '/' || request.nextUrl.pathname.startsWith('/_next');

  if (isPublic) return NextResponse.next();

  if (!token && !isAuthRoute) {
    return NextResponse.redirect(new URL('/auth/login', request.url));
  }

  if (token && isAuthRoute) {
    return NextResponse.redirect(new URL('/dashboard', request.url));
  }

  return NextResponse.next();
}
