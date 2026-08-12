import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { z } from 'zod';
import { resolveUserAccess } from '@/lib/auth/access-server';
import { isUserRole } from '@/lib/auth/access';
import { isAllowedEmail, normalizeEmail } from '@/lib/auth/domain';
import { isAuthConfigured, SESSION_COOKIE_NAME, verifySessionToken } from '@/lib/auth/session';
import { listManagedUsers, updateManagedUser } from '@/lib/auth/users';

export const runtime = 'nodejs';

async function requireOwner() {
  if (!isAuthConfigured() && process.env.NODE_ENV !== 'production') return 'local-demo@eureka-digital.co.uk';
  const session = await verifySessionToken((await cookies()).get(SESSION_COOKIE_NAME)?.value);
  if (!session || !isAllowedEmail(session.email)) return null;
  const access = await resolveUserAccess(session.email);
  return access.role === 'owner' ? normalizeEmail(session.email) : null;
}

export async function GET() {
  if (!await requireOwner()) return NextResponse.json({ error: 'Owner access is required.' }, { status: 403 });
  return NextResponse.json({ users: listManagedUsers() });
}

const updateSchema = z.object({
  email: z.string().email(),
  role: z.string().refine(isUserRole),
  team: z.string().trim().max(80).nullable().optional(),
});

export async function PATCH(request: Request) {
  const ownerEmail = await requireOwner();
  if (!ownerEmail) return NextResponse.json({ error: 'Owner access is required.' }, { status: 403 });
  const parsed = updateSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: 'Invalid role or team.' }, { status: 400 });
  if (normalizeEmail(parsed.data.email) === ownerEmail && parsed.data.role !== 'owner') {
    return NextResponse.json({ error: 'You cannot remove your own Owner role.' }, { status: 400 });
  }
  try {
    return NextResponse.json({ user: updateManagedUser(parsed.data.email, parsed.data.role, parsed.data.team ?? null) });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : 'Could not update user.' }, { status: 404 });
  }
}
