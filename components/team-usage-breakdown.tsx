'use client';

import * as React from 'react';
import { Search, UserRound, Users } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import type { DbUsageEvent } from '@/lib/analytics';
import type { UserRole } from '@/lib/auth/roles';

interface TeamMember { email: string; team: string | null; role: string; }
interface MemberUsage { email: string; team: string | null; role: string | null; requests: number; tokens: number; cost: number; lastActive: string | null; historical?: boolean; }

export function TeamUsageBreakdown({ events, team, role }: { events: DbUsageEvent[]; team: string | null; role: UserRole }) {
  const [teamMembers, setTeamMembers] = React.useState<TeamMember[]>([]);
  const [search, setSearch] = React.useState('');
  const [teamFilter, setTeamFilter] = React.useState('all');
  const [selectedEmail, setSelectedEmail] = React.useState<string | null>(null);
  const canSeeOrganization = role === 'owner';

  React.useEffect(() => {
    if (!canSeeOrganization && !team) { setTeamMembers([]); return; }
    let active = true;
    void fetch('/api/users', { cache: 'no-store' })
      .then(async (response) => {
        const body = await response.json() as { users?: TeamMember[] };
        if (!active || !response.ok) return;
        const users = body.users ?? [];
        setTeamMembers(canSeeOrganization ? users : users.filter((user) => user.team === team));
      })
      .catch(() => { if (active) setTeamMembers([]); });
    return () => { active = false; };
  }, [canSeeOrganization, team]);

  const members = React.useMemo(() => {
    const grouped = new Map<string, MemberUsage>();
    for (const member of teamMembers) grouped.set(member.email.toLowerCase(), { email: member.email, team: member.team, role: member.role, requests: 0, tokens: 0, cost: 0, lastActive: null });
    let historical: MemberUsage | null = null;
    for (const event of events) {
      if (!event.email) {
        historical ??= { email: 'Historical activity', team: null, role: null, requests: 0, tokens: 0, cost: 0, lastActive: null, historical: true };
        historical.requests += 1; historical.tokens += Number(event.total_tokens || 0); historical.cost += Number(event.cost || 0);
        if (!historical.lastActive || event.created_at > historical.lastActive) historical.lastActive = event.created_at;
        continue;
      }
      const key = event.email.toLowerCase();
      const current = grouped.get(key) ?? { email: event.email, team: event.team ?? null, role: null, requests: 0, tokens: 0, cost: 0, lastActive: null };
      current.requests += 1; current.tokens += Number(event.total_tokens || 0); current.cost += Number(event.cost || 0);
      if (!current.lastActive || event.created_at > current.lastActive) current.lastActive = event.created_at;
      grouped.set(key, current);
    }
    const rows = [...grouped.values()];
    if (historical) rows.push(historical);
    const query = search.trim().toLowerCase();
    return rows.filter((member) => (!query || member.email.toLowerCase().includes(query) || member.team?.toLowerCase().includes(query)) && (teamFilter === 'all' || member.team === teamFilter)).sort((a, b) => b.cost - a.cost || b.requests - a.requests || a.email.localeCompare(b.email));
  }, [events, search, teamFilter, teamMembers]);

  const teams = React.useMemo(() => Array.from(new Set(teamMembers.map((member) => member.team).filter((value): value is string => Boolean(value)))).sort(), [teamMembers]);
  const selected = selectedEmail ? teamMembers.find((member) => member.email.toLowerCase() === selectedEmail) ?? null : null;
  const selectedEvents = React.useMemo(() => selectedEmail ? events.filter((event) => event.email?.toLowerCase() === selectedEmail) : [], [events, selectedEmail]);

  return <>
    <Card><CardHeader><CardTitle className="flex items-center gap-2 text-base"><Users className="h-4 w-4 text-primary" />{canSeeOrganization ? 'Organization usage' : 'Team usage'}</CardTitle><CardDescription>{canSeeOrganization ? 'Usage for every registered user in the selected period.' : team ? `${team} members and activity for the selected period.` : 'Assign this account to a team to see team activity.'}</CardDescription></CardHeader>
      <CardContent className="space-y-4">{!canSeeOrganization && !team ? <p className="text-sm text-muted-foreground">No team is assigned to this account.</p> : <>
        <div className={`grid gap-2 ${canSeeOrganization ? 'sm:grid-cols-[minmax(220px,1fr)_200px]' : ''}`}><div className="relative"><Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" /><Input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search member or team" className="pl-9" /></div>{canSeeOrganization ? <Select value={teamFilter} onValueChange={setTeamFilter}><SelectTrigger><SelectValue placeholder="All teams" /></SelectTrigger><SelectContent><SelectItem value="all">All teams</SelectItem>{teams.map((name) => <SelectItem key={name} value={name}>{name}</SelectItem>)}</SelectContent></Select> : null}</div>
        {members.length === 0 ? <p className="text-sm text-muted-foreground">No users match these filters.</p> : <div className="overflow-x-auto rounded-md border"><Table><TableHeader><TableRow><TableHead>Member</TableHead><TableHead>Role</TableHead>{canSeeOrganization ? <TableHead>Team</TableHead> : null}<TableHead className="text-right">Requests</TableHead><TableHead className="text-right">Tokens</TableHead><TableHead className="text-right">Cost</TableHead><TableHead className="text-right">Last activity</TableHead></TableRow></TableHeader><TableBody>{members.map((member) => <TableRow key={member.email} className={member.historical ? '' : 'cursor-pointer'} onClick={() => { if (!member.historical) setSelectedEmail(member.email.toLowerCase()); }}><TableCell className="font-medium">{member.email}</TableCell><TableCell className="capitalize text-muted-foreground">{member.role ?? 'Legacy'}</TableCell>{canSeeOrganization ? <TableCell className="text-muted-foreground">{member.team ?? 'No team'}</TableCell> : null}<TableCell className="text-right">{member.requests.toLocaleString()}</TableCell><TableCell className="text-right">{member.tokens.toLocaleString()}</TableCell><TableCell className="text-right">${member.cost.toFixed(4)}</TableCell><TableCell className="whitespace-nowrap text-right text-muted-foreground">{member.lastActive ? new Date(member.lastActive).toLocaleDateString() : 'No activity'}</TableCell></TableRow>)}</TableBody></Table></div>}
        <p className="text-xs text-muted-foreground">Select a member to inspect their usage.</p>
      </>}</CardContent>
    </Card>
    <MemberUsageSheet member={selected} events={selectedEvents} open={Boolean(selectedEmail)} onOpenChange={(open) => { if (!open) setSelectedEmail(null); }} />
  </>;
}

function MemberUsageSheet({ member, events, open, onOpenChange }: { member: TeamMember | null; events: DbUsageEvent[]; open: boolean; onOpenChange: (open: boolean) => void }) {
  const totals = React.useMemo(() => ({ requests: events.length, tokens: events.reduce((sum, event) => sum + Number(event.total_tokens || 0), 0), cost: events.reduce((sum, event) => sum + Number(event.cost || 0), 0), savings: events.reduce((sum, event) => sum + Number(event.savings || 0), 0), latency: events.length ? Math.round(events.reduce((sum, event) => sum + Number(event.latency_ms || 0), 0) / events.length) : 0 }), [events]);
  const providers = React.useMemo(() => countBy(events, (event) => event.provider || 'Unknown'), [events]);
  const categories = React.useMemo(() => countBy(events, (event) => event.category || 'Unknown'), [events]);
  return <Sheet open={open} onOpenChange={onOpenChange}><SheetContent className="w-full overflow-y-auto sm:max-w-lg"><SheetHeader><SheetTitle className="flex items-center gap-2"><UserRound className="h-4 w-4" />Member analytics</SheetTitle><SheetDescription className="break-all">{member?.email}</SheetDescription></SheetHeader><div className="space-y-5 py-6"><div className="grid grid-cols-2 gap-2"><Metric label="Requests" value={totals.requests.toLocaleString()} /><Metric label="Tokens" value={totals.tokens.toLocaleString()} /><Metric label="Cost" value={`$${totals.cost.toFixed(4)}`} /><Metric label="Saved" value={`$${totals.savings.toFixed(4)}`} /><Metric label="Average latency" value={`${totals.latency}ms`} /><Metric label="Team" value={member?.team ?? 'No team'} /></div><Breakdown title="Providers" rows={providers} /><Breakdown title="Request categories" rows={categories} /></div></SheetContent></Sheet>;
}

function countBy(events: DbUsageEvent[], selector: (event: DbUsageEvent) => string) { const counts = new Map<string, number>(); for (const event of events) { const key = selector(event); counts.set(key, (counts.get(key) ?? 0) + 1); } return [...counts.entries()].sort((a, b) => b[1] - a[1]); }
function Metric({ label, value }: { label: string; value: string }) { return <div className="min-w-0 rounded-md border p-3"><p className="text-xs text-muted-foreground">{label}</p><p className="mt-1 truncate text-sm font-semibold">{value}</p></div>; }
function Breakdown({ title, rows }: { title: string; rows: Array<[string, number]> }) { return <div><h3 className="mb-2 text-sm font-semibold">{title}</h3>{rows.length ? <div className="space-y-2">{rows.map(([label, count]) => <div key={label} className="flex items-center justify-between rounded-md border px-3 py-2 text-sm"><span className="truncate">{label}</span><span className="text-muted-foreground">{count}</span></div>)}</div> : <p className="text-sm text-muted-foreground">No activity in this period.</p>}</div>; }
