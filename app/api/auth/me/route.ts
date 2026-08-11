import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { verifySessionToken, SESSION_COOKIE_NAME, isAuthConfigured } from '@/lib/auth/session';
import { isAllowedEmail } from '@/lib/auth/domain';

export const runtime = 'nodejs';

export async function GET() {
  // Without AUTH_SECRET configured, proxy.ts already runs the app in open
  // local-demo mode; mirror that here instead of forcing a login the app
  // has no way to satisfy.
  if (!isAuthConfigured()) {
    return NextResponse.json({ email: null, demoMode: true });
  }

  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  const session = await verifySessionToken(token);
  const email = session && isAllowedEmail(session.email) ? session.email : null;
  return NextResponse.json({ email, demoMode: false }, { status: email ? 200 : 401 });
}
