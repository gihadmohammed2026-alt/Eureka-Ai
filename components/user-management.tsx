'use client';

import * as React from 'react';
import { Users } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { USER_ROLES, type UserRole } from '@/lib/auth/roles';

interface UserRow { email: string; role: UserRole; team: string | null; lastSignedInAt: number | null }

export function UserManagement({ currentEmail, currentRole }: { currentEmail: string | null; currentRole: UserRole }) {
  const [users, setUsers] = React.useState<UserRow[]>([]);
  const [loading, setLoading] = React.useState(true);

  const load = React.useCallback(async () => {
    setLoading(true);
    try {
      const response = await fetch('/api/users', { cache: 'no-store' });
      const body = await response.json() as { users?: UserRow[]; error?: string };
      if (!response.ok) throw new Error(body.error);
      setUsers(body.users ?? []);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Could not load users.');
    } finally { setLoading(false); }
  }, []);

  React.useEffect(() => { void load(); }, [load]);

  function change(email: string, values: Partial<UserRow>) {
    setUsers((rows) => rows.map((row) => row.email === email ? { ...row, ...values } : row));
  }

  async function save(user: UserRow) {
    const response = await fetch('/api/users', { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(user) });
    const body = await response.json() as { error?: string };
    if (!response.ok) return toast.error(body.error || 'Could not update user.');
    toast.success(`${user.email} updated`);
  }

  return <Card>
    <CardHeader><CardTitle className="flex items-center gap-2 text-base"><Users className="h-4 w-4 text-primary" />Users &amp; roles</CardTitle><CardDescription>Users appear after their first sign-in. Admins cannot modify or assign the Owner role.</CardDescription></CardHeader>
    <CardContent className="space-y-3">
      {loading ? <p className="text-sm text-muted-foreground">Loading users...</p> : null}
      {users.map((user) => <div key={user.email} className="grid gap-3 rounded-md border p-3 md:grid-cols-[minmax(0,1fr)_140px_150px_auto] md:items-center">
        <p className="min-w-0 truncate text-sm font-medium">{user.email}</p>
        <Select value={user.role} disabled={user.email === currentEmail || (currentRole === 'admin' && user.role === 'owner')} onValueChange={(role: UserRole) => change(user.email, { role })}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent>{USER_ROLES.filter((role) => currentRole === 'owner' || role !== 'owner').map((role) => <SelectItem key={role} value={role}>{role}</SelectItem>)}</SelectContent></Select>
        <Input disabled={currentRole === 'admin' && user.role === 'owner'} value={user.team ?? ''} placeholder="Team" onChange={(event) => change(user.email, { team: event.target.value || null })} />
        <Button size="sm" disabled={currentRole === 'admin' && user.role === 'owner'} onClick={() => void save(user)}>Save</Button>
      </div>)}
    </CardContent>
  </Card>;
}
