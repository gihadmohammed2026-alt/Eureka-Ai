import { NextResponse } from 'next/server';
import { getGoogleAuthUrl, isGoogleConfigured } from '@/lib/auth/google';
import { getPublicOrigin } from '@/lib/auth/origin';

export async function GET(request: Request) {
  const origin = getPublicOrigin(request);
  if (!isGoogleConfigured()) {
    return NextResponse.redirect(`${origin}/login?error=google_not_configured`);
  }
  const redirectUri = `${origin}/auth/callback`;
  return NextResponse.redirect(getGoogleAuthUrl(redirectUri));
}
