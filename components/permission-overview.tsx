'use client';

import { Check, Minus, ShieldCheck } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { PERMISSION_GROUPS } from '@/lib/auth/permissions';
import { ROLE_DESCRIPTIONS, ROLE_LABELS, USER_ROLES, type UserRole } from '@/lib/auth/roles';

export function PermissionOverview({ currentRole }: { currentRole: UserRole }) {
  return (
    <Card>
      <CardHeader>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <CardTitle className="flex items-center gap-2 text-base"><ShieldCheck className="h-4 w-4 text-primary" />Roles &amp; permissions</CardTitle>
            <CardDescription className="mt-1">Your access level and the organization permission model.</CardDescription>
          </div>
          <Badge variant="outline" className="border-primary/40 bg-primary/10 text-primary">You are {ROLE_LABELS[currentRole]}</Badge>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        <p className="text-sm text-muted-foreground">{ROLE_DESCRIPTIONS[currentRole]}</p>
        <div className="overflow-hidden rounded-md border">
          <Table>
            <TableHeader><TableRow><TableHead className="min-w-52">Capability</TableHead>{USER_ROLES.map((role) => <TableHead key={role} className="min-w-24 text-center">{ROLE_LABELS[role]}</TableHead>)}</TableRow></TableHeader>
            <TableBody>
              {PERMISSION_GROUPS.map((permission) => (
                <TableRow key={permission.label}>
                  <TableCell><p className="font-medium">{permission.label}</p><p className="mt-0.5 text-xs text-muted-foreground">{permission.description}</p></TableCell>
                  {USER_ROLES.map((role) => {
                    const allowed = permission.roles.includes(role);
                    return <TableCell key={role} className="text-center"><span className="inline-flex" title={allowed ? 'Allowed' : 'Not allowed'}>{allowed ? <Check className="h-4 w-4 text-emerald-500" /> : <Minus className="h-4 w-4 text-muted-foreground/50" />}<span className="sr-only">{allowed ? 'Allowed' : 'Not allowed'}</span></span></TableCell>;
                  })}
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      </CardContent>
    </Card>
  );
}
