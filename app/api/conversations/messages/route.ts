import { z } from 'zod';
import { authorize } from '@/lib/auth/authorize';
import { addUserMessage, listUserMessages } from '@/lib/auth/chats';

export const runtime = 'nodejs';

const messageSchema = z.object({
  conversationId: z.string().uuid(),
  message: z.object({ role: z.enum(['user', 'assistant', 'system']), content: z.string().max(250_000), createdAt: z.number().optional(), model: z.string().optional(), provider: z.string().optional(), tokens: z.number().optional(), cost: z.number().optional(), saved: z.number().optional(), viaSkill: z.boolean().optional(), viaCache: z.boolean().optional(), trace: z.unknown().optional() }),
});

export async function GET(request: Request) {
  const authorization = await authorize('chat.use');
  if (authorization.response) return authorization.response;
  const conversationId = new URL(request.url).searchParams.get('conversationId');
  if (!conversationId) return Response.json({ error: 'Conversation ID is required.' }, { status: 400 });
  try { return Response.json({ messages: listUserMessages(authorization.user.email, conversationId) }); }
  catch (error) { return Response.json({ error: error instanceof Error ? error.message : 'Could not load messages.' }, { status: 404 }); }
}

export async function POST(request: Request) {
  const authorization = await authorize('chat.use');
  if (authorization.response) return authorization.response;
  const parsed = messageSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: 'Invalid message.' }, { status: 400 });
  try { return Response.json({ message: addUserMessage(authorization.user.email, parsed.data.conversationId, parsed.data.message as Parameters<typeof addUserMessage>[2]) }, { status: 201 }); }
  catch (error) { return Response.json({ error: error instanceof Error ? error.message : 'Could not save message.' }, { status: 404 }); }
}
