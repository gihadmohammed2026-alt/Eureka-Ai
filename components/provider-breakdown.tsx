'use client';

import * as React from 'react';
import { Cpu, Zap, Clock, TrendingDown, Database, Wrench } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import type { DbUsageEvent } from '@/lib/analytics';
import {
  buildProviderDetailSeries,
  buildModelDetailSeries,
  type ProviderDetail,
  type ModelDetail,
} from '@/lib/analytics';
import { PROVIDERS } from '@/lib/eureka/providers';

interface ProviderBreakdownProps {
  events: DbUsageEvent[];
}

export function ProviderBreakdown({ events }: ProviderBreakdownProps) {
  const providers = React.useMemo(() => buildProviderDetailSeries(events), [events]);
  const models = React.useMemo(() => buildModelDetailSeries(events), [events]);

  const totalCost = providers.reduce((s, p) => s + p.cost, 0);
  const totalRequests = providers.reduce((s, p) => s + p.requests, 0);
  const totalSavings = providers.reduce((s, p) => s + p.savings, 0);

  return (
    <div className="space-y-4">
      {/* Provider breakdown table */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base flex items-center gap-2">
            <Cpu className="h-4 w-4 text-primary" />
            Per-Provider Breakdown
          </CardTitle>
          <CardDescription>
            How much each provider was used â€” requests, tokens, cost, savings, and latency.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {providers.length === 0 ? (
            <div className="flex h-32 items-center justify-center text-sm text-muted-foreground">
              No data yet â€” start chatting to see per-provider stats.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Provider</TableHead>
                    <TableHead className="text-right">Requests</TableHead>
                    <TableHead className="text-right">Tokens</TableHead>
                    <TableHead className="text-right">Cost</TableHead>
                    <TableHead className="text-right">Saved</TableHead>
                    <TableHead className="text-right">Cache</TableHead>
                    <TableHead className="text-right">Skills</TableHead>
                    <TableHead className="text-right">Avg Latency</TableHead>
                    <TableHead className="text-right">Share</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {providers.map((p) => (
                    <ProviderRow
                      key={p.provider}
                      p={p}
                      totalRequests={totalRequests}
                      totalCost={totalCost}
                    />
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Model breakdown table */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base flex items-center gap-2">
            <Zap className="h-4 w-4 text-info" />
            Per-Model Breakdown
          </CardTitle>
          <CardDescription>
            Drill down to each individual model â€” see which ones Reeka picks most.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {models.length === 0 ? (
            <div className="flex h-32 items-center justify-center text-sm text-muted-foreground">
              No model usage yet.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Model</TableHead>
                    <TableHead>Provider</TableHead>
                    <TableHead className="text-right">Requests</TableHead>
                    <TableHead className="text-right">Tokens</TableHead>
                    <TableHead className="text-right">Cost</TableHead>
                    <TableHead className="text-right">Saved</TableHead>
                    <TableHead className="text-right">Avg Latency</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {models.map((m) => (
                    <ModelRow key={m.model} m={m} />
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Summary cards */}
      <div className="grid gap-3 md:grid-cols-4">
        <SummaryCard
          icon={<Cpu className="h-4 w-4" />}
          label="Active Providers"
          value={providers.length.toString()}
          sub={`of ${Object.keys(PROVIDERS).length} configured`}
          color="text-primary"
          bg="bg-primary/10"
        />
        <SummaryCard
          icon={<Zap className="h-4 w-4" />}
          label="Active Models"
          value={models.length.toString()}
          sub="distinct models used"
          color="text-info"
          bg="bg-info/10"
        />
        <SummaryCard
          icon={<TrendingDown className="h-4 w-4" />}
          label="Total Savings"
          value={`$${totalSavings.toFixed(4)}`}
          sub="across all providers"
          color="text-success"
          bg="bg-success/10"
        />
        <SummaryCard
          icon={<Clock className="h-4 w-4" />}
          label="Total Cost"
          value={`$${totalCost.toFixed(4)}`}
          sub={`${totalRequests} requests`}
          color="text-warning"
          bg="bg-warning/10"
        />
      </div>
    </div>
  );
}

function ProviderRow({
  p,
  totalRequests,
  totalCost,
}: {
  p: ProviderDetail;
  totalRequests: number;
  totalCost: number;
}) {
  const share = totalRequests > 0 ? (p.requests / totalRequests) * 100 : 0;
  const costShare = totalCost > 0 ? (p.cost / totalCost) * 100 : 0;

  return (
    <TableRow>
      <TableCell>
        <div className="flex items-center gap-2">
          <span className="h-2.5 w-2.5 rounded-full shrink-0" style={{ background: p.color }} />
          <span className="font-medium text-sm">{p.label}</span>
        </div>
      </TableCell>
      <TableCell className="text-right font-mono text-sm">{p.requests}</TableCell>
      <TableCell className="text-right font-mono text-sm">{p.tokens.toLocaleString()}</TableCell>
      <TableCell className="text-right font-mono text-sm">${p.cost.toFixed(4)}</TableCell>
      <TableCell className="text-right font-mono text-sm text-success">
        {p.savings > 0 ? `$${p.savings.toFixed(4)}` : 'â€”'}
      </TableCell>
      <TableCell className="text-right">
        {p.cacheHits > 0 ? (
          <Badge variant="secondary" className="text-[10px] gap-1">
            <Database className="h-2.5 w-2.5" />
            {p.cacheHits}
          </Badge>
        ) : (
          <span className="text-muted-foreground/40 text-xs">â€”</span>
        )}
      </TableCell>
      <TableCell className="text-right">
        {p.skillHits > 0 ? (
          <Badge variant="secondary" className="text-[10px] gap-1">
            <Wrench className="h-2.5 w-2.5" />
            {p.skillHits}
          </Badge>
        ) : (
          <span className="text-muted-foreground/40 text-xs">â€”</span>
        )}
      </TableCell>
      <TableCell className="text-right font-mono text-sm">{p.avgLatency}ms</TableCell>
      <TableCell className="text-right">
        <div className="flex items-center justify-end gap-2">
          <div className="w-16 h-1.5 rounded-full bg-muted overflow-hidden">
            <div
              className="h-full rounded-full"
              style={{ width: `${share}%`, background: p.color }}
            />
          </div>
          <span className="text-xs text-muted-foreground font-mono w-8 text-right">
            {share.toFixed(0)}%
          </span>
        </div>
      </TableCell>
    </TableRow>
  );
}

function ModelRow({ m }: { m: ModelDetail }) {
  return (
    <TableRow>
      <TableCell>
        <div className="flex items-center gap-2">
          <span className="h-2 w-2 rounded-full shrink-0" style={{ background: m.color }} />
          <span className="font-mono text-sm">{m.model}</span>
        </div>
      </TableCell>
      <TableCell>
        <span className="text-xs text-muted-foreground">{m.providerLabel}</span>
      </TableCell>
      <TableCell className="text-right font-mono text-sm">{m.requests}</TableCell>
      <TableCell className="text-right font-mono text-sm">{m.tokens.toLocaleString()}</TableCell>
      <TableCell className="text-right font-mono text-sm">${m.cost.toFixed(4)}</TableCell>
      <TableCell className="text-right font-mono text-sm text-success">
        {m.savings > 0 ? `$${m.savings.toFixed(4)}` : 'â€”'}
      </TableCell>
      <TableCell className="text-right font-mono text-sm">{m.avgLatency}ms</TableCell>
    </TableRow>
  );
}

function SummaryCard({
  icon,
  label,
  value,
  sub,
  color,
  bg,
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
  sub: string;
  color: string;
  bg: string;
}) {
  return (
    <Card>
      <CardContent className="pt-4">
        <div className="flex items-center justify-between mb-2">
          <span className="text-[11px] font-medium text-muted-foreground uppercase tracking-wide">
            {label}
          </span>
          <span className={`flex h-7 w-7 items-center justify-center rounded-md ${bg}`}>
            <span className={color}>{icon}</span>
          </span>
        </div>
        <div className="text-lg font-bold">{value}</div>
        <div className="text-[11px] text-muted-foreground mt-0.5">{sub}</div>
      </CardContent>
    </Card>
  );
}
