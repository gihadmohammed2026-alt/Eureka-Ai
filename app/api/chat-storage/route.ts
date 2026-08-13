import { z } from 'zod';
import { authorize } from '@/lib/auth/authorize';
import { addUserMessage, createUserConversation, deleteUserConversation, importUserChats, listUserConversations, listUserMessages, updateUserConversation } from '@/lib/auth/chats';

export const runtime = 'nodejs';

const idSchema = z.string().uuid();
const messageSchema = z.object({ role: z.enum(['user', 'assistant', 'system']), content: z.string().max(250_000), createdAt: z.number().optional(), model: z.string().optional(), provider: z.string().optional(), tokens: z.number().optional(), cost: z.number().optional(), saved: z.number().optional(), viaSkill: z.boolean().optional(), viaCache: z.boolean().optional(), trace: z.unknown().optional() });

export async function GET(request: Request) {
  const authorization = await authorize('chat.use');
  if (authorization.response) return authorization.response;
  const url = new URL(request.url);
  const action = url.searchParams.get('action');
  if (action === 'conversations') return Response.json({ conversations: listUserConversations(authorization.user.email) });
  if (action === 'messages') {
    const conversationId = url.searchParams.get('conversationId');
    if (!conversationId) return Response.json({ error: 'Conversation ID is required.' }, { status: 400 });
    try { return Response.json({ messages: listUserMessages(authorization.user.email, conversationId) }); }
    catch (error) { return Response.json({ error: error instanceof Error ? error.message : 'Could not load messages.' }, { status: 404 }); }
  }
  return Response.json({ error: 'Unknown chat storage action.' }, { status: 400 });
}

export async function POST(request: Request) {
  const authorization = await authorize('chat.use');
  if (authorization.response) return authorization.response;
  const body = await request.json().catch(() => null) as Record<string, unknown> | null;
  const action = body?.action;
  try {
    if (action === 'create') {
      const title = z.string().trim().min(1).max(200).catch('New chat').parse(body?.title);
      return Response.json({ conversation: createUserConversation(authorization.user.email, title) }, { status: 201 });
    }
    if (action === 'update') {
      const parsed = z.object({ id: idSchema, title: z.string().trim().min(1).max(200).optional(), pinned: z.boolean().optional(), folder: z.string().trim().max(100).nullable().optional() }).parse(body);
      const { id, ...patch } = parsed;
      updateUserConversation(authorization.user.email, id, patch);
      return Response.json({ ok: true });
    }
    if (action === 'delete') {
      const id = idSchema.parse(body?.id);
      deleteUserConversation(authorization.user.email, id);
      return Response.json({ ok: true });
    }
    if (action === 'message') {
      const parsed = z.object({ conversationId: idSchema, message: messageSchema }).parse(body);
      return Response.json({ message: addUserMessage(authorization.user.email, parsed.conversationId, parsed.message as Parameters<typeof addUserMessage>[2]) }, { status: 201 });
    }
    if (action === 'import') {
      const parsed = z.object({ conversations: z.array(z.object({ id: idSchema, title: z.string().max(200), pinned: z.boolean(), folder: z.string().nullable(), created_at: z.string(), updated_at: z.string() })).max(500), messages: z.array(messageSchema.extend({ id: idSchema, conversationId: idSchema, createdAt: z.number() })).max(20_000) }).parse(body);
      return Response.json({ imported: importUserChats(authorization.user.email, parsed.conversations, parsed.messages as Parameters<typeof importUserChats>[2]) });
    }
    return Response.json({ error: 'Unknown chat storage action.' }, { status: 400 });
  } catch (error) {
    if (error instanceof z.ZodError) return Response.json({ error: 'Invalid chat storage request.' }, { status: 400 });
    return Response.json({ error: error instanceof Error ? error.message : 'Chat storage failed.' }, { status: 404 });
  }
}
