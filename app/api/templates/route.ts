import { z } from 'zod';
import { authorize } from '@/lib/auth/authorize';
import { recordAuditEvent } from '@/lib/auth/audit';
import { createSharedTemplate, deleteSharedTemplate, listSharedTemplates } from '@/lib/auth/templates';

export const runtime = 'nodejs';
const schema = z.object({ title: z.string().trim().min(1).max(100), body: z.string().trim().min(1).max(20000), category: z.string().trim().min(1).max(80) });

export async function GET() {
  const authorization = await authorize('chat.use');
  if (authorization.response) return authorization.response;
  return Response.json({ templates: listSharedTemplates() });
}
export async function POST(request: Request) {
  const authorization = await authorize('templates.manage');
  if (authorization.response) return authorization.response;
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: 'Invalid template.' }, { status: 400 });
  const template = createSharedTemplate(parsed.data.title, parsed.data.body, parsed.data.category);
  recordAuditEvent(authorization.user.email, 'template.created', template.id, template.title);
  return Response.json({ template }, { status: 201 });
}
export async function DELETE(request: Request) {
  const authorization = await authorize('templates.manage');
  if (authorization.response) return authorization.response;
  const id = new URL(request.url).searchParams.get('id');
  if (!id) return Response.json({ error: 'Template id is required.' }, { status: 400 });
  try { deleteSharedTemplate(id); recordAuditEvent(authorization.user.email, 'template.deleted', id, 'Shared template deleted'); return Response.json({ ok: true }); }
  catch (error) { return Response.json({ error: error instanceof Error ? error.message : 'Could not delete template.' }, { status: 404 }); }
}
