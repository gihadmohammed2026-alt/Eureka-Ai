import { NextResponse } from 'next/server';
import { authorize } from '@/lib/auth/authorize';
import { listAuditEvents } from '@/lib/auth/audit';

export const runtime = 'nodejs';

export async function GET() {
  const authorization = await authorize('audit.read');
  if (authorization.response) return authorization.response;
  return NextResponse.json({ events: listAuditEvents() });
}
