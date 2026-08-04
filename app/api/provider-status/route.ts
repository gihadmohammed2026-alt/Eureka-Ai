import { NextResponse } from 'next/server';
export const runtime = 'nodejs';
export async function GET() {
  const apiKey = process.env.OPENROUTER_API_KEY;
  if (!apiKey) return NextResponse.json({ configured: false, healthy: false, message: 'OPENROUTER_API_KEY is missing' }, { status: 503 });
  const started = Date.now();
  try {
    const response = await fetch('https://openrouter.ai/api/v1/auth/key', { headers: { Authorization: `Bearer ${apiKey}` }, cache: 'no-store' });
    const data = await response.json().catch(() => null) as { data?: { label?: string; usage?: number; limit?: number | null; limit_remaining?: number | null }; error?: { message?: string } } | null;
    if (!response.ok) return NextResponse.json({ configured: true, healthy: false, status: response.status, message: data?.error?.message ?? 'OpenRouter rejected the key' }, { status: 502 });
    return NextResponse.json({ configured: true, healthy: true, latencyMs: Date.now() - started, usage: data?.data?.usage ?? null, limit: data?.data?.limit ?? null, remaining: data?.data?.limit_remaining ?? null });
  } catch { return NextResponse.json({ configured: true, healthy: false, message: 'Could not connect to OpenRouter' }, { status: 502 }); }
}

