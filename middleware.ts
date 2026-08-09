import { createServerClient } from '@supabase/ssr';
import { NextResponse, type NextRequest } from 'next/server';

const EUREKA_EMAIL_DOMAIN = '@eureka-digital.co.uk';

// Paths reachable without a session: the login page itself, the OAuth
// callback that creates the session, and the two diagnostic probes that
// uptime monitors hit without a browser session.
const PUBLIC_PATHS = ['/login', '/auth/callback', '/api/health', '/api/ready'];

function isSupabaseConfigured() {
  return Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY);
}

export async function middleware(request: NextRequest) {
  // Without Supabase configured there is nowhere to store a session, so the
  // app keeps working in its original open/local-demo mode.
  if (!isSupabaseConfigured()) {
    return NextResponse.next();
  }

  const { pathname } = request.nextUrl;
  const isPublicPath = PUBLIC_PATHS.some((path) => pathname === path || pathname.startsWith(`${path}/`));

  let response = NextResponse.next({ request });
  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
          response = NextResponse.next({ request });
          cookiesToSet.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
        },
      },
    }
  );

  const { data: { user } } = await supabase.auth.getUser();
  const isAllowed = Boolean(user?.email?.toLowerCase().endsWith(EUREKA_EMAIL_DOMAIN));

  if (isPublicPath) {
    // A signed-in, allowed user has no reason to see the login page again.
    if (pathname === '/login' && user && isAllowed) {
      const url = request.nextUrl.clone();
      url.pathname = '/';
      return NextResponse.redirect(url);
    }
    return response;
  }

  if (!user || !isAllowed) {
    if (user && !isAllowed) {
      // A real session exists but for a non-Eureka account — don't leave it lying around.
      await supabase.auth.signOut();
    }
    const url = request.nextUrl.clone();
    url.pathname = '/login';
    return NextResponse.redirect(url);
  }

  return response;
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico|brand/).*)'],
};
