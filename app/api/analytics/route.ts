import { NextRequest, NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { isAllowedEmail } from '@/lib/auth/domain';
import { buildUserAccess } from '@/lib/auth/access';
import { resolveUserAccess } from '@/lib/auth/access-server';
import { isAuthConfigured, SESSION_COOKIE_NAME, verifySessionToken } from '@/lib/auth/session';
import { appendUsageEvent, readUsageEvents } from '@/lib/analytics-store-server';

export const runtime = 'nodejs';

async function currentIdentity(): Promise<{ email: string; demoMode: boolean } | null> {
  if (!isAuthConfigured()) return { email: 'local-demo@eureka-digital.co.uk', demoMode: true };
  const token = (await cookies()).get(SESSION_COOKIE_NAME)?.value;
  const session = await verifySessionToken(token);
  return session && isAllowedEmail(session.email)
    ? { email: session.email.toLowerCase(), demoMode: false }
    : null;
}

export async function GET(request: NextRequest) {
  const identity = await currentIdentity();
  if (!identity) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const { email } = identity;
  const access = identity.demoMode ? buildUserAccess('owner') : await resolveUserAccess(email);
  const rawDays = Number(request.nextUrl.searchParams.get('days') ?? 30);
  const days = Number.isFinite(rawDays) ? Math.min(Math.max(Math.trunc(rawDays), 1), 365) : 30;
  const conversationId = request.nextUrl.searchParams.get('conversationId');
  const since = Date.now() - days * 86400000;
  const data = readUsageEvents().filter((event) => {
    if (new Date(event.created_at).getTime() < since) return false;
    if (conversationId && event.conversation_id !== conversationId) return false;
    if (access.analyticsScope === 'own') return event.actor_email.toLowerCase() === email;
    if (access.analyticsScope === 'team') {
      return access.teamId ? event.team_id === access.teamId : event.actor_email.toLowerCase() === email;
    }
    return true;
  });
  const events = access.canViewBilling
    ? data
    : data.map((event) => ({ ...event, cost: 0, baseline_cost: 0, savings: 0 }));
  return NextResponse.json({ events, scope: access.analyticsScope });
}

export async function POST(request: NextRequest) {
  const identity = await currentIdentity();
  if (!identity) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const { email } = identity;
  const access = identity.demoMode ? buildUserAccess('owner') : await resolveUserAccess(email);
  const body = await request.json() as Record<string, unknown>;
  const allowed = {
    conversation_id: typeof body.conversation_id === 'string' ? body.conversation_id : null,
    category: typeof body.category === 'string' ? body.category : null,
    complexity: typeof body.complexity === 'string' ? body.complexity : null,
    provider: typeof body.provider === 'string' ? body.provider : null,
    model: typeof body.model === 'string' ? body.model : null,
    input_tokens: Number(body.input_tokens) || 0,
    output_tokens: Number(body.output_tokens) || 0,
    total_tokens: Number(body.total_tokens) || 0,
    cost: Number(body.cost) || 0,
    baseline_cost: Number(body.baseline_cost) || 0,
    savings: Number(body.savings) || 0,
    cache_hit: body.cache_hit === true,
    skill_hit: body.skill_hit === true,
    fallback_triggered: body.fallback_triggered === true,
    latency_ms: Number(body.latency_ms) || 0,
    actor_email: email,
    organization_id: access.organizationId,
    team_id: access.teamId,
  };
  appendUsageEvent({ ...allowed, organization_id: 'eureka-digital', team_id: access.teamId, actor_email: email });
  return NextResponse.json({ ok: true }, { status: 201 });
}
