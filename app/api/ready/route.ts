import { NextResponse } from 'next/server';
import { isAuthConfigured } from '@/lib/auth/session';

export const runtime = 'nodejs';

export async function GET() {
  const openrouterConfigured = Boolean(process.env.OPENROUTER_API_KEY);
  const authConfigured = isAuthConfigured();
  const ready = openrouterConfigured && authConfigured;
  return NextResponse.json({
    status: ready ? 'ready' : 'not_ready',
    openrouterConfigured,
    authConfigured,
    storage: process.env.NEXT_PUBLIC_SUPABASE_URL ? 'supabase' : 'server-json',
  }, { status: ready ? 200 : 503 });
}
