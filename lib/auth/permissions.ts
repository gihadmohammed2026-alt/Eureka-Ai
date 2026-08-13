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

export const PERMISSION_GROUPS: ReadonlyArray<{
  label: string;
  description: string;
  roles: readonly UserRole[];
}> = [
  { label: 'AI tools', description: 'Chat, files, research, compare, and image tools', roles: ['owner', 'admin', 'manager', 'member'] },
  { label: 'Team analytics', description: 'View activity and usage for assigned teams', roles: ['owner', 'admin', 'manager'] },
  { label: 'Budgets', description: 'Set monthly AI spending limits', roles: ['owner', 'admin', 'manager'] },
  { label: 'Templates', description: 'Create and manage shared templates', roles: ['owner', 'admin', 'manager'] },
  { label: 'User management', description: 'Assign teams, roles, and account status', roles: ['owner', 'admin'] },
  { label: 'Audit and providers', description: 'Review audit events and provider health', roles: ['owner', 'admin'] },
  { label: 'Delete users', description: 'Permanently remove non-owner accounts', roles: ['owner'] },
];

export function hasPermission(role: UserRole, permission: UserPermission): boolean {
  return ROLE_PERMISSIONS[role].includes(permission);
}
