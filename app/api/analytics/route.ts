import { NextRequest, NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { isAllowedEmail } from '@/lib/auth/domain';
import { buildUserAccess } from '@/lib/auth/access';
import { getServerSupabase, resolveUserAccess } from '@/lib/auth/access-server';
import { isAuthConfigured, SESSION_COOKIE_NAME, verifySessionToken } from '@/lib/auth/session';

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
  const supabase = getServerSupabase();
  if (!supabase) return NextResponse.json({ error: 'Server analytics storage is not configured.' }, { status: 503 });

  const { email } = identity;
  const access = identity.demoMode ? buildUserAccess('owner') : await resolveUserAccess(email);
  const rawDays = Number(request.nextUrl.searchParams.get('days') ?? 30);
  const days = Number.isFinite(rawDays) ? Math.min(Math.max(Math.trunc(rawDays), 1), 365) : 30;
  const conversationId = request.nextUrl.searchParams.get('conversationId');
  const since = new Date(Date.now() - days * 86400000).toISOString();
  let query = supabase.from('usage_events').select('*').gte('created_at', since).order('created_at', { ascending: true });

  if (conversationId) query = query.eq('conversation_id', conversationId);
  if (access.analyticsScope === 'own') query = query.ilike('actor_email', email);
  if (access.analyticsScope === 'team') {
    query = access.teamId ? query.eq('team_id', access.teamId) : query.ilike('actor_email', email);
  }
  if (access.analyticsScope === 'organization' && access.organizationId) {
    query = query.eq('organization_id', access.organizationId);
  }

  const { data, error } = await query;
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  const events = access.canViewBilling
    ? data ?? []
    : (data ?? []).map((event) => ({ ...event, cost: 0, baseline_cost: 0, savings: 0 }));
  return NextResponse.json({ events, scope: access.analyticsScope });
}

export async function POST(request: NextRequest) {
  const identity = await currentIdentity();
  if (!identity) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const supabase = getServerSupabase();
  if (!supabase) return NextResponse.json({ error: 'Server analytics storage is not configured.' }, { status: 503 });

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
  const { error } = await supabase.from('usage_events').insert(allowed);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ ok: true }, { status: 201 });
}
