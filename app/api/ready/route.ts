import { NextResponse } from 'next/server';
export const runtime = 'nodejs';
export async function GET() { const configured = Boolean(process.env.OPENROUTER_API_KEY); return NextResponse.json({ status: configured ? 'ready' : 'not_ready', openrouterConfigured: configured, storage: process.env.NEXT_PUBLIC_SUPABASE_URL ? 'supabase' : 'browser' }, { status: configured ? 200 : 503 }); }
