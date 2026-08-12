'use client';

import * as React from 'react';
import { Sparkles, Trash2, Database, Activity, RefreshCw, ShieldCheck } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Switch } from '@/components/ui/switch';
import { Label } from '@/components/ui/label';
import { Separator } from '@/components/ui/separator';
import { clearCache, getCacheStats } from '@/lib/eureka/cache';
import { listSkills } from '@/lib/eureka/skills';
import { ALL_MODELS, PROVIDERS } from '@/lib/eureka/providers';
import { toast } from 'sonner';
import { MemorySettings } from '@/components/memory-settings';
import { analyticsScopeLabel, type UserAccess } from '@/lib/auth/access';
import { UserManagement } from '@/components/user-management';

export function SettingsView({ email, access }: { email: string | null; access: UserAccess }) {
  const [cacheStats, setCacheStats] = React.useState({ entries: 0, totalHits: 0 });
  const [enableCache, setEnableCache] = React.useState(true);
  const [enableSkills, setEnableSkills] = React.useState(true);
  const [enableOptimizer, setEnableOptimizer] = React.useState(true);
  const [enableCompression, setEnableCompression] = React.useState(true);
  const [providerStatus, setProviderStatus] = React.useState<{ configured: boolean; healthy: boolean; latencyMs?: number; label?: string; usage?: number | null; limit?: number | null; remaining?: number | null; message?: string } | null>(null);
  const [checkingProvider, setCheckingProvider] = React.useState(false);

  const checkProvider = React.useCallback(async () => {
    setCheckingProvider(true);
    try {
      const response = await fetch('/api/provider-status', { cache: 'no-store' });
      setProviderStatus(await response.json());
    } catch { setProviderStatus({ configured: false, healthy: false, message: 'Diagnostics unavailable' }); }
    finally { setCheckingProvider(false); }
  }, []);

  React.useEffect(() => {
    setCacheStats(getCacheStats());
    void checkProvider();
  }, [checkProvider]);

  const handleClearCache = () => {
    clearCache();
    setCacheStats({ entries: 0, totalHits: 0 });
    toast.success('Semantic cache cleared');
  };

  const skills = listSkills();

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <h2 className="text-2xl font-bold">Settings</h2>
        <p className="text-sm text-muted-foreground mt-1">
          Configure the Reeka orchestrator engine.
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <ShieldCheck className="h-4 w-4 text-primary" />
            Access &amp; permissions
          </CardTitle>
          <CardDescription>Your role controls the data and administrative actions available to you.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="grid gap-3 sm:grid-cols-3">
            <Metric label="Account" value={email ?? 'Local demo'} />
            <Metric label="Role" value={access.role.charAt(0).toUpperCase() + access.role.slice(1)} />
            <Metric label="Analytics" value={analyticsScopeLabel(access.analyticsScope)} />
          </div>
          <p className="text-xs text-muted-foreground">
            {access.canViewBilling
              ? 'Billing, organization analytics, and member management are enabled.'
              : access.canManageMembers
                ? 'Organization analytics and member management are enabled. Billing values remain private.'
                : access.analyticsScope === 'team'
                  ? 'Analytics is limited to your assigned team. Billing values remain private.'
                  : 'Analytics is limited to your own activity. Billing values remain private.'}
          </p>
        </CardContent>
      </Card>

      {access.role === 'owner' ? <UserManagement currentEmail={email} /> : null}

      {/* Engine toggles */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Orchestrator Engine</CardTitle>
          <CardDescription>Toggle the optimization layers on or off.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <ToggleRow
            label="Prompt Optimizer"
            desc="Improve prompts before sending to the model"
            checked={enableOptimizer}
            onChange={setEnableOptimizer}
          />
          <Separator />
          <ToggleRow
            label="Skills Engine"
            desc="Answer with built-in skills when possible (skip the LLM)"
            checked={enableSkills}
            onChange={setEnableSkills}
          />
          <Separator />
          <ToggleRow
            label="Semantic Cache"
            desc="Return cached answers for similar questions"
            checked={enableCache}
            onChange={setEnableCache}
          />
          <Separator />
          <ToggleRow
            label="Memory Compression"
            desc="Summarize long conversations to save tokens"
            checked={enableCompression}
            onChange={setEnableCompression}
          />
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle className="flex items-center gap-2 text-base"><Activity className="h-4 w-4 text-primary" />Provider diagnostics</CardTitle><CardDescription>Server-side OpenRouter status. API keys are never returned to the browser.</CardDescription></CardHeader>
        <CardContent className="space-y-3"><div className="flex items-center gap-3 rounded-md border p-3"><span className={`h-2.5 w-2.5 rounded-full ${providerStatus?.healthy ? 'bg-emerald-500' : 'bg-destructive'}`} /><div className="min-w-0 flex-1"><p className="text-sm font-medium">{providerStatus?.healthy ? 'OpenRouter connected' : providerStatus?.configured ? 'OpenRouter unavailable' : 'OpenRouter not configured'}</p><p className="text-xs text-muted-foreground">{providerStatus?.message ?? (providerStatus?.latencyMs ? `OpenRouter - ${providerStatus.latencyMs}ms` : 'Checking connection...')}</p></div><Button variant="outline" size="sm" onClick={checkProvider} disabled={checkingProvider}><RefreshCw className={`mr-1.5 h-3.5 w-3.5 ${checkingProvider ? 'animate-spin' : ''}`} />Test</Button></div>{providerStatus?.healthy ? <div className="grid grid-cols-3 gap-2 text-center"><Metric label="Usage" value={providerStatus.usage == null ? 'N/A' : `$${providerStatus.usage.toFixed(4)}`} /><Metric label="Limit" value={providerStatus.limit == null ? 'No limit' : `$${providerStatus.limit.toFixed(2)}`} /><Metric label="Remaining" value={providerStatus.remaining == null ? 'N/A' : `$${providerStatus.remaining.toFixed(2)}`} /></div> : null}</CardContent>
      </Card>

      <MemorySettings />

      {/* Cache management */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base flex items-center gap-2">
            <Database className="h-4 w-4 text-primary" />
            Semantic Cache
          </CardTitle>
          <CardDescription>
            {cacheStats.entries} cached answers | {cacheStats.totalHits} total hits
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Button variant="outline" size="sm" onClick={handleClearCache} className="gap-2">
            <Trash2 className="h-3.5 w-3.5" />
            Clear cache
          </Button>
        </CardContent>
      </Card>

      {/* Skills */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Built-in Skills ({skills.length})</CardTitle>
          <CardDescription>These answer instantly without an LLM call.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-2">
          {skills.map((s) => (
            <div key={s.id} className="flex items-start gap-3 rounded-lg border border-border p-3">
              <div className="flex h-8 w-8 items-center justify-center rounded-md bg-primary/10 text-primary shrink-0">
                <Sparkles className="h-4 w-4" />
              </div>
              <div>
                <div className="text-sm font-medium">{s.name}</div>
                <div className="text-xs text-muted-foreground">{s.description}</div>
              </div>
            </div>
          ))}
        </CardContent>
      </Card>

      {/* Providers */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Configured Providers ({Object.keys(PROVIDERS).length})</CardTitle>
          <CardDescription>{ALL_MODELS.length} models across {Object.keys(PROVIDERS).length} providers.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-2">
          {Object.values(PROVIDERS).map((p) => (
            <div key={p.id} className="flex items-center gap-3 rounded-lg border border-border p-3">
              <span className="h-3 w-3 rounded-full shrink-0" style={{ background: p.color }} />
              <div className="flex-1">
                <div className="text-sm font-medium">{p.label}</div>
                <div className="text-xs text-muted-foreground">
                  {p.models.map((m) => m.label).join(', ')}
                </div>
              </div>
              <span className="text-xs text-muted-foreground">{p.models.length} models</span>
            </div>
          ))}
        </CardContent>
      </Card>
    </div>
  );
}

function ToggleRow({
  label,
  desc,
  checked,
  onChange,
}: {
  label: string;
  desc: string;
  checked: boolean;
  onChange: (v: boolean) => void;
}) {
  return (
    <div className="flex items-center justify-between gap-4">
      <div className="space-y-0.5">
        <Label className="text-sm">{label}</Label>
        <p className="text-xs text-muted-foreground">{desc}</p>
      </div>
      <Switch checked={checked} onCheckedChange={onChange} />
    </div>
  );
}

function Metric({ label, value }: { label: string; value: string }) {
  return <div className="rounded-md border p-2"><p className="text-[10px] text-muted-foreground">{label}</p><p className="mt-0.5 text-xs font-medium">{value}</p></div>;
}
