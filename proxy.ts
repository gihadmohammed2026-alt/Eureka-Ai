import { NextResponse, type NextRequest } from 'next/server';
import { verifySessionToken, isAuthConfigured, SESSION_COOKIE_NAME } from '@/lib/auth/session';
import { isAllowedEmail } from '@/lib/auth/domain';

// Paths reachable without a session: the login page itself, every auth API
// route, the OAuth callback, and the two diagnostic probes that uptime
// monitors hit without a browser session. The privacy page must also remain
// public so app-store reviewers and users can read it without an account.
const PUBLIC_PATHS = ['/login', '/privacy', '/auth/callback', '/api/auth/', '/api/health', '/api/ready'];

export async function proxy(request: NextRequest) {
  // Open demo mode is a development convenience only. Production must never
  // expose the application when session signing is not configured.
  if (!isAuthConfigured() && process.env.NODE_ENV !== 'production') {
    return NextResponse.next();
  }

  const { pathname } = request.nextUrl;
  const isPublicPath = PUBLIC_PATHS.some((path) => pathname === path || pathname.startsWith(path));

  const token = request.cookies.get(SESSION_COOKIE_NAME)?.value;
  const session = await verifySessionToken(token);
  const isAllowed = isAllowedEmail(session?.email);

  if (isPublicPath) {
    // A signed-in, allowed user has no reason to see the login page again.
    if (pathname === '/login' && session && isAllowed) {
      const url = request.nextUrl.clone();
      url.pathname = '/';
      return NextResponse.redirect(url);
    }
    return NextResponse.next();
  }

  if (!session || !isAllowed) {
    if (pathname.startsWith('/api/')) {
      return NextResponse.json(
        { error: 'Your session has expired. Please sign in again.' },
        { status: 401 }
      );
    }
    const url = request.nextUrl.clone();
    url.pathname = '/login';
    return NextResponse.redirect(url);
  }

  return NextResponse.next();
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico|brand/).*)'],
};
