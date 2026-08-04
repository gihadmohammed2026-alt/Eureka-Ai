'use client';

import * as React from 'react';
import {
  Sparkles,
  Wrench,
  Database,
  Route as RouteIcon,
  Clock,
} from 'lucide-react';
import type { ChatMessage } from '@/lib/eureka/types';
import { PROVIDERS } from '@/lib/eureka/providers';
import { Markdown } from '@/components/markdown';
import { TracePanel } from '@/components/trace-panel';
import { cn } from '@/lib/utils';

interface MessageBubbleProps {
  message: ChatMessage;
}

function ViaBadge({ message }: { message: ChatMessage }) {
  if (!message.viaSkill && !message.viaCache && !message.provider) return null;
  const provider = message.provider ? PROVIDERS[message.provider] : null;
  let icon = <Sparkles className="h-3 w-3" />;
  let label = provider?.label || message.model || 'AI';
  let color = provider?.color || '#888';
  if (message.viaSkill) {
    icon = <Wrench className="h-3 w-3" />;
    label = message.model?.replace('skill:', '') || 'Skill';
    color = '#16a34a';
  } else if (message.viaCache) {
    icon = <Database className="h-3 w-3" />;
    label = 'Cache';
    color = '#0ea5e9';
  }
  return (
    <div className="flex items-center gap-1.5 mb-1">
      <span
        className="flex h-4 w-4 items-center justify-center rounded"
        style={{ background: color + '22', color }}
      >
        {icon}
      </span>
      <span className="text-[11px] font-medium" style={{ color }}>
        {label}
      </span>
      {message.trace && (
        <>
          <span className="text-muted-foreground/40">Â·</span>
          <span className="text-[11px] text-muted-foreground flex items-center gap-0.5">
            <Clock className="h-2.5 w-2.5" />
            {message.trace.latencyMs}ms
          </span>
          {(message.saved ?? 0) > 0 && (
            <>
              <span className="text-muted-foreground/40">Â·</span>
              <span className="text-[11px] text-success">
                saved ${(message.saved ?? 0).toFixed(4)}
              </span>
            </>
          )}
        </>
      )}
    </div>
  );
}

export function MessageBubble({ message }: MessageBubbleProps) {
  const isUser = message.role === 'user';
  const [showTrace, setShowTrace] = React.useState(false);

  return (
    <div
      className={cn(
        'flex w-full gap-3 animate-fade-in',
        isUser ? 'justify-end' : 'justify-start'
      )}
    >
      {!isUser && (
        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
          <Sparkles className="h-4 w-4" />
        </div>
      )}
      <div className={cn('max-w-[85%] space-y-2', isUser && 'flex flex-col items-end')}>
        <div
          className={cn(
            'rounded-2xl px-4 py-3',
            isUser
              ? 'bg-primary text-primary-foreground rounded-tr-sm'
              : 'bg-card border border-border rounded-tl-sm'
          )}
        >
          {!isUser && <ViaBadge message={message} />}
          {isUser ? (
            <p className="text-sm leading-relaxed whitespace-pre-wrap">{message.content}</p>
          ) : (
            <Markdown content={message.content} />
          )}
        </div>
        {!isUser && message.trace && (
          <div className="px-1">
            <button
              onClick={() => setShowTrace((s) => !s)}
              className="flex items-center gap-1.5 text-[11px] text-muted-foreground hover:text-foreground transition-colors"
            >
              <RouteIcon className="h-3 w-3" />
              {showTrace ? 'Hide' : 'Show'} how Reeka decided
            </button>
            {showTrace && (
              <div className="mt-2">
                <TracePanel trace={message.trace} />
              </div>
            )}
          </div>
        )}
      </div>
      {isUser && (
        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-secondary text-secondary-foreground text-xs font-medium">
          You
        </div>
      )}
    </div>
  );
}
