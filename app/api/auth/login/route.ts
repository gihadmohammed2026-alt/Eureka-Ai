import { NextResponse } from 'next/server';
import { z } from 'zod';
import { isAllowedEmail, normalizeEmail } from '@/lib/auth/domain';
import { verifyPassword } from '@/lib/auth/users';
import { createSessionToken, isAuthConfigured, SESSION_COOKIE_NAME } from '@/lib/auth/session';

export const runtime = 'nodejs';

const requestSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
});

export async function POST(request: Request) {
  if (process.env.PASSWORD_AUTH_ENABLED !== 'true') {
    return NextResponse.json({ error: 'Password sign-in is disabled. Use a magic link.' }, { status: 410 });
  }
  if (!isAuthConfigured()) {
    return NextResponse.json({ error: 'Login is not configured on this server.' }, { status: 503 });
  }

  const parsed = requestSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: 'Enter your email and password.' }, { status: 400 });
  }

  const { password } = parsed.data;
  const email = normalizeEmail(parsed.data.email);
  if (!isAllowedEmail(email) || !verifyPassword(email, password)) {
    return NextResponse.json({ error: 'Invalid email or password.' }, { status: 401 });
  }

  const token = await createSessionToken(email);
  const response = NextResponse.json({ ok: true });
  response.cookies.set(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
    maxAge: 60 * 60 * 24 * 30,
  });
  return response;
}
