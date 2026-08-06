'use client';

import * as React from 'react';
import {
  Blocks,
  Brain,
  Zap,
  Database,
  Wrench,
  Route,
  Sparkles,
  TrendingDown,
  ChevronDown,
  ChevronRight,
  CheckCircle2,
  XCircle,
  Layers,
} from 'lucide-react';
import type { OrchestratorTrace } from '@/lib/eureka/types';
import { PROVIDERS } from '@/lib/eureka/providers';
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from '@/components/ui/collapsible';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';

interface TracePanelProps {
  trace: OrchestratorTrace;
}

function StepRow({
  icon,
  label,
  active,
  detail,
  children,
}: {
  icon: React.ReactNode;
  label: string;
  active: boolean;
  detail?: string;
  children?: React.ReactNode;
}) {
  const [open, setOpen] = React.useState(false);
  return (
    <Collapsible open={open} onOpenChange={setOpen}>
      <CollapsibleTrigger className="w-full">
        <div className="flex items-center gap-2.5 py-1.5 group hover:bg-muted/40 rounded-md px-2 -mx-2 transition-colors">
          <span
            className={cn(
              'flex h-6 w-6 items-center justify-center rounded-md shrink-0 transition-colors',
              active
                ? 'bg-primary/15 text-primary'
                : 'bg-muted text-muted-foreground'
            )}
          >
            {icon}
          </span>
          <span className="text-xs font-medium flex-1 text-left">{label}</span>
          {detail && (
            <span className="text-[10px] text-muted-foreground truncate max-w-[140px]">
              {detail}
            </span>
          )}
          {active ? (
            <CheckCircle2 className="h-3.5 w-3.5 text-primary shrink-0" />
          ) : (
            <XCircle className="h-3.5 w-3.5 text-muted-foreground/40 shrink-0" />
          )}
          {children && (
            <span className="shrink-0">
              {open ? (
                <ChevronDown className="h-3.5 w-3.5 text-muted-foreground" />
              ) : (
                <ChevronRight className="h-3.5 w-3.5 text-muted-foreground" />
              )}
            </span>
          )}
        </div>
      </CollapsibleTrigger>
      {children && <CollapsibleContent className="pl-8 pb-2">{children}</CollapsibleContent>}
    </Collapsible>
  );
}

export function TracePanel({ trace }: TracePanelProps) {
  const providerColor = PROVIDERS[trace.providerUsed]?.color || '#888';

  return (
    <div className="rounded-lg border border-border bg-card/50 p-3 space-y-0.5 animate-fade-in">
      <div className="flex items-center gap-2 pb-2 mb-1 border-b border-border">
        <Sparkles className="h-3.5 w-3.5 text-primary" />
        <span className="text-xs font-semibold">Reeka orchestration</span>
        <Badge variant="secondary" className="ml-auto text-[10px] h-5">
          {trace.latencyMs}ms
        </Badge>
      </div>

      {/* Classification */}
      <StepRow
        icon={<Brain className="h-3.5 w-3.5" />}
        label="Request classified"
        active
        detail={`${trace.classification.category} Â· ${trace.classification.complexity}`}
      >
        <div className="space-y-1 text-[11px] text-muted-foreground">
          <div className="flex justify-between">
            <span>Language</span>
            <span className="font-mono">{trace.classification.language}</span>
          </div>
          <div className="flex justify-between">
            <span>Required reasoning</span>
            <span className="font-mono">{trace.classification.requiredReasoning}</span>
          </div>
          <div className="flex justify-between">
            <span>Est. input tokens</span>
            <span className="font-mono">{trace.classification.estimatedInputTokens}</span>
          </div>
          <div className="flex justify-between">
            <span>Est. output tokens</span>
            <span className="font-mono">{trace.classification.estimatedOutputTokens}</span>
          </div>
          <div className="flex justify-between">
            <span>Confidence</span>
            <span className="font-mono">{Math.round(trace.classification.confidence * 100)}%</span>
          </div>
        </div>
      </StepRow>

      {/* Prompt optimization */}
      <StepRow
        icon={<Sparkles className="h-3.5 w-3.5" />}
        label="Prompt optimized"
        active
        detail={
          trace.optimizedPrompt.tokenDelta <= 0
            ? `${Math.abs(trace.optimizedPrompt.tokenDelta)} tok saved`
            : `+${trace.optimizedPrompt.tokenDelta} tok`
        }
      >
        <div className="space-y-1.5 text-[11px]">
          {trace.optimizedPrompt.changes.map((c, i) => (
            <div key={i} className="flex items-start gap-1.5 text-muted-foreground">
              <span className="text-primary mt-0.5">â€¢</span>
              <span>{c}</span>
            </div>
          ))}
        </div>
      </StepRow>

      {/* Skills check */}
      <StepRow
        icon={<Wrench className="h-3.5 w-3.5" />}
        label="Skills engine"
        active={trace.usedSkill}
        detail={
          trace.skillCheck.matched
            ? trace.skillCheck.skillName
            : 'No skill matched'
        }
      >
        {trace.skillCheck.matched && (
          <div className="text-[11px] text-muted-foreground">
            Answered by <span className="font-medium text-foreground">{trace.skillCheck.skillName}</span> â€”
            saved ~{trace.skillCheck.tokensSaved} tokens by skipping the LLM.
          </div>
        )}
      </StepRow>

      {/* Custom skill */}
      <StepRow
        icon={<Blocks className="h-3.5 w-3.5" />}
        label="Custom skill"
        active={Boolean(trace.guidedSkillUsed)}
        detail={trace.guidedSkillUsed ?? 'None applied'}
      >
        {trace.guidedSkillUsed && (
          <div className="text-[11px] text-muted-foreground">
            Added extra instructions from your custom skill <span className="font-medium text-foreground">{trace.guidedSkillUsed}</span> to the system prompt before routing to the model.
          </div>
        )}
      </StepRow>

      {/* Cache check */}
      <StepRow
        icon={<Database className="h-3.5 w-3.5" />}
        label="Semantic cache"
        active={trace.usedCache}
        detail={
          trace.usedCache
            ? 'Cache hit'
            : 'Miss'
        }
      >
        {trace.usedCache && (
          <div className="text-[11px] text-muted-foreground">
            Returned a cached answer instantly â€” no model call needed.
          </div>
        )}
      </StepRow>

      {/* Routing */}
      <StepRow
        icon={<Route className="h-3.5 w-3.5" />}
        label="Smart router"
        active={!trace.usedSkill && !trace.usedCache}
        detail={
          trace.usedSkill || trace.usedCache
            ? 'Skipped'
            : trace.route.model.label
        }
      >
        <div className="space-y-1.5 text-[11px]">
          <div className="flex items-center gap-1.5">
            <span
              className="h-2 w-2 rounded-full"
              style={{ background: providerColor }}
            />
            <span className="font-medium">{trace.route.provider.label}</span>
            <span className="text-muted-foreground">Â· {trace.route.model.label}</span>
          </div>
          <p className="text-muted-foreground leading-relaxed">{trace.route.reasoning}</p>
          {trace.route.fallbackModel && (
            <div className="flex items-center gap-1.5 text-muted-foreground">
              <Layers className="h-3 w-3" />
              <span>Fallback: {trace.route.fallbackModel.label}</span>
            </div>
          )}
          {trace.historyCompressed && (
            <div className="flex items-center gap-1.5 text-muted-foreground">
              <Zap className="h-3 w-3" />
              <span>
                History compressed ({trace.messagesBeforeCompression} msgs â†’ summary)
              </span>
            </div>
          )}
        </div>
      </StepRow>

      {/* Savings summary */}
      <div className="mt-2 pt-2 border-t border-border grid grid-cols-3 gap-2 text-center">
        <div>
          <div className="text-[10px] text-muted-foreground uppercase tracking-wide">Tokens</div>
          <div className="text-xs font-semibold font-mono">
            {trace.actualInputTokens + trace.actualOutputTokens}
          </div>
        </div>
        <div>
          <div className="text-[10px] text-muted-foreground uppercase tracking-wide">Cost</div>
          <div className="text-xs font-semibold font-mono">
            ${trace.actualCost.toFixed(4)}
          </div>
        </div>
        <div>
          <div className="text-[10px] text-muted-foreground uppercase tracking-wide">Saved</div>
          <div className="text-xs font-semibold font-mono text-success flex items-center justify-center gap-0.5">
            <TrendingDown className="h-3 w-3" />
            ${trace.savings.toFixed(4)}
          </div>
        </div>
      </div>
    </div>
  );
}
