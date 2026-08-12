'use client';

import * as React from 'react';
import { Users, RefreshCw } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { USER_ROLES, type UserRole } from '@/lib/auth/access';

interface ManagedUser {
  email: string;
  role: UserRole;
  team: string | null;
  createdAt: number;
  lastSignedInAt: number | null;
}

export function UserManagement({ currentEmail }: { currentEmail: string | null }) {
  const [users, setUsers] = React.useState<ManagedUser[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [savingEmail, setSavingEmail] = React.useState<string | null>(null);

  const loadUsers = React.useCallback(async () => {
    setLoading(true);
    try {
      const response = await fetch('/api/users', { cache: 'no-store' });
      const body = await response.json() as { users?: ManagedUser[]; error?: string };
      if (!response.ok) throw new Error(body.error || 'Could not load users.');
      setUsers(body.users ?? []);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Could not load users.');
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => { void loadUsers(); }, [loadUsers]);

  function updateDraft(email: string, changes: Partial<ManagedUser>) {
    setUsers((current) => current.map((user) => user.email === email ? { ...user, ...changes } : user));
  }

  async function save(user: ManagedUser) {
    setSavingEmail(user.email);
    try {
      const response = await fetch('/api/users', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: user.email, role: user.role, team: user.team }),
      });
      const body = await response.json() as { user?: ManagedUser; error?: string };
      if (!response.ok) throw new Error(body.error || 'Could not update user.');
      if (body.user) updateDraft(user.email, body.user);
      toast.success(`${user.email} updated`);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Could not update user.');
      void loadUsers();
    } finally {
      setSavingEmail(null);
    }
  }

  return (
    <Card>
      <CardHeader className="flex-row items-start justify-between gap-3">
        <div>
          <CardTitle className="flex items-center gap-2 text-base"><Users className="h-4 w-4 text-primary" />Users &amp; roles</CardTitle>
          <CardDescription>Assign access levels and teams. New sign-ins appear here automatically.</CardDescription>
        </div>
        <Button variant="ghost" size="icon" onClick={loadUsers} disabled={loading} aria-label="Refresh users">
          <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
        </Button>
      </CardHeader>
      <CardContent className="space-y-3">
        {!loading && users.length === 0 ? <p className="text-sm text-muted-foreground">No users have signed in yet.</p> : null}
        {users.map((user) => (
          <div key={user.email} className="grid gap-3 rounded-md border p-3 md:grid-cols-[minmax(0,1fr)_140px_160px_auto] md:items-center">
            <div className="min-w-0">
              <p className="truncate text-sm font-medium">{user.email}</p>
              <p className="text-xs text-muted-foreground">{user.email === currentEmail ? 'Current account' : user.lastSignedInAt ? `Last sign-in ${new Date(user.lastSignedInAt).toLocaleDateString()}` : 'Not signed in yet'}</p>
            </div>
            <Select value={user.role} onValueChange={(role: UserRole) => updateDraft(user.email, { role })} disabled={user.email === currentEmail}>
              <SelectTrigger aria-label={`Role for ${user.email}`}><SelectValue /></SelectTrigger>
              <SelectContent>{USER_ROLES.map((role) => <SelectItem key={role} value={role}>{role.charAt(0).toUpperCase() + role.slice(1)}</SelectItem>)}</SelectContent>
            </Select>
            <Input value={user.team ?? ''} onChange={(event) => updateDraft(user.email, { team: event.target.value || null })} placeholder="Team name" aria-label={`Team for ${user.email}`} />
            <Button size="sm" onClick={() => save(user)} disabled={savingEmail === user.email}>{savingEmail === user.email ? 'Saving' : 'Save'}</Button>
          </div>
        ))}
      </CardContent>
    </Card>
  );
}
