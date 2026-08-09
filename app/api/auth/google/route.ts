import { NextResponse } from 'next/server';
import { getGoogleAuthUrl, isGoogleConfigured } from '@/lib/auth/google';

export async function GET(request: Request) {
  const { origin } = new URL(request.url);
  if (!isGoogleConfigured()) {
    return NextResponse.redirect(`${origin}/login?error=google_not_configured`);
  }
  const redirectUri = `${origin}/auth/callback`;
  return NextResponse.redirect(getGoogleAuthUrl(redirectUri));
}
