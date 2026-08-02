'use client';

import * as React from 'react';
import { Zap, Clock, Coins, Check, Copy } from 'lucide-react';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Markdown } from '@/components/markdown';
import { cn } from '@/lib/utils';
import type { ComparisonResult } from '@/lib/eureka/types';
import { toast } from 'sonner';

interface ComparisonViewProps {
  result: ComparisonResult;
  streamingA?: boolean;
  streamingB?: boolean;
}

export function ComparisonView({
  result,
  streamingA,
  streamingB,
}: ComparisonViewProps) {
  const cheaper = result.costA <= result.costB ? 'A' : 'B';
  const faster = result.latencyMsA <= result.latencyMsB ? 'A' : 'B';

  return (
    <div className="space-y-3 animate-fade-in">
      <div className="flex items-center gap-2 text-xs text-muted-foreground px-1">
        <Zap className="h-3.5 w-3.5 text-primary" />
        <span className="font-medium text-foreground">A/B Comparison</span>
        <span>— same prompt sent to two models simultaneously</span>
      </div>

      <div className="grid gap-3 md:grid-cols-2">
        <ComparisonColumn
          label="A"
          modelId={result.modelA.id}
          modelLabel={result.modelA.label}
          providerLabel={result.providerA.label}
          color={result.providerA.color}
          content={result.contentA}
          cost={result.costA}
          latency={result.latencyMsA}
          tokens={result.tokensA}
          isCheaper={cheaper === 'A'}
          isFaster={faster === 'A'}
          streaming={streamingA}
        />
        <ComparisonColumn
          label="B"
          modelId={result.modelB.id}
          modelLabel={result.modelB.label}
          providerLabel={result.providerB.label}
          color={result.providerB.color}
          content={result.contentB}
          cost={result.costB}
          latency={result.latencyMsB}
          tokens={result.tokensB}
          isCheaper={cheaper === 'B'}
          isFaster={faster === 'B'}
          streaming={streamingB}
        />
      </div>
    </div>
  );
}

function ComparisonColumn({
  label,
  modelId,
  modelLabel,
  providerLabel,
  color,
  content,
  cost,
  latency,
  tokens,
  isCheaper,
  isFaster,
  streaming,
}: {
  label: string;
  modelId: string;
  modelLabel: string;
  providerLabel: string;
  color: string;
  content: string;
  cost: number;
  latency: number;
  tokens: number;
  isCheaper: boolean;
  isFaster: boolean;
  streaming?: boolean;
}) {
  const copy = () => {
    navigator.clipboard.writeText(content);
    toast.success(`Copied answer ${label}`);
  };

  return (
    <Card className="flex flex-col overflow-hidden">
      <CardHeader className="pb-2 pt-3 px-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <span
              className="flex h-6 w-6 items-center justify-center rounded-md text-[11px] font-bold shrink-0"
              style={{ background: color + '22', color }}
            >
              {label}
            </span>
            <div className="min-w-0">
              <div className="text-sm font-medium truncate">{modelLabel}</div>
              <div className="text-[11px] text-muted-foreground truncate">
                {providerLabel}
              </div>
            </div>
          </div>
          <div className="flex items-center gap-1 shrink-0">
            {isCheaper && (
              <Badge variant="secondary" className="text-[10px] gap-1 text-success">
                <Coins className="h-2.5 w-2.5" />
                Cheaper
              </Badge>
            )}
            {isFaster && (
              <Badge variant="secondary" className="text-[10px] gap-1 text-info">
                <Clock className="h-2.5 w-2.5" />
                Faster
              </Badge>
            )}
          </div>
        </div>
      </CardHeader>
      <CardContent className="flex-1 px-3 pb-3 flex flex-col">
        <div className="flex-1 text-sm leading-relaxed">
          {content ? (
            <Markdown content={content} />
          ) : streaming ? (
            <div className="flex items-center gap-1.5 text-xs text-muted-foreground py-2">
              <span className="flex h-1.5 w-1.5 rounded-full bg-primary animate-pulse-glow" />
              Generating…
            </div>
          ) : (
            <div className="text-xs text-muted-foreground py-2">Waiting…</div>
          )}
        </div>
        <div className="flex items-center justify-between mt-3 pt-2 border-t border-border">
          <div className="flex items-center gap-3 text-[11px] text-muted-foreground font-mono">
            <span>${cost.toFixed(4)}</span>
            <span>{latency}ms</span>
            <span>{tokens} tok</span>
          </div>
          <Button
            variant="ghost"
            size="sm"
            className="h-7 px-2 text-[11px] gap-1"
            onClick={copy}
            disabled={!content}
          >
            <Copy className="h-3 w-3" />
            Copy
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
