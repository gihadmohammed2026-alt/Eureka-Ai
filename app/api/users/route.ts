import { NextResponse } from 'next/server';
import { z } from 'zod';
import { authorize } from '@/lib/auth/authorize';
import { isUserRole } from '@/lib/auth/roles';
import { listManagedUsers, updateManagedUser } from '@/lib/auth/users';

export const runtime = 'nodejs';

export async function GET() {
  const authorization = await authorize('users.read');
  if (authorization.response) return authorization.response;
  return NextResponse.json({ users: listManagedUsers() });
}

const schema = z.object({ email: z.string().email(), role: z.string().refine(isUserRole), team: z.string().max(80).nullable() });

export async function PATCH(request: Request) {
  const authorization = await authorize('users.manage');
  if (authorization.response) return authorization.response;
  const actor = authorization.user;
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: 'Invalid user details.' }, { status: 400 });

  const target = listManagedUsers().find((user) => user.email.toLowerCase() === parsed.data.email.toLowerCase());
  if (!target) return NextResponse.json({ error: 'User not found.' }, { status: 404 });
  if (parsed.data.email.toLowerCase() === actor.email.toLowerCase() && parsed.data.role !== actor.role) {
    return NextResponse.json({ error: 'You cannot change your own role.' }, { status: 400 });
  }
  if (actor.role === 'admin' && (target.role === 'owner' || parsed.data.role === 'owner')) {
    return NextResponse.json({ error: 'Only an Owner can manage Owner accounts.' }, { status: 403 });
  }
  return NextResponse.json({ user: updateManagedUser(parsed.data.email, parsed.data.role, parsed.data.team) });
}
