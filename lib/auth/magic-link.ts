import { createHmac, randomBytes, timingSafeEqual } from 'node:crypto';

const MAGIC_LINK_TTL_MS = 15 * 60 * 1000;

export interface MobileMagicLinkPayload {
  redirectUri: string;
  codeChallenge: string;
  state: string;
}

interface MagicLinkPayload {
  email: string;
  exp: number;
  nonce: string;
  purpose: 'magic-link';
  mobile?: MobileMagicLinkPayload;
}

function signingSecret() {
  const secret = process.env.AUTH_SECRET;
  if (!secret) throw new Error('AUTH_SECRET is not configured');
  return secret;
}

function sign(payload: string) {
  return createHmac('sha256', signingSecret()).update(payload).digest('base64url');
}

export function createMagicLinkToken(email: string, mobile?: MobileMagicLinkPayload) {
  const payload: MagicLinkPayload = {
    email,
    exp: Date.now() + MAGIC_LINK_TTL_MS,
    nonce: randomBytes(16).toString('base64url'),
    purpose: 'magic-link',
    ...(mobile ? { mobile } : {}),
  };
  const encoded = Buffer.from(JSON.stringify(payload)).toString('base64url');
  return `${encoded}.${sign(encoded)}`;
}

export function verifyMagicLinkToken(token: string | null) {
  if (!token) return null;
  const [encoded, signature] = token.split('.');
  if (!encoded || !signature) return null;
  try {
    const expected = Buffer.from(sign(encoded));
    const received = Buffer.from(signature);
    if (expected.length !== received.length || !timingSafeEqual(expected, received)) return null;
    const payload = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8')) as MagicLinkPayload;
    if (payload.purpose !== 'magic-link' || typeof payload.email !== 'string' || payload.exp < Date.now()) return null;
    if (payload.mobile && (
      payload.mobile.redirectUri !== 'reeka:///auth/callback' ||
      typeof payload.mobile.codeChallenge !== 'string' ||
      typeof payload.mobile.state !== 'string'
    )) return null;
    return { email: payload.email, mobile: payload.mobile };
  } catch {
    return null;
  }
}
