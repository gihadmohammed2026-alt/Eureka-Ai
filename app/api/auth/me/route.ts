import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { verifySessionToken, SESSION_COOKIE_NAME } from '@/lib/auth/session';
import { isAllowedEmail } from '@/lib/auth/domain';

export const runtime = 'nodejs';

export async function GET() {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  const session = await verifySessionToken(token);
  const email = session && isAllowedEmail(session.email) ? session.email : null;
  return NextResponse.json({ email }, { status: email ? 200 : 401 });
}
