import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { z } from 'zod';
import { isAllowedEmail } from '@/lib/auth/domain';
import { isAuthConfigured, SESSION_COOKIE_NAME, verifySessionToken } from '@/lib/auth/session';
import { isUserRole } from '@/lib/auth/roles';
import { ensureUser, listManagedUsers, updateManagedUser } from '@/lib/auth/users';

export const runtime = 'nodejs';

async function ownerEmail(): Promise<string | null> {
  if (!isAuthConfigured() && process.env.NODE_ENV !== 'production') return 'local-demo@eureka-digital.co.uk';
  const session = await verifySessionToken((await cookies()).get(SESSION_COOKIE_NAME)?.value);
  if (!session || !isAllowedEmail(session.email)) return null;
  return ensureUser(session.email).role === 'owner' ? session.email.toLowerCase() : null;
}

export async function GET() {
  if (!await ownerEmail()) return NextResponse.json({ error: 'Owner access is required.' }, { status: 403 });
  return NextResponse.json({ users: listManagedUsers() });
}

const schema = z.object({ email: z.string().email(), role: z.string().refine(isUserRole), team: z.string().max(80).nullable() });

export async function PATCH(request: Request) {
  const owner = await ownerEmail();
  if (!owner) return NextResponse.json({ error: 'Owner access is required.' }, { status: 403 });
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: 'Invalid user details.' }, { status: 400 });
  if (parsed.data.email.toLowerCase() === owner && parsed.data.role !== 'owner') {
    return NextResponse.json({ error: 'You cannot remove your own Owner role.' }, { status: 400 });
  }
  try {
    return NextResponse.json({ user: updateManagedUser(parsed.data.email, parsed.data.role, parsed.data.team) });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : 'Could not update user.' }, { status: 404 });
  }
}
