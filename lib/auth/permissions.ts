import type { UserRole } from './roles';

export const USER_PERMISSIONS = ['chat.use', 'files.upload', 'research.use', 'compare.use', 'image.generate', 'users.read', 'users.manage'] as const;
export type UserPermission = (typeof USER_PERMISSIONS)[number];

const ROLE_PERMISSIONS: Record<UserRole, readonly UserPermission[]> = {
  owner: USER_PERMISSIONS,
  admin: USER_PERMISSIONS,
  manager: ['chat.use', 'files.upload', 'research.use', 'compare.use'],
  member: ['chat.use', 'files.upload'],
};

export function hasPermission(role: UserRole, permission: UserPermission): boolean {
  return ROLE_PERMISSIONS[role].includes(permission);
}
