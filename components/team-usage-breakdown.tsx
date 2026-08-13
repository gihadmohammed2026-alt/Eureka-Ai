'use client';

import * as React from 'react';
import { Users } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import type { DbUsageEvent } from '@/lib/analytics';

interface TeamMember { email: string; team: string | null; role: string; }
interface MemberUsage { email: string; role: string | null; requests: number; tokens: number; cost: number; lastActive: string | null; historical?: boolean; }

export function TeamUsageBreakdown({ events, team }: { events: DbUsageEvent[]; team: string | null }) {
  const [teamMembers, setTeamMembers] = React.useState<TeamMember[]>([]);

  React.useEffect(() => {
    if (!team) { setTeamMembers([]); return; }
    let active = true;
    void fetch('/api/users', { cache: 'no-store' })
      .then(async (response) => {
        const body = await response.json() as { users?: TeamMember[] };
        if (active && response.ok) setTeamMembers((body.users ?? []).filter((user) => user.team === team));
      })
      .catch(() => { if (active) setTeamMembers([]); });
    return () => { active = false; };
  }, [team]);

  const members = React.useMemo(() => {
    const grouped = new Map<string, MemberUsage>();
    for (const member of teamMembers) grouped.set(member.email.toLowerCase(), { email: member.email, role: member.role, requests: 0, tokens: 0, cost: 0, lastActive: null });

    let historical: MemberUsage | null = null;
    for (const event of events) {
      if (!event.email) {
        historical ??= { email: 'Historical browser activity', role: null, requests: 0, tokens: 0, cost: 0, lastActive: null, historical: true };
        historical.requests += 1; historical.tokens += Number(event.total_tokens || 0); historical.cost += Number(event.cost || 0);
        if (!historical.lastActive || event.created_at > historical.lastActive) historical.lastActive = event.created_at;
        continue;
      }
      const key = event.email.toLowerCase();
      const current = grouped.get(key) ?? { email: event.email, role: null, requests: 0, tokens: 0, cost: 0, lastActive: null };
      current.requests += 1; current.tokens += Number(event.total_tokens || 0); current.cost += Number(event.cost || 0);
      if (!current.lastActive || event.created_at > current.lastActive) current.lastActive = event.created_at;
      grouped.set(key, current);
    }
    const rows = [...grouped.values()].sort((a, b) => b.cost - a.cost || b.requests - a.requests || a.email.localeCompare(b.email));
    return historical ? [...rows, historical] : rows;
  }, [events, teamMembers]);

  return <Card><CardHeader><CardTitle className="flex items-center gap-2 text-base"><Users className="h-4 w-4 text-primary" />Team usage</CardTitle><CardDescription>{team ? `${team} members and activity for the selected period.` : 'Assign this Admin or Team Lead to a team to see team-scoped activity.'}</CardDescription></CardHeader><CardContent>{!team ? <p className="text-sm text-muted-foreground">No team is assigned to this account.</p> : members.length === 0 ? <p className="text-sm text-muted-foreground">No users are assigned to this team.</p> : <div className="overflow-x-auto"><Table><TableHeader><TableRow><TableHead>Member</TableHead><TableHead>Role</TableHead><TableHead className="text-right">Requests</TableHead><TableHead className="text-right">Tokens</TableHead><TableHead className="text-right">Cost</TableHead><TableHead className="text-right">Last activity</TableHead></TableRow></TableHeader><TableBody>{members.map((member) => <TableRow key={member.email}><TableCell className="font-medium">{member.email}</TableCell><TableCell className="capitalize text-muted-foreground">{member.role ?? 'Legacy'}</TableCell><TableCell className="text-right">{member.requests.toLocaleString()}</TableCell><TableCell className="text-right">{member.tokens.toLocaleString()}</TableCell><TableCell className="text-right">${member.cost.toFixed(4)}</TableCell><TableCell className="whitespace-nowrap text-right text-muted-foreground">{member.lastActive ? new Date(member.lastActive).toLocaleDateString() : 'No activity'}</TableCell></TableRow>)}</TableBody></Table></div>}</CardContent></Card>;
}
