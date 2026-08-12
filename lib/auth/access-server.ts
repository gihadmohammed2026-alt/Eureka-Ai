import 'server-only';

import { buildUserAccess, type UserAccess } from './access';
import { ensureSignedInUser } from './users';

export async function resolveUserAccess(email: string): Promise<UserAccess> {
  const user = ensureSignedInUser(email);
  return buildUserAccess(user.role, 'eureka-digital', user.team);
}
