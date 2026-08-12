import 'server-only';

import { createClient } from '@supabase/supabase-js';
import { buildUserAccess, isUserRole, type UserAccess, type UserRole } from './access';

function envEmails(name: string): Set<string> {
  return new Set(
    (process.env[name] ?? '')
      .split(',')
      .map((email) => email.trim().toLowerCase())
      .filter(Boolean),
  );
}

function configuredRole(email: string): UserRole {
  const normalized = email.toLowerCase();
  if (envEmails('EUREKA_OWNER_EMAILS').has(normalized)) return 'owner';
  if (envEmails('EUREKA_ADMIN_EMAILS').has(normalized)) return 'admin';
  if (envEmails('EUREKA_MANAGER_EMAILS').has(normalized)) return 'manager';
  return 'member';
}

export function getServerSupabase() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) return null;
  return createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
}

export async function resolveUserAccess(email: string): Promise<UserAccess> {
  const fallbackRole = configuredRole(email);
  const supabase = getServerSupabase();
  if (!supabase) return buildUserAccess(fallbackRole);

  const { data, error } = await supabase
    .from('organization_members')
    .select('role, organization_id, team_id')
    .ilike('email', email)
    .eq('active', true)
    .maybeSingle();

  if (error) {
    console.warn('Could not resolve database role; using environment fallback.', error.message);
    return buildUserAccess(fallbackRole);
  }
  if (!data || !isUserRole(data.role)) return buildUserAccess(fallbackRole);
  return buildUserAccess(data.role, data.organization_id ?? null, data.team_id ?? null);
}
