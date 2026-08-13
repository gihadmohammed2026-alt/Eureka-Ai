import { z } from 'zod';
import { authorize } from '@/lib/auth/authorize';
import { importUserChats } from '@/lib/auth/chats';

export const runtime = 'nodejs';

const conversationSchema = z.object({ id: z.string().uuid(), title: z.string().max(200), pinned: z.boolean(), folder: z.string().nullable(), created_at: z.string(), updated_at: z.string() });
const messageSchema = z.object({ id: z.string().uuid(), conversationId: z.string().uuid(), role: z.enum(['user', 'assistant', 'system']), content: z.string().max(250_000), createdAt: z.number(), model: z.string().optional(), provider: z.string().optional(), tokens: z.number().optional(), cost: z.number().optional(), saved: z.number().optional(), viaSkill: z.boolean().optional(), viaCache: z.boolean().optional(), trace: z.unknown().optional() });
const schema = z.object({ conversations: z.array(conversationSchema).max(500), messages: z.array(messageSchema).max(20_000) });

export async function POST(request: Request) {
  const authorization = await authorize('chat.use');
  if (authorization.response) return authorization.response;
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: 'Invalid browser chat archive.' }, { status: 400 });
  return Response.json({ imported: importUserChats(authorization.user.email, parsed.data.conversations, parsed.data.messages as Parameters<typeof importUserChats>[2]) });
}
