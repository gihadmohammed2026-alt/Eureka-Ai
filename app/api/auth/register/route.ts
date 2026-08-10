import { NextResponse } from 'next/server';
import { z } from 'zod';
import { isAllowedEmail, normalizeEmail } from '@/lib/auth/domain';
import { createUser, findUserByEmail } from '@/lib/auth/users';
import { createSessionToken, isAuthConfigured, SESSION_COOKIE_NAME } from '@/lib/auth/session';

export const runtime = 'nodejs';

const requestSchema = z.object({
  email: z.string().email(),
  password: z.string().min(8),
});

export async function POST(request: Request) {
  if (process.env.PASSWORD_AUTH_ENABLED !== 'true') {
    return NextResponse.json({ error: 'Password registration is disabled. Use a magic link.' }, { status: 410 });
  }
  if (!isAuthConfigured()) {
    return NextResponse.json({ error: 'Login is not configured on this server.' }, { status: 503 });
  }

  const parsed = requestSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: 'Enter a valid email and a password of at least 8 characters.' }, { status: 400 });
  }

  const { password } = parsed.data;
  const email = normalizeEmail(parsed.data.email);
  if (!isAllowedEmail(email)) {
    return NextResponse.json({ error: 'Only @eureka-digital.co.uk email addresses are allowed.' }, { status: 403 });
  }
  if (findUserByEmail(email)) {
    return NextResponse.json({ error: 'An account with this email already exists.' }, { status: 409 });
  }

  let token: string;
  try {
    createUser(email, password);
    token = await createSessionToken(email);
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Could not create the account.';
    const status = message.includes('already exists') ? 409 : 500;
    return NextResponse.json({ error: message }, { status });
  }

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
