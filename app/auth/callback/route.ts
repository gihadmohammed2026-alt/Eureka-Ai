import { NextResponse } from 'next/server';
import { exchangeGoogleCode } from '@/lib/auth/google';
import { isAllowedEmail } from '@/lib/auth/domain';
import { createSessionToken, SESSION_COOKIE_NAME } from '@/lib/auth/session';
import { getPublicOrigin } from '@/lib/auth/origin';

export const runtime = 'nodejs';

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const origin = getPublicOrigin(request);
  const code = searchParams.get('code');
  if (!code) {
    return NextResponse.redirect(`${origin}/login?error=auth`);
  }

  const result = await exchangeGoogleCode(code, `${origin}/auth/callback`);
  if (!result) {
    return NextResponse.redirect(`${origin}/login?error=auth`);
  }

  if (!isAllowedEmail(result.email)) {
    return NextResponse.redirect(`${origin}/login?error=domain`);
  }

  const token = await createSessionToken(result.email);
  const response = NextResponse.redirect(`${origin}/`);
  response.cookies.set(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
    maxAge: 60 * 60 * 24 * 30,
  });
  return response;
}
