import { cookies } from 'next/headers';
import { isAllowedEmail } from './domain';
import { hasPermission, type UserPermission } from './permissions';
import { isAuthConfigured, SESSION_COOKIE_NAME, verifySessionToken } from './session';
import { ensureUser, type ManagedUser } from './users';
import { monthlySpend } from './usage';

export type AuthorizationResult =
  | { user: ManagedUser; response?: never }
  | { user?: never; response: Response };

export async function authenticate(): Promise<AuthorizationResult> {
  if (!isAuthConfigured() && process.env.NODE_ENV !== 'production') {
    return { user: ensureUser('local-demo@eureka-digital.co.uk') };
  }

  const token = (await cookies()).get(SESSION_COOKIE_NAME)?.value;
  const session = await verifySessionToken(token);
  if (!session || !isAllowedEmail(session.email)) {
    return { response: Response.json({ error: 'Sign in is required.' }, { status: 401 }) };
  }

  return { user: ensureUser(session.email) };
}

export async function authorize(permission: UserPermission): Promise<AuthorizationResult> {
  const authentication = await authenticate();
  if (authentication.response) return authentication;
  const user = authentication.user;
  if (!hasPermission(user.role, permission)) {
    return { response: Response.json({ error: `Your ${user.role} role does not have permission to use this feature.` }, { status: 403 }) };
  }
  if (permission.endsWith('.use') || permission === 'image.generate') {
    if (user.monthlyBudget && monthlySpend(user.email) >= user.monthlyBudget) {
      return { response: Response.json({ error: 'Your monthly AI budget has been reached. Contact your manager or administrator.' }, { status: 402 }) };
    }
  }
  return { user };
}
