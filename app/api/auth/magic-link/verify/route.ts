import { NextResponse } from 'next/server';
import { isAllowedEmail } from '@/lib/auth/domain';
import { verifyMagicLinkToken } from '@/lib/auth/magic-link';
import { getPublicOrigin } from '@/lib/auth/origin';
import { createSessionToken, SESSION_COOKIE_NAME } from '@/lib/auth/session';
import { ensureSignedInUser } from '@/lib/auth/users';

export const runtime = 'nodejs';

export async function GET(request: Request) {
  const origin = getPublicOrigin(request);
  const token = new URL(request.url).searchParams.get('token');
  const result = verifyMagicLinkToken(token);
  if (!result || !isAllowedEmail(result.email)) {
    return NextResponse.redirect(`${origin}/login?error=magic_link_invalid`);
  }

  ensureSignedInUser(result.email);
  const sessionToken = await createSessionToken(result.email);
  const response = NextResponse.redirect(`${origin}/`);
  response.cookies.set(SESSION_COOKIE_NAME, sessionToken, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
    maxAge: 60 * 60 * 24 * 30,
  });
  return response;
}
