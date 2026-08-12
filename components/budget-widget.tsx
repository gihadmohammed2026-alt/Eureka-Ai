'use client';

import * as React from 'react';
import { Wallet, TrendingDown, Pencil, Check, X } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Progress } from '@/components/ui/progress';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { cn } from '@/lib/utils';
import { toast } from 'sonner';
import { hasPermission } from '@/lib/auth/permissions';
import type { UserRole } from '@/lib/auth/roles';
import { getAppSettings, updateAppSettings, getTotalSpent, type DbAppSettings } from '@/lib/db-safe';

interface BudgetWidgetProps {
  refreshKey?: number;
  userRole: UserRole;
}

export function BudgetWidget({ refreshKey, userRole }: BudgetWidgetProps) {
  const canManageBudget = hasPermission(userRole, 'budgets.manage');
  const [settings, setSettings] = React.useState<DbAppSettings | null>(null);
  const [spent, setSpent] = React.useState(0);
  const [editing, setEditing] = React.useState(false);
  const [draft, setDraft] = React.useState('');
  const [saving, setSaving] = React.useState(false);

  React.useEffect(() => {
    let active = true;
    (async () => {
      try {
        const [s, total] = await Promise.all([getAppSettings(), getTotalSpent()]);
        if (!active) return;
        setSettings(s);
        setSpent(total);
        setDraft(String(s.budget_limit));
      } catch (err) {
        console.error('Failed to load budget', err);
      }
    })();
    return () => { active = false; };
  }, [refreshKey]);

  const limit = settings?.budget_limit ?? 10;
  const threshold = settings?.budget_alert_threshold ?? 80;
  const pct = limit > 0 ? Math.min((spent / limit) * 100, 100) : 0;
  const remaining = Math.max(limit - spent, 0);
  const over = spent > limit;
  const near = !over && pct >= threshold;

  const save = async () => {
    const n = parseFloat(draft);
    if (!Number.isFinite(n) || n <= 0) {
      toast.error('Enter a valid amount');
      return;
    }
    setSaving(true);
    try {
      const updated = await updateAppSettings({ budget_limit: n });
      setSettings(updated);
      setEditing(false);
      toast.success('Budget limit updated');
    } catch {
      toast.error('Could not update budget');
    } finally {
      setSaving(false);
    }
  };

  if (!settings) {
    return (
      <Card>
        <CardContent className="py-6">
          <div className="h-16 animate-pulse rounded bg-muted/40" />
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className={cn(over && 'border-error/40')}>
      <CardHeader className="pb-3">
        <CardTitle className="text-base flex items-center gap-2">
          <Wallet className="h-4 w-4 text-primary" />
          Budget Limit
        </CardTitle>
        <CardDescription>
          Set a monthly spending cap for AI requests.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        <div className="flex items-end justify-between gap-3">
          <div>
            <div className="text-2xl font-bold tracking-tight">
              ${spent.toFixed(4)}
            </div>
            <div className="text-[11px] text-muted-foreground mt-0.5">
              spent of ${limit.toFixed(2)} {settings.budget_period}
            </div>
          </div>
          {editing ? (
            <div className="flex items-center gap-1.5">
              <Input
                type="number"
                step="0.50"
                min="0.50"
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                className="w-24 h-8 text-sm"
                onKeyDown={(e) => e.key === 'Enter' && save()}
                disabled={saving}
              />
              <Tooltip>
                <TooltipTrigger asChild>
                  <Button size="icon" className="h-8 w-8" onClick={save} disabled={saving} aria-label="Save budget limit">
                    <Check className="h-3.5 w-3.5" />
                  </Button>
                </TooltipTrigger>
                <TooltipContent>Save</TooltipContent>
              </Tooltip>
              <Tooltip>
                <TooltipTrigger asChild>
                  <Button
                    size="icon"
                    variant="ghost"
                    className="h-8 w-8"
                    onClick={() => { setEditing(false); setDraft(String(limit)); }}
                    disabled={saving}
                    aria-label="Cancel"
                  >
                    <X className="h-3.5 w-3.5" />
                  </Button>
                </TooltipTrigger>
                <TooltipContent>Cancel</TooltipContent>
              </Tooltip>
            </div>
          ) : (
            <Button variant="outline" size="sm" className="h-8 gap-1.5" onClick={() => setEditing(true)} disabled={!canManageBudget}>
              <Pencil className="h-3 w-3" />
              Edit
            </Button>
          )}
        </div>

        <div>
          <Progress
            value={pct}
            className={cn('h-2', over && '[&>div]:bg-error', near && '[&>div]:bg-warning')}
          />
          <div className="flex items-center justify-between mt-1.5">
            <span className="text-[11px] text-muted-foreground">{pct.toFixed(0)}% used</span>
            {over ? (
              <span className="text-[11px] text-error font-medium flex items-center gap-1">
                <TrendingDown className="h-3 w-3 rotate-180" />
                Over by ${(spent - limit).toFixed(4)}
              </span>
            ) : (
              <span className="text-[11px] text-muted-foreground">
                ${remaining.toFixed(4)} remaining
              </span>
            )}
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
