'use client';

import * as React from 'react';
import { Trash2, Users } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { USER_ROLES, type UserRole } from '@/lib/auth/roles';

interface UserRow {
  email: string;
  role: UserRole;
  team: string | null;
  status: 'active' | 'suspended';
  monthlyBudget: number | null;
  lastSignedInAt: number | null;
}

export function UserManagement({ currentEmail, currentRole }: { currentEmail: string | null; currentRole: UserRole }) {
  const [users, setUsers] = React.useState<UserRow[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [savingEmail, setSavingEmail] = React.useState<string | null>(null);
  const canEditUsers = currentRole === 'owner' || currentRole === 'admin';

  const load = React.useCallback(async () => {
    setLoading(true);
    try {
      const response = await fetch('/api/users', { cache: 'no-store' });
      const body = await response.json() as { users?: UserRow[]; error?: string };
      if (!response.ok) throw new Error(body.error);
      setUsers(body.users ?? []);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Could not load users.');
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => { void load(); }, [load]);
  const change = (email: string, values: Partial<UserRow>) => setUsers((rows) => rows.map((row) => row.email === email ? { ...row, ...values } : row));

  async function save(user: UserRow) {
    setSavingEmail(user.email);
    try {
      const response = await fetch('/api/users', { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(user) });
      const body = await response.json().catch(() => null) as { user?: UserRow; error?: string } | null;
      if (!response.ok || !body?.user) throw new Error(body?.error || `Could not update user (${response.status}).`);
      setUsers((rows) => rows.map((row) => row.email === user.email ? body.user! : row));
      toast.success(`${user.email} updated`);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Could not update user.');
    } finally {
      setSavingEmail(null);
    }
  }

  async function remove(email: string) {
    if (!window.confirm(`Delete ${email}?`)) return;
    const response = await fetch(`/api/users?email=${encodeURIComponent(email)}`, { method: 'DELETE' });
    const body = await response.json() as { error?: string };
    if (!response.ok) return toast.error(body.error || 'Could not delete user.');
    toast.success(`${email} deleted`);
    await load();
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-base"><Users className="h-4 w-4 text-primary" />Users &amp; permissions</CardTitle>
        <CardDescription>Manage roles, teams, account access, and monthly AI budgets.</CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        {loading ? <p className="text-sm text-muted-foreground">Loading users...</p> : null}
        {users.map((user) => {
          const protectedOwner = currentRole !== 'owner' && user.role === 'owner';
          const self = user.email.toLowerCase() === currentEmail?.toLowerCase();
          return (
            <section key={user.email} className="rounded-md border bg-muted/10 p-4">
              <div className="flex min-w-0 flex-col gap-1 border-b pb-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="min-w-0"><p className="truncate text-sm font-semibold">{user.email}</p><p className="text-xs text-muted-foreground">{user.lastSignedInAt ? `Last active ${new Date(user.lastSignedInAt).toLocaleDateString()}` : 'Not signed in yet'}</p></div>
                <span className={`w-fit text-xs font-medium ${user.status === 'active' ? 'text-emerald-500' : 'text-destructive'}`}>{user.status === 'active' ? 'Active account' : 'Suspended'}</span>
              </div>
              <div className="grid gap-3 pt-3 sm:grid-cols-2 xl:grid-cols-4">
                <Field label="Role"><Select value={user.role} disabled={!canEditUsers || self || protectedOwner} onValueChange={(role: UserRole) => change(user.email, { role })}><SelectTrigger className="w-full"><SelectValue /></SelectTrigger><SelectContent>{USER_ROLES.filter((role) => currentRole === 'owner' || role !== 'owner').map((role) => <SelectItem key={role} value={role}>{role}</SelectItem>)}</SelectContent></Select></Field>
                <Field label="Team"><Input className="w-full" value={user.team ?? ''} disabled={!canEditUsers || protectedOwner} placeholder="No team" onChange={(event) => change(user.email, { team: event.target.value || null })} /></Field>
                <Field label="Account status"><Select value={user.status} disabled={!canEditUsers || self || protectedOwner} onValueChange={(status: 'active' | 'suspended') => change(user.email, { status })}><SelectTrigger className="w-full"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="active">Active</SelectItem><SelectItem value="suspended">Suspended</SelectItem></SelectContent></Select></Field>
                <Field label="Monthly budget"><Input className="w-full" type="number" min="0" step="1" value={user.monthlyBudget ?? ''} placeholder="No limit" onChange={(event) => change(user.email, { monthlyBudget: event.target.value ? Number(event.target.value) : null })} /></Field>
              </div>
              <div className="mt-3 flex justify-end gap-2"><Button size="sm" onClick={() => void save(user)} disabled={protectedOwner || savingEmail === user.email}>{savingEmail === user.email ? 'Saving...' : 'Save changes'}</Button>{currentRole === 'owner' && !self && user.role !== 'owner' ? <Button size="icon" variant="outline" aria-label={`Delete ${user.email}`} onClick={() => void remove(user.email)}><Trash2 className="h-4 w-4 text-destructive" /></Button> : null}</div>
            </section>
          );
        })}
      </CardContent>
    </Card>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return <div className="min-w-0 space-y-1.5"><Label className="text-xs text-muted-foreground">{label}</Label>{children}</div>;
}
