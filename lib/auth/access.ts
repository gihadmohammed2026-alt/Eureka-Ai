export const USER_ROLES = ['owner', 'admin', 'manager', 'member'] as const;

export type UserRole = (typeof USER_ROLES)[number];
export type AnalyticsScope = 'organization' | 'team' | 'own';

export interface UserAccess {
  role: UserRole;
  analyticsScope: AnalyticsScope;
  canViewBilling: boolean;
  canManageMembers: boolean;
  organizationId: string | null;
  teamId: string | null;
}

const ROLE_ACCESS: Record<UserRole, Pick<UserAccess, 'analyticsScope' | 'canViewBilling' | 'canManageMembers'>> = {
  owner: { analyticsScope: 'organization', canViewBilling: true, canManageMembers: true },
  admin: { analyticsScope: 'organization', canViewBilling: false, canManageMembers: true },
  manager: { analyticsScope: 'team', canViewBilling: false, canManageMembers: false },
  member: { analyticsScope: 'own', canViewBilling: false, canManageMembers: false },
};

export function buildUserAccess(
  role: UserRole,
  organizationId: string | null = null,
  teamId: string | null = null,
): UserAccess {
  return { role, ...ROLE_ACCESS[role], organizationId, teamId };
}

export function isUserRole(value: unknown): value is UserRole {
  return typeof value === 'string' && USER_ROLES.includes(value as UserRole);
}

export function analyticsScopeLabel(scope: AnalyticsScope): string {
  if (scope === 'organization') return 'Organization analytics';
  if (scope === 'team') return 'Team analytics';
  return 'Your analytics';
}
