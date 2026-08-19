import { NextResponse } from 'next/server';
import { z } from 'zod';
import { isAllowedEmail } from '@/lib/auth/domain';
import { consumeMobileExchangeCode } from '@/lib/auth/mobile';
import { createSessionToken, SESSION_TTL_MS } from '@/lib/auth/session';
import { ensureUser } from '@/lib/auth/users';

export const runtime = 'nodejs';

const schema = z.object({
  code: z.string().regex(/^[A-Za-z0-9_-]{43,128}$/),
  codeVerifier: z.string().regex(/^[A-Za-z0-9_-]{43,128}$/),
});

export async function POST(request: Request) {
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid mobile sign-in request.' }, { status: 400 });
  }

  const result = consumeMobileExchangeCode(parsed.data.code, parsed.data.codeVerifier);
  if (!result || !isAllowedEmail(result.email)) {
    return NextResponse.json({ error: 'This mobile sign-in code is invalid or expired.' }, { status: 401 });
  }

  ensureUser(result.email);
  const expiresAtMs = Date.now() + SESSION_TTL_MS;
  const sessionToken = await createSessionToken(result.email, expiresAtMs);
  return NextResponse.json({
    ok: true,
    email: result.email,
    sessionToken,
    expiresAt: new Date(expiresAtMs).toISOString(),
  });
}
