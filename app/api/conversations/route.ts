import { z } from 'zod';
import { authorize } from '@/lib/auth/authorize';
import { createUserConversation, deleteUserConversation, listUserConversations, updateUserConversation } from '@/lib/auth/chats';

export const runtime = 'nodejs';

const createSchema = z.object({ title: z.string().trim().min(1).max(200).default('New chat') });
const updateSchema = z.object({ id: z.string().uuid(), title: z.string().trim().min(1).max(200).optional(), pinned: z.boolean().optional(), folder: z.string().trim().max(100).nullable().optional() });

export async function GET() {
  const authorization = await authorize('chat.use');
  if (authorization.response) return authorization.response;
  return Response.json({ conversations: listUserConversations(authorization.user.email) });
}

export async function POST(request: Request) {
  const authorization = await authorize('chat.use');
  if (authorization.response) return authorization.response;
  const parsed = createSchema.safeParse(await request.json().catch(() => ({})));
  if (!parsed.success) return Response.json({ error: 'Invalid conversation.' }, { status: 400 });
  return Response.json({ conversation: createUserConversation(authorization.user.email, parsed.data.title) }, { status: 201 });
}

export async function PATCH(request: Request) {
  const authorization = await authorize('chat.use');
  if (authorization.response) return authorization.response;
  const parsed = updateSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: 'Invalid conversation update.' }, { status: 400 });
  const { id, ...patch } = parsed.data;
  try { updateUserConversation(authorization.user.email, id, patch); return Response.json({ ok: true }); }
  catch (error) { return Response.json({ error: error instanceof Error ? error.message : 'Could not update conversation.' }, { status: 404 }); }
}

export async function DELETE(request: Request) {
  const authorization = await authorize('chat.use');
  if (authorization.response) return authorization.response;
  const id = new URL(request.url).searchParams.get('id');
  if (!id) return Response.json({ error: 'Conversation ID is required.' }, { status: 400 });
  try { deleteUserConversation(authorization.user.email, id); return Response.json({ ok: true }); }
  catch (error) { return Response.json({ error: error instanceof Error ? error.message : 'Could not delete conversation.' }, { status: 404 }); }
}
