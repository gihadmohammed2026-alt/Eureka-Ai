import { z } from 'zod';
import { authorize } from '@/lib/auth/authorize';
import { addUsageEvent, listUsageEvents } from '@/lib/auth/usage';

export const runtime = 'nodejs';
const schema = z.object({ conversation_id: z.string().nullable(), category: z.string().nullable(), complexity: z.string().nullable(), provider: z.string().nullable(), model: z.string().nullable(), input_tokens: z.number().nonnegative(), output_tokens: z.number().nonnegative(), total_tokens: z.number().nonnegative(), cost: z.number().nonnegative(), baseline_cost: z.number().nonnegative(), savings: z.number(), cache_hit: z.boolean(), skill_hit: z.boolean(), fallback_triggered: z.boolean(), latency_ms: z.number().nonnegative() });

export async function GET(request: Request) {
  const authorization = await authorize('chat.use');
  if (authorization.response) return authorization.response;
  const actor = authorization.user;
  const url = new URL(request.url);
  const days = Math.max(1, Math.min(Number(url.searchParams.get('days') || 30), 365));
  const conversationId = url.searchParams.get('conversationId');
  const cutoff = Date.now() - days * 86400000;
  const events = listUsageEvents().filter((event) => {
    if (new Date(event.created_at).getTime() < cutoff || (conversationId && event.conversation_id !== conversationId)) return false;
    if (actor.role === 'owner') return true;
    if ((actor.role === 'admin' || actor.role === 'manager') && actor.team) return event.team === actor.team;
    return event.email === actor.email.toLowerCase();
  });
  return Response.json({ events });
}

export async function POST(request: Request) {
  const authorization = await authorize('chat.use');
  if (authorization.response) return authorization.response;
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: 'Invalid usage event.' }, { status: 400 });
  return Response.json({ event: addUsageEvent({ ...parsed.data, email: authorization.user.email.toLowerCase(), team: authorization.user.team }) }, { status: 201 });
}
