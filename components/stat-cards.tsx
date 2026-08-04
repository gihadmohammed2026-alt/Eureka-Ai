'use client';

import * as React from 'react';
import { Sparkles, TrendingDown, Zap, Database, Wrench, Clock } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Progress } from '@/components/ui/progress';
import type { UsageStats } from '@/lib/eureka/types';
import { cn } from '@/lib/utils';

interface StatCardsProps {
  stats: UsageStats;
}

export function StatCards({ stats }: StatCardsProps) {
  const totalSavings = stats.cacheSavings + stats.skillSavings + Math.max(stats.savedCost - stats.cacheSavings - stats.skillSavings, 0);
  const savingsRate = stats.estimatedCost + totalSavings > 0
    ? (totalSavings / (stats.estimatedCost + totalSavings)) * 100
    : 0;
  const cacheRate = stats.totalRequests > 0 ? (stats.cacheHits / stats.totalRequests) * 100 : 0;
  const skillRate = stats.totalRequests > 0 ? (stats.skillHits / stats.totalRequests) * 100 : 0;

  const cards = [
    {
      label: 'Total Requests',
      value: stats.totalRequests.toLocaleString(),
      icon: Sparkles,
      color: 'text-primary',
      bg: 'bg-primary/10',
      sub: `${stats.totalTokens.toLocaleString()} tokens`,
    },
    {
      label: 'Estimated Cost',
      value: `$${stats.estimatedCost.toFixed(4)}`,
      icon: Zap,
      color: 'text-info',
      bg: 'bg-info/10',
      sub: `${stats.promptTokens.toLocaleString()} in / ${stats.completionTokens.toLocaleString()} out`,
    },
    {
      label: 'Total Saved',
      value: `$${totalSavings.toFixed(4)}`,
      icon: TrendingDown,
      color: 'text-success',
      bg: 'bg-success/10',
      sub: `${savingsRate.toFixed(0)}% savings rate`,
      progress: savingsRate,
    },
    {
      label: 'Cache Hit Rate',
      value: `${cacheRate.toFixed(0)}%`,
      icon: Database,
      color: 'text-info',
      bg: 'bg-info/10',
      sub: `${stats.cacheHits} cache hits`,
      progress: cacheRate,
    },
    {
      label: 'Skill Hit Rate',
      value: `${skillRate.toFixed(0)}%`,
      icon: Wrench,
      color: 'text-success',
      bg: 'bg-success/10',
      sub: `${stats.skillHits} skill answers`,
      progress: skillRate,
    },
    {
      label: 'Avg Latency',
      value: `${stats.avgLatency}ms`,
      icon: Clock,
      color: 'text-warning',
      bg: 'bg-warning/10',
      sub: 'per request',
    },
  ];

  return (
    <div className="grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-6">
      {cards.map((c) => {
        const Icon = c.icon;
        return (
          <Card key={c.label} className="overflow-hidden">
            <CardHeader className="pb-2 pt-3 px-3">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-medium text-muted-foreground uppercase tracking-wide">
                  {c.label}
                </span>
                <span className={cn('flex h-6 w-6 items-center justify-center rounded-md', c.bg)}>
                  <Icon className={cn('h-3.5 w-3.5', c.color)} />
                </span>
              </div>
            </CardHeader>
            <CardContent className="px-3 pb-3">
              <div className="text-xl font-bold tracking-tight">{c.value}</div>
              <div className="text-[11px] text-muted-foreground mt-0.5">{c.sub}</div>
              {c.progress !== undefined && (
                <Progress value={c.progress} className="h-1 mt-2" />
              )}
            </CardContent>
          </Card>
        );
      })}
    </div>
  );
}
