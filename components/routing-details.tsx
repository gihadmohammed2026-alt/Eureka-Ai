'use client';

import { Activity, BarChart3, ChevronRight, Clock3, Coins, Gauge, Route, Sparkles } from 'lucide-react';
import { Button } from '@/components/ui/button';
import type { ChatMessage } from '@/lib/eureka/types';
import { PROVIDERS } from '@/lib/eureka/providers';

interface RoutingDetailsProps {
  message?: ChatMessage;
  onViewAnalytics: () => void;
}

export function RoutingDetails({ message, onViewAnalytics }: RoutingDetailsProps) {
  const trace = message?.trace;
  const provider = message?.provider ? PROVIDERS[message.provider] : null;
  const model = trace?.route.model;
  const tokens = trace ? trace.actualInputTokens + trace.actualOutputTokens : message?.tokens ?? 0;
  const cost = trace?.actualCost ?? message?.cost ?? 0;
  const saved = trace?.savings ?? message?.saved ?? 0;

  return (
    <aside className="hidden w-[286px] shrink-0 border-l border-border bg-sidebar/40 xl:flex xl:flex-col">
      <div className="flex h-14 items-center gap-2 border-b border-border px-5">
        <Route className="h-4 w-4 text-primary" />
        <h2 className="text-sm font-semibold">Routing details</h2>
      </div>
      <div className="flex-1 space-y-6 overflow-y-auto px-5 py-5">
        <section>
          <p className="text-[11px] font-medium uppercase text-muted-foreground">Chosen model</p>
          <div className="mt-3 flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-md" style={{ backgroundColor: provider ? `${provider.color}18` : undefined, color: provider?.color }}>
              <Sparkles className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold">{model?.label ?? 'Auto route'}</p>
              <div className="mt-0.5 flex items-center gap-1.5 text-xs text-muted-foreground">
                <span className="h-1.5 w-1.5 rounded-full bg-success" />
                {provider?.label ?? 'Ready'}
              </div>
            </div>
          </div>
        </section>
        <section className="border-t border-border pt-5">
          <p className="text-[11px] font-medium uppercase text-muted-foreground">Decision</p>
          <p className="mt-2 text-sm font-semibold">{trace ? `Best for ${trace.classification.category}` : 'Waiting for your next request'}</p>
          <p className="mt-1 text-xs leading-relaxed text-muted-foreground">{trace?.route.reasoning ?? 'Eureka will evaluate complexity, speed, and cost before choosing a model.'}</p>
        </section>
        <section className="space-y-3 border-t border-border pt-5 text-sm">
          <DetailRow icon={Clock3} label="Latency" value={trace ? `${(trace.latencyMs / 1000).toFixed(1)}s` : '-'} />
          <DetailRow icon={Activity} label="Input tokens" value={trace?.actualInputTokens.toLocaleString() ?? '-'} />
          <DetailRow icon={Gauge} label="Output tokens" value={trace?.actualOutputTokens.toLocaleString() ?? '-'} />
          <DetailRow icon={Coins} label="Est. cost" value={cost ? `$${cost.toFixed(4)}` : '-'} accent />
        </section>
        <section className="border-t border-border pt-5">
          <div className="flex items-center justify-between text-xs"><span className="text-muted-foreground">Savings vs. baseline</span><span className="font-medium text-success">{saved ? `$${saved.toFixed(4)}` : '$0.0000'}</span></div>
          <div className="mt-4 flex items-center justify-between text-xs"><span className="text-muted-foreground">Tokens processed</span><span className="font-medium">{tokens.toLocaleString()}</span></div>
        </section>
      </div>
      <div className="border-t border-border p-4">
        <Button variant="outline" className="w-full justify-between" onClick={onViewAnalytics}>
          <span className="flex items-center gap-2"><BarChart3 className="h-4 w-4" />View analytics</span>
          <ChevronRight className="h-4 w-4" />
        </Button>
      </div>
    </aside>
  );
}

function DetailRow({ icon: Icon, label, value, accent }: { icon: typeof Clock3; label: string; value: string; accent?: boolean }) {
  return <div className="flex items-center gap-2.5"><Icon className="h-4 w-4 text-muted-foreground" /><span className="flex-1 text-muted-foreground">{label}</span><span className={accent ? 'font-medium text-warning' : 'font-medium'}>{value}</span></div>;
}
