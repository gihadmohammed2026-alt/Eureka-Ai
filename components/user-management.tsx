'use client';

import * as React from 'react';
import { Search, Settings2, Trash2, Users } from 'lucide-react';
import { toast } from 'sonner';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Sheet, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { ROLE_DESCRIPTIONS, ROLE_LABELS, USER_ROLES, type UserRole } from '@/lib/auth/roles';

interface UserRow {
  email: string;
  role: UserRole;
  team: string | null;
  status: 'active' | 'suspended';
  monthlyBudget: number | null;
  lastSignedInAt: number | null;
}

type RoleFilter = UserRole | 'all';

export function UserManagement({ currentEmail, currentRole }: { currentEmail: string | null; currentRole: UserRole }) {
  const [users, setUsers] = React.useState<UserRow[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [saving, setSaving] = React.useState(false);
  const [search, setSearch] = React.useState('');
  const [roleFilter, setRoleFilter] = React.useState<RoleFilter>('all');
  const [teamFilter, setTeamFilter] = React.useState('all');
  const [draft, setDraft] = React.useState<UserRow | null>(null);
  const canEditUsers = currentRole === 'owner' || currentRole === 'admin';

  const load = React.useCallback(async () => {
    setLoading(true);
    try {
      const response = await fetch('/api/users', { cache: 'no-store' });
      const body = await response.json().catch(() => null) as { users?: UserRow[]; error?: string } | null;
      if (!response.ok) throw new Error(body?.error || `Could not load users (${response.status}).`);
      setUsers(body?.users ?? []);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Could not load users.');
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => { void load(); }, [load]);

  const teams = React.useMemo(() => Array.from(new Set(users.map((user) => user.team).filter((team): team is string => Boolean(team)))).sort(), [users]);
  const filteredUsers = React.useMemo(() => {
    const query = search.trim().toLowerCase();
    return users.filter((user) => (!query || user.email.toLowerCase().includes(query) || user.team?.toLowerCase().includes(query)) && (roleFilter === 'all' || user.role === roleFilter) && (teamFilter === 'all' || user.team === teamFilter));
  }, [roleFilter, search, teamFilter, users]);

  async function save() {
    if (!draft) return;
    if ((draft.role === 'admin' || draft.role === 'manager') && !draft.team?.trim()) {
      toast.error(`Choose a team before assigning the ${draft.role === 'admin' ? 'Admin' : 'Team Lead'} role.`);
      return;
    }
    setSaving(true);
    try {
      const response = await fetch('/api/users', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(draft) });
      const body = await response.json().catch(() => null) as { user?: UserRow; error?: string; warning?: string; changes?: string[]; emailSent?: boolean } | null;
      if (!response.ok || !body?.user) throw new Error(body?.error || `Could not update user (${response.status}).`);
      setUsers((rows) => rows.map((row) => row.email === draft.email ? body.user! : row));
      setDraft(null);
      if (body.warning) toast.warning(body.warning);
      else toast.success(`${draft.email} updated${body.changes?.length && body.emailSent ? ' and notified' : ''}`);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Could not update user.');
    } finally {
      setSaving(false);
    }
  }

  async function remove(email: string) {
    if (!window.confirm(`Delete ${email}? This cannot be undone.`)) return;
    try {
      const response = await fetch(`/api/users?email=${encodeURIComponent(email)}`, { method: 'DELETE' });
      const body = await response.json().catch(() => null) as { error?: string } | null;
      if (!response.ok) throw new Error(body?.error || `Could not delete user (${response.status}).`);
      setUsers((rows) => rows.filter((row) => row.email !== email));
      setDraft(null);
      toast.success(`${email} deleted`);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Could not delete user.');
    }
  }

  const self = draft?.email.toLowerCase() === currentEmail?.toLowerCase();
  const protectedOwner = Boolean(draft && currentRole !== 'owner' && draft.role === 'owner');
  const canDelete = Boolean(draft && currentRole === 'owner' && !self && draft.role !== 'owner');

  return (
    <>
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base"><Users className="h-4 w-4 text-primary" />Users &amp; permissions</CardTitle>
          <CardDescription>{currentRole === 'manager' ? 'Review your team and update member budgets.' : 'Manage roles, teams, account access, and monthly AI budgets.'}</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-2 sm:grid-cols-[minmax(220px,1fr)_160px_180px]">
            <div className="relative"><Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" /><Input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search email or team" className="pl-9" aria-label="Search users" /></div>
            <Select value={roleFilter} onValueChange={(value: RoleFilter) => setRoleFilter(value)}><SelectTrigger aria-label="Filter by role"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="all">All roles</SelectItem>{USER_ROLES.map((role) => <SelectItem key={role} value={role}>{ROLE_LABELS[role]}</SelectItem>)}</SelectContent></Select>
            <Select value={teamFilter} onValueChange={setTeamFilter}><SelectTrigger aria-label="Filter by team"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="all">All teams</SelectItem>{teams.map((team) => <SelectItem key={team} value={team}>{team}</SelectItem>)}</SelectContent></Select>
          </div>

          <div className="overflow-hidden rounded-md border">
            <Table>
              <TableHeader><TableRow><TableHead className="min-w-64">User</TableHead><TableHead>Role</TableHead><TableHead>Team</TableHead><TableHead>Status</TableHead><TableHead>Budget</TableHead><TableHead>Last active</TableHead><TableHead className="w-14"><span className="sr-only">Actions</span></TableHead></TableRow></TableHeader>
              <TableBody>
                {loading ? <TableRow><TableCell colSpan={7} className="h-24 text-center text-muted-foreground">Loading users...</TableCell></TableRow> : null}
                {!loading && filteredUsers.length === 0 ? <TableRow><TableCell colSpan={7} className="h-24 text-center text-muted-foreground">No users match these filters.</TableCell></TableRow> : null}
                {filteredUsers.map((user) => (
                  <TableRow key={user.email} className="cursor-pointer" onClick={() => setDraft({ ...user })}>
                    <TableCell><p className="max-w-64 truncate font-medium">{user.email}</p>{user.email.toLowerCase() === currentEmail?.toLowerCase() ? <p className="text-xs text-muted-foreground">You</p> : null}</TableCell>
                    <TableCell><Badge variant="outline">{ROLE_LABELS[user.role]}</Badge></TableCell>
                    <TableCell className="whitespace-nowrap text-muted-foreground">{user.team || 'No team'}</TableCell>
                    <TableCell><span className={`inline-flex items-center gap-1.5 text-xs font-medium ${user.status === 'active' ? 'text-emerald-500' : 'text-destructive'}`}><span className={`h-1.5 w-1.5 rounded-full ${user.status === 'active' ? 'bg-emerald-500' : 'bg-destructive'}`} />{user.status === 'active' ? 'Active' : 'Suspended'}</span></TableCell>
                    <TableCell className="whitespace-nowrap">{user.monthlyBudget == null ? 'No limit' : `$${user.monthlyBudget.toFixed(2)}`}</TableCell>
                    <TableCell className="whitespace-nowrap text-muted-foreground">{user.lastSignedInAt ? new Date(user.lastSignedInAt).toLocaleDateString() : 'Never'}</TableCell>
                    <TableCell><Button type="button" variant="ghost" size="icon" aria-label={`Manage ${user.email}`} onClick={(event) => { event.stopPropagation(); setDraft({ ...user }); }}><Settings2 className="h-4 w-4" /></Button></TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
          <p className="text-xs text-muted-foreground">Showing {filteredUsers.length} of {users.length} users</p>
        </CardContent>
      </Card>

      <Sheet open={Boolean(draft)} onOpenChange={(open) => { if (!open && !saving) setDraft(null); }}>
        <SheetContent className="w-full overflow-y-auto sm:max-w-md">
          {draft ? <div className="flex min-h-full flex-col">
            <SheetHeader className="pr-6"><SheetTitle>Manage user</SheetTitle><SheetDescription className="break-all">{draft.email}</SheetDescription></SheetHeader>
            <div className="flex-1 space-y-5 py-6">
              <div className="rounded-md border bg-muted/20 p-3"><p className="text-sm font-medium">{ROLE_LABELS[draft.role]}</p><p className="mt-1 text-xs leading-relaxed text-muted-foreground">{ROLE_DESCRIPTIONS[draft.role]}</p></div>
              <Field label="Role"><Select value={draft.role} disabled={!canEditUsers || self || protectedOwner} onValueChange={(role: UserRole) => setDraft({ ...draft, role })}><SelectTrigger className="w-full"><SelectValue /></SelectTrigger><SelectContent>{USER_ROLES.filter((role) => currentRole === 'owner' || role !== 'owner').map((role) => <SelectItem key={role} value={role}>{ROLE_LABELS[role]}</SelectItem>)}</SelectContent></Select>{self ? <Hint>You cannot change your own role.</Hint> : null}</Field>
              <Field label={draft.role === 'admin' ? "Admin's team" : draft.role === 'manager' ? "Team Lead's team" : 'Team'}>
                <Input list="existing-team-options" value={draft.team ?? ''} disabled={!canEditUsers || protectedOwner} placeholder={draft.role === 'admin' || draft.role === 'manager' ? 'Required team name' : 'No team'} aria-required={draft.role === 'admin' || draft.role === 'manager'} onChange={(event) => setDraft({ ...draft, team: event.target.value || null })} />
                <datalist id="existing-team-options">{teams.map((team) => <option key={team} value={team} />)}</datalist>
                {draft.role === 'admin' || draft.role === 'manager' ? <Hint>{draft.role === 'admin' ? 'The Admin' : 'The Team Lead'} will see analytics for every user assigned to this exact team.</Hint> : null}
              </Field>
              <Field label="Account status"><Select value={draft.status} disabled={!canEditUsers || self || protectedOwner} onValueChange={(status: 'active' | 'suspended') => setDraft({ ...draft, status })}><SelectTrigger className="w-full"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="active">Active</SelectItem><SelectItem value="suspended">Suspended</SelectItem></SelectContent></Select>{self ? <Hint>You cannot suspend your own account.</Hint> : null}</Field>
              <Field label="Monthly budget (USD)"><Input type="number" min="0" step="1" value={draft.monthlyBudget ?? ''} placeholder="No limit" onChange={(event) => setDraft({ ...draft, monthlyBudget: event.target.value ? Number(event.target.value) : null })} /></Field>
            </div>
            <SheetFooter className="gap-2 border-t pt-4">
              {canDelete ? <Button type="button" variant="outline" className="sm:mr-auto" onClick={() => void remove(draft.email)} disabled={saving}><Trash2 className="mr-2 h-4 w-4 text-destructive" />Delete</Button> : null}
              <Button type="button" variant="outline" onClick={() => setDraft(null)} disabled={saving}>Cancel</Button>
              <Button type="button" onClick={() => void save()} disabled={saving || protectedOwner || ((draft.role === 'admin' || draft.role === 'manager') && !draft.team?.trim())}>{saving ? 'Saving...' : 'Save changes'}</Button>
            </SheetFooter>
          </div> : null}
        </SheetContent>
      </Sheet>
    </>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return <div className="min-w-0 space-y-1.5"><Label>{label}</Label>{children}</div>;
}

function Hint({ children }: { children: React.ReactNode }) {
  return <p className="text-xs text-muted-foreground">{children}</p>;
}
