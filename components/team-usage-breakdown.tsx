'use client';

import * as React from 'react';
import { Users } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import type { DbUsageEvent } from '@/lib/analytics';

export function TeamUsageBreakdown({ events, team }: { events: DbUsageEvent[]; team: string | null }) {
  const members = React.useMemo(() => {
    const grouped = new Map<string, { email: string; requests: number; tokens: number; cost: number; lastActive: string }>();
    for (const event of events) {
      const email = event.email || 'Historical browser activity';
      const current = grouped.get(email) ?? { email, requests: 0, tokens: 0, cost: 0, lastActive: event.created_at };
      current.requests += 1;
      current.tokens += Number(event.total_tokens || 0);
      current.cost += Number(event.cost || 0);
      if (event.created_at > current.lastActive) current.lastActive = event.created_at;
      grouped.set(email, current);
    }
    return [...grouped.values()].sort((a, b) => b.cost - a.cost || b.requests - a.requests);
  }, [events]);

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-base"><Users className="h-4 w-4 text-primary" />Team usage</CardTitle>
        <CardDescription>{team ? `${team} activity for the selected period.` : 'Assign this Manager to a team to see team-scoped activity.'}</CardDescription>
      </CardHeader>
      <CardContent>
        {!team ? <p className="text-sm text-muted-foreground">No team is assigned to this Manager.</p> : members.length === 0 ? <p className="text-sm text-muted-foreground">No team requests have been recorded yet.</p> : <div className="overflow-x-auto"><Table><TableHeader><TableRow><TableHead>Member</TableHead><TableHead className="text-right">Requests</TableHead><TableHead className="text-right">Tokens</TableHead><TableHead className="text-right">Cost</TableHead><TableHead className="text-right">Last activity</TableHead></TableRow></TableHeader><TableBody>{members.map((member) => <TableRow key={member.email}><TableCell className="font-medium">{member.email}</TableCell><TableCell className="text-right">{member.requests.toLocaleString()}</TableCell><TableCell className="text-right">{member.tokens.toLocaleString()}</TableCell><TableCell className="text-right">${member.cost.toFixed(4)}</TableCell><TableCell className="whitespace-nowrap text-right text-muted-foreground">{new Date(member.lastActive).toLocaleDateString()}</TableCell></TableRow>)}</TableBody></Table></div>}
      </CardContent>
    </Card>
  );
}
