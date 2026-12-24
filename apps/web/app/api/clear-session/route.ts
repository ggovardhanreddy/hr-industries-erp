import { type NextRequest, NextResponse } from 'next/server';

export const runtime = 'edge';

/**
 * GET /api/clear-session
 * Route Handler — safely deletes the hrg_session cookie and redirects to login.
 * Used by the app layout when getServerUser() returns null for a structurally-valid
 * token (e.g. JWT_SECRET rotated), breaking the middleware redirect loop.
 */
export function GET(request: NextRequest) {
  const response = NextResponse.redirect(new URL('/auth/login', request.url));
  response.cookies.delete('hrg_session');
  return response;
}
