'use client';

import { Bot, CheckCircle2, Circle, ExternalLink, Loader2, TriangleAlert } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import type { AgentRunEvent } from '@/lib/deerflow';

interface AgentRunPanelProps {
  enabled: boolean;
  running: boolean;
  connected: boolean | null;
  threadId: string | null;
  events: AgentRunEvent[];
}

export function AgentRunPanel({ enabled, running, connected, threadId, events }: AgentRunPanelProps) {
  if (!enabled && events.length === 0) return null;
  return (
    <section className="mx-auto mb-4 w-full max-w-3xl border border-border bg-card">
      <header className="flex items-center justify-between border-b border-border px-4 py-3">
        <div className="flex items-center gap-2">
          <Bot className="h-4 w-4 text-primary" />
          <h2 className="text-sm font-semibold">DeerFlow Agent Task</h2>
          {running && <Loader2 className="h-3.5 w-3.5 animate-spin text-primary" />}
        </div>
        <Badge variant={connected === false ? 'destructive' : 'secondary'}>
          {connected === null ? 'Checking' : connected ? 'Connected' : 'Offline'}
        </Badge>
      </header>
      <div className="space-y-3 p-4">
        {events.length === 0 ? (
          <p className="text-xs text-muted-foreground">Agent mode delegates long-running work to DeerFlow with planning, tools, and artifacts.</p>
        ) : events.slice(-8).map((event) => (
          <div key={event.id} className="flex gap-3 text-xs">
            {event.status === 'error' ? <TriangleAlert className="mt-0.5 h-4 w-4 shrink-0 text-destructive" /> : event.status === 'active' ? <Circle className="mt-0.5 h-4 w-4 shrink-0 fill-primary/20 text-primary" /> : <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-success" />}
            <div className="min-w-0"><p className="font-medium">{event.label}</p>{event.detail && <p className="mt-0.5 truncate text-muted-foreground">{event.detail}</p>}</div>
          </div>
        ))}
        {threadId && <div className="flex items-center gap-1.5 border-t border-border pt-3 text-[11px] text-muted-foreground"><ExternalLink className="h-3 w-3" />Thread {threadId}</div>}
      </div>
    </section>
  );
}
