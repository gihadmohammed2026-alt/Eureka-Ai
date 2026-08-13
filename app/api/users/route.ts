import { NextResponse } from 'next/server';
import { z } from 'zod';
import { authorize } from '@/lib/auth/authorize';
import { recordAuditEvent } from '@/lib/auth/audit';
import { hasPermission } from '@/lib/auth/permissions';
import { isUserRole } from '@/lib/auth/roles';
import { deleteManagedUser, listManagedUsers, updateManagedUser } from '@/lib/auth/users';
import { sendRoleChangedEmail } from '@/lib/auth/mail';

export const runtime = 'nodejs';

export async function GET() {
  const authorization = await authorize('users.read');
  if (authorization.response) return authorization.response;
  const actor = authorization.user;
  const users = listManagedUsers();
  return NextResponse.json({ users: actor.role === 'manager' ? users.filter((user) => user.email === actor.email || (actor.team && user.team === actor.team)) : users });
}

const schema = z.object({
  email: z.string().email(),
  role: z.string().refine(isUserRole),
  team: z.string().max(80).nullable(),
  status: z.enum(['active', 'suspended']).default('active'),
  monthlyBudget: z.number().nonnegative().max(100000).nullable().default(null).transform((value) => value === 0 ? null : value),
}).superRefine((user, context) => {
  if ((user.role === 'admin' || user.role === 'manager') && !user.team?.trim()) {
    context.addIssue({ code: z.ZodIssueCode.custom, path: ['team'], message: `${user.role === 'admin' ? 'An Admin' : 'A Team Lead'} must be assigned to a team.` });
  }
});

export async function PATCH(request: Request) {
  const authorization = await authorize('budgets.manage');
  if (authorization.response) return authorization.response;
  const actor = authorization.user;
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: 'Invalid user details.' }, { status: 400 });
  const target = listManagedUsers().find((user) => user.email.toLowerCase() === parsed.data.email.toLowerCase());
  if (!target) return NextResponse.json({ error: 'User not found.' }, { status: 404 });

  if (actor.role === 'manager') {
    if (!actor.team || target.team !== actor.team) return NextResponse.json({ error: 'Managers can update budgets only for their own team.' }, { status: 403 });
    if (parsed.data.role !== target.role || parsed.data.team !== target.team || parsed.data.status !== target.status) return NextResponse.json({ error: 'Managers can update only monthly budgets.' }, { status: 403 });
  } else {
    if (!hasPermission(actor.role, 'users.manage')) return NextResponse.json({ error: 'User management permission is required.' }, { status: 403 });
    if (parsed.data.email.toLowerCase() === actor.email.toLowerCase() && (parsed.data.role !== actor.role || parsed.data.status !== 'active')) return NextResponse.json({ error: 'You cannot change or suspend your own account.' }, { status: 400 });
    if (actor.role === 'admin' && (target.role === 'owner' || parsed.data.role === 'owner')) return NextResponse.json({ error: 'Only an Owner can manage Owner accounts.' }, { status: 403 });
  }

  try {
    const user = updateManagedUser(parsed.data.email, parsed.data.role, parsed.data.team, parsed.data.status, parsed.data.monthlyBudget);
    try { recordAuditEvent(actor.email, 'user.updated', user.email, `role=${user.role}; team=${user.team ?? 'none'}; status=${user.status}; budget=${user.monthlyBudget ?? 'none'}`); }
    catch (error) { console.error('Could not record user audit event', error); }
    const roleChanged = target.role !== user.role;
    let emailSent = false;
    let warning: string | undefined;
    if (roleChanged) {
      try {
        await sendRoleChangedEmail({ email: user.email, previousRole: target.role, newRole: user.role, team: user.team, changedBy: actor.email });
        emailSent = true;
      } catch (error) {
        warning = 'The role was updated, but the notification email could not be sent.';
        console.error('Role notification email failed', error);
      }
    }
    return NextResponse.json({ user, roleChanged, emailSent, warning });
  } catch (error) { return NextResponse.json({ error: error instanceof Error ? error.message : 'Could not update user.' }, { status: 400 }); }
}

// Some shared cPanel stacks block PATCH even when the Next.js route exists.
// POST uses the same validated update path for broad proxy compatibility.
export async function POST(request: Request) {
  return PATCH(request);
}

export async function DELETE(request: Request) {
  const authorization = await authorize('users.delete');
  if (authorization.response) return authorization.response;
  const email = new URL(request.url).searchParams.get('email');
  if (!email) return NextResponse.json({ error: 'Email is required.' }, { status: 400 });
  if (email.toLowerCase() === authorization.user.email.toLowerCase()) return NextResponse.json({ error: 'You cannot delete your own account.' }, { status: 400 });
  try {
    deleteManagedUser(email);
    try { recordAuditEvent(authorization.user.email, 'user.deleted', email.toLowerCase(), 'User account deleted'); }
    catch (error) { console.error('Could not record user deletion audit event', error); }
    return NextResponse.json({ ok: true });
  }
  catch (error) { return NextResponse.json({ error: error instanceof Error ? error.message : 'Could not delete user.' }, { status: 400 }); }
}
