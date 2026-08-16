'use client';

import * as React from 'react';
import { Activity, Download, HardDrive, RefreshCw, Save } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import type { UserRole } from '@/lib/auth/roles';

interface SystemStatus {
  status: 'healthy' | 'degraded';
  storage: { writable: boolean; files: Array<{ name: string; exists: boolean; bytes: number; records: number | null; updatedAt: string | null }> };
  backups: Array<{ name: string; bytes: number; createdAt: string }>;
  timestamp: string;
}

export function SystemManagement({ role }: { role: UserRole }) {
  const [status, setStatus] = React.useState<SystemStatus | null>(null);
  const [loading, setLoading] = React.useState(false);
  const [creating, setCreating] = React.useState(false);

  const refresh = React.useCallback(async () => {
    setLoading(true);
    try {
      const response = await fetch('/api/system-status', { cache: 'no-store' });
      const body = await response.json().catch(() => null) as SystemStatus & { error?: string } | null;
      if (!response.ok || !body) throw new Error(body?.error || 'Could not load system status.');
      setStatus(body);
    } catch (error) { toast.error(error instanceof Error ? error.message : 'Could not load system status.'); }
    finally { setLoading(false); }
  }, []);

  React.useEffect(() => { void refresh(); }, [refresh]);

  async function createBackup() {
    setCreating(true);
    try {
      const response = await fetch('/api/backups', { method: 'POST' });
      const body = await response.json().catch(() => null) as { error?: string } | null;
      if (!response.ok) throw new Error(body?.error || 'Could not create backup.');
      toast.success('Server backup created');
      await refresh();
    } catch (error) { toast.error(error instanceof Error ? error.message : 'Could not create backup.'); }
    finally { setCreating(false); }
  }

  return <Card>
    <CardHeader>
      <div className="flex items-start justify-between gap-3">
        <div><CardTitle className="flex items-center gap-2 text-base"><Activity className="h-4 w-4 text-primary" />System health</CardTitle><CardDescription>Storage integrity, record counts, and protected data backups.</CardDescription></div>
        <Button variant="outline" size="icon" onClick={() => void refresh()} disabled={loading} aria-label="Refresh system status"><RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} /></Button>
      </div>
    </CardHeader>
    <CardContent className="space-y-4">
      <div className="flex items-center gap-3 rounded-md border p-3"><span className={`h-2.5 w-2.5 rounded-full ${status?.status === 'healthy' ? 'bg-emerald-500' : 'bg-destructive'}`} /><div><p className="text-sm font-medium">{status?.status === 'healthy' ? 'Storage healthy' : status ? 'Storage needs attention' : 'Checking storage...'}</p><p className="text-xs text-muted-foreground">{status ? `${status.storage.files.reduce((sum, file) => sum + (file.records ?? 0), 0).toLocaleString()} stored records` : 'Reading server data files'}</p></div></div>
      {status ? <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-5">{status.storage.files.map((file) => <div key={file.name} className="min-w-0 rounded-md border p-2"><p className="truncate text-xs font-medium">{file.name}</p><p className="mt-1 text-xs text-muted-foreground">{file.records == null ? 'Invalid JSON' : `${file.records.toLocaleString()} records`}</p></div>)}</div> : null}
      {role === 'owner' ? <div className="flex flex-wrap items-center gap-2 border-t pt-4"><Button variant="outline" onClick={() => void createBackup()} disabled={creating}><Save className="mr-2 h-4 w-4" />{creating ? 'Creating...' : 'Create server backup'}</Button><Button variant="outline" asChild><a href="/api/backups" download><Download className="mr-2 h-4 w-4" />Download backup</a></Button><span className="flex items-center gap-1.5 text-xs text-muted-foreground"><HardDrive className="h-3.5 w-3.5" />{status?.backups.length ?? 0} server backups, latest 10 retained</span></div> : null}
    </CardContent>
  </Card>;
}
