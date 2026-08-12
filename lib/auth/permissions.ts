import type { UserRole } from './roles';

export const USER_PERMISSIONS = [
  'chat.use', 'files.upload', 'research.use', 'compare.use', 'image.generate',
  'users.read', 'users.manage', 'users.suspend', 'users.delete',
  'analytics.team', 'budgets.manage', 'templates.manage', 'audit.read', 'providers.manage',
] as const;
export type UserPermission = (typeof USER_PERMISSIONS)[number];

const AI_PERMISSIONS: readonly UserPermission[] = ['chat.use', 'files.upload', 'research.use', 'compare.use', 'image.generate'];

const ROLE_PERMISSIONS: Record<UserRole, readonly UserPermission[]> = {
  owner: USER_PERMISSIONS,
  admin: [...AI_PERMISSIONS, 'users.read', 'users.manage', 'users.suspend', 'analytics.team', 'budgets.manage', 'templates.manage', 'audit.read', 'providers.manage'],
  manager: [...AI_PERMISSIONS, 'users.read', 'analytics.team', 'budgets.manage', 'templates.manage'],
  member: AI_PERMISSIONS,
};

export function hasPermission(role: UserRole, permission: UserPermission): boolean {
  return ROLE_PERMISSIONS[role].includes(permission);
}
