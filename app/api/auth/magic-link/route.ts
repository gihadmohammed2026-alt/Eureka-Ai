import { NextResponse } from 'next/server';
import { z } from 'zod';
import { isAllowedEmail, normalizeEmail } from '@/lib/auth/domain';
import { createMagicLinkToken } from '@/lib/auth/magic-link';
import { isMailConfigured, sendMagicLink } from '@/lib/auth/mail';
import { getPublicOrigin } from '@/lib/auth/origin';
import { isAuthConfigured } from '@/lib/auth/session';

export const runtime = 'nodejs';

const mobileSchema = z.object({
  redirectUri: z.literal('reeka:///auth/callback'),
  codeChallenge: z.string().regex(/^[A-Za-z0-9_-]{43,128}$/),
  state: z.string().regex(/^[A-Za-z0-9_-]{16,256}$/),
});
const requestSchema = z.object({
  email: z.string().email(),
  mobile: mobileSchema.optional(),
});
const recentRequests = new Map<string, number>();

export async function POST(request: Request) {
  if (!isAuthConfigured() || !isMailConfigured()) {
    return NextResponse.json({ error: 'Magic-link sign-in is not configured on this server.' }, { status: 503 });
  }
  const parsed = requestSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: 'Enter a valid work email.' }, { status: 400 });
  const email = normalizeEmail(parsed.data.email);
  if (!isAllowedEmail(email)) {
    return NextResponse.json({ error: 'Only @eureka-digital.co.uk email addresses are allowed.' }, { status: 403 });
  }

  const ip = request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'unknown';
  const rateKey = `${ip}:${email}`;
  const lastRequest = recentRequests.get(rateKey) ?? 0;
  if (Date.now() - lastRequest < 60_000) {
    return NextResponse.json({ error: 'Please wait one minute before requesting another link.' }, { status: 429 });
  }
  recentRequests.set(rateKey, Date.now());

  const token = createMagicLinkToken(email, parsed.data.mobile);
  const link = `${getPublicOrigin(request)}/api/auth/magic-link/verify?token=${encodeURIComponent(token)}`;
  try {
    await sendMagicLink(email, link);
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error('Magic-link email failed', error);
    recentRequests.delete(rateKey);
    return NextResponse.json({ error: 'The sign-in email could not be sent. Check the mail server configuration.' }, { status: 502 });
  }
}
