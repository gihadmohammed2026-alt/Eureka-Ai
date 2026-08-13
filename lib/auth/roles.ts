export const USER_ROLES = ['owner', 'admin', 'manager', 'member'] as const;
export type UserRole = (typeof USER_ROLES)[number];

export const ROLE_LABELS: Record<UserRole, string> = {
  owner: 'Owner',
  admin: 'Admin',
  manager: 'Team Lead',
  member: 'Member',
};

export const ROLE_DESCRIPTIONS: Record<UserRole, string> = {
  owner: 'Full organization, security, integrations, and user control.',
  admin: 'Manages users, teams, templates, budgets, and organization analytics.',
  manager: 'Manages their team, budgets, templates, and team analytics.',
  member: 'Uses all AI tools and views personal activity.',
};

export function isUserRole(value: unknown): value is UserRole {
  return typeof value === 'string' && USER_ROLES.includes(value as UserRole);
}
