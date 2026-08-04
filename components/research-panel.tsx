'use client';

import * as React from 'react';
import {
  Search,
  Brain,
  FileSearch,
  PenLine,
  CheckCircle2,
  Loader2,
  Circle,
  ChevronDown,
  ChevronRight,
  ExternalLink,
  Clock,
  DollarSign,
  Pause,
  Play,
  Gauge,
  Cpu,
} from 'lucide-react';
import type { ResearchStep } from '@/lib/eureka/types';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';

const STEP_ICONS: Record<string, React.ReactNode> = {
  plan: <Brain className="h-3.5 w-3.5" />,
  search: <Search className="h-3.5 w-3.5" />,
  analyze: <FileSearch className="h-3.5 w-3.5" />,
  synthesize: <PenLine className="h-3.5 w-3.5" />,
};

function StatusIcon({ status }: { status: ResearchStep['status'] }) {
  if (status === 'done') return <CheckCircle2 className="h-3.5 w-3.5 text-primary shrink-0" />;
  if (status === 'active') return <Loader2 className="h-3.5 w-3.5 text-primary animate-spin shrink-0" />;
  if (status === 'skipped') return <Circle className="h-3.5 w-3.5 text-muted-foreground/30 shrink-0" />;
  return <Circle className="h-3.5 w-3.5 text-muted-foreground/40 shrink-0" />;
}

interface ResearchPanelProps {
  steps: ResearchStep[];
  latencyMs?: number;
  cost?: number;
  estimatedTokens?: number;
  actualTokens?: number;
  model?: string;
  paused?: boolean;
  onPause?: () => void;
  onResume?: () => void;
}

export function ResearchPanel({ steps, latencyMs, cost, estimatedTokens, actualTokens, model, paused, onPause, onResume }: ResearchPanelProps) {
  const [openStep, setOpenStep] = React.useState<string | null>('search');

  return (
    <div className="rounded-lg border border-primary/30 bg-primary/5 p-3 space-y-1 animate-fade-in">
      <div className="flex items-center gap-2 pb-2 mb-1 border-b border-border">
        <Search className="h-3.5 w-3.5 text-primary" />
        <span className="text-xs font-semibold">Deep Research</span><span className="ml-auto" />
        {latencyMs !== undefined && (
          <Badge2 icon={<Clock className="h-2.5 w-2.5" />} text={`${latencyMs}ms`} />
        )}
        {cost !== undefined && cost > 0 && (
          <Badge2 icon={<DollarSign className="h-2.5 w-2.5" />} text={`$${cost.toFixed(4)}`} />
        )}
        {model ? <Badge2 icon={<Cpu className="h-2.5 w-2.5" />} text={model} /> : null}
        {actualTokens ? <Badge2 icon={<Gauge className="h-2.5 w-2.5" />} text={`${actualTokens.toLocaleString()} tokens`} /> : null}
        {estimatedTokens && !actualTokens ? <Badge2 icon={<Gauge className="h-2.5 w-2.5" />} text={`~${estimatedTokens.toLocaleString()} tokens`} /> : null}
        {paused && onResume ? <Button size="sm" className="ml-1 h-7 gap-1.5 text-xs" onClick={onResume}><Play className="h-3.5 w-3.5" />Resume</Button> : onPause ? <Button variant="outline" size="sm" className="ml-1 h-7 gap-1.5 text-xs" onClick={onPause}><Pause className="h-3.5 w-3.5" />Pause</Button> : null}
      </div>

      {steps.map((step) => (
        <div key={step.id}>
          <button
            className="w-full flex items-center gap-2.5 py-1.5 px-2 -mx-2 rounded-md hover:bg-muted/40 transition-colors text-left"
            onClick={() =>
              setOpenStep((prev) => (prev === step.id ? null : step.id))
            }
          >
            <span
              className={cn(
                'flex h-6 w-6 items-center justify-center rounded-md shrink-0 transition-colors',
                step.status === 'active'
                  ? 'bg-primary/15 text-primary'
                  : step.status === 'done'
                  ? 'bg-primary/10 text-primary'
                  : 'bg-muted text-muted-foreground'
              )}
            >
              {STEP_ICONS[step.id]}
            </span>
            <span className="text-xs font-medium flex-1">{step.label}</span>
            {step.detail && (
              <span className="text-[10px] text-muted-foreground truncate max-w-[160px]">
                {step.detail}
              </span>
            )}
            <StatusIcon status={step.status} />
            {step.subSteps && step.subSteps.length > 0 && (
              <span className="shrink-0">
                {openStep === step.id ? (
                  <ChevronDown className="h-3.5 w-3.5 text-muted-foreground" />
                ) : (
                  <ChevronRight className="h-3.5 w-3.5 text-muted-foreground" />
                )}
              </span>
            )}
          </button>

          {step.subSteps && step.subSteps.length > 0 && openStep === step.id && (
            <div className="pl-8 pb-2 space-y-1">
              {step.subSteps.map((sub, i) => (
                <div key={i} className="flex items-center gap-2 py-0.5">
                  <StatusIcon status={sub.status} />
                  <span className="text-[11px] text-muted-foreground flex-1 truncate">
                    {sub.label}
                  </span>
                  {sub.detail && (
                    <span className="text-[10px] text-muted-foreground/70">
                      {sub.detail}
                    </span>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      ))}
    </div>
  );
}

function Badge2({ icon, text }: { icon: React.ReactNode; text: string }) {
  return (
    <span className="flex items-center gap-1 rounded-full bg-muted/60 px-2 py-0.5 text-[10px] text-muted-foreground">
      {icon}
      {text}
    </span>
  );
}

export function ResearchSources({
  sources,
}: {
  sources: { title: string; url: string; snippet: string }[];
}) {
  if (sources.length === 0) return null;
  return (
    <div className="mt-3 space-y-2">
      <div className="text-[10px] font-medium uppercase tracking-wide text-muted-foreground">
        Sources
      </div>
      <div className="grid gap-1.5">
        {sources.map((s, i) => (
          <a
            key={i}
            href={s.url}
            target="_blank"
            rel="noopener noreferrer"
            className="group flex items-start gap-2 rounded-lg border border-border bg-card/50 p-2 hover:border-primary/40 transition-colors"
          >
            <span className="text-[10px] font-mono text-muted-foreground mt-0.5">
              [{i + 1}]
            </span>
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-1">
                <span className="text-xs font-medium truncate group-hover:text-primary transition-colors">
                  {s.title}
                </span>
                <ExternalLink className="h-2.5 w-2.5 text-muted-foreground shrink-0" />
              </div>
              <p className="text-[11px] text-muted-foreground line-clamp-2 mt-0.5">
                {s.snippet}
              </p>
            </div>
          </a>
        ))}
      </div>
    </div>
  );
}
