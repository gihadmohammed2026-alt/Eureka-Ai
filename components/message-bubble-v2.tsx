'use client';

import * as React from 'react';
import { Blocks, Check, Clock3, Copy, Database, FileDown, FileText, Route, Sparkles, ThumbsDown, ThumbsUp, Wrench } from 'lucide-react';
import type { ChatMessage } from '@/lib/eureka/types';
import { PROVIDERS } from '@/lib/eureka/providers';
import { Markdown } from '@/components/markdown';
import { TracePanel } from '@/components/trace-panel';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { cn } from '@/lib/utils';
import { downloadPdf, downloadWord } from '@/lib/client-document-export';
import { toast } from 'sonner';
import { isRtlText } from '@/lib/eureka/text-direction';

export function MessageBubble({ message, canViewOperationalDetails = false }: { message: ChatMessage; canViewOperationalDetails?: boolean }) {
  const isUser = message.role === 'user';
  const [showTrace, setShowTrace] = React.useState(false);
  const [copied, setCopied] = React.useState(false);
  const provider = message.provider ? PROVIDERS[message.provider] : null;
  const rtl = isRtlText(message.content);

  const copyMessage = async () => {
    await navigator.clipboard.writeText(message.content);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1200);
  };

  return (
    <article className={cn('flex w-full gap-3 animate-fade-in', isUser ? 'justify-end' : 'justify-start')}>
      {!isUser && (
        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-sm">
          <Sparkles className="h-4 w-4" />
        </div>
      )}
      <div className={cn('min-w-0 max-w-[88%]', isUser && 'flex flex-col items-end')}>
        <div className="mb-1.5 flex items-center gap-2 text-xs">
          <span className="font-semibold">{isUser ? 'You' : 'Reeka AI'}</span>
          <span className="text-muted-foreground">{new Date(message.createdAt).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}</span>
        </div>
        {isUser ? (
          <div dir={rtl ? 'rtl' : 'ltr'} className={cn('rounded-lg bg-secondary px-4 py-3 text-sm leading-relaxed text-secondary-foreground', rtl ? 'text-right' : 'text-left')}>
            <p className="whitespace-pre-wrap">{message.content}</p>
          </div>
        ) : (
          <div className="w-full">
            <div dir={rtl ? 'rtl' : 'ltr'} className={cn('prose-eureka text-sm leading-relaxed', rtl ? 'text-right' : 'text-left')}><Markdown content={message.content} /></div>
            {canViewOperationalDetails && (message.viaSkill || message.viaCache || provider) && (
              <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-border pt-3 text-[11px] text-muted-foreground">
                {message.viaSkill ? <Wrench className="h-3 w-3 text-success" /> : message.viaCache ? <Database className="h-3 w-3 text-info" /> : <Sparkles className="h-3 w-3" style={{ color: provider?.color }} />}
                <span>{message.viaSkill ? message.model?.replace('skill:', '') : message.viaCache ? 'Semantic cache' : provider?.label}</span>
                {message.trace && <><span>|</span><Clock3 className="h-3 w-3" /><span>{(message.trace.latencyMs / 1000).toFixed(1)}s</span></>}
                {message.trace?.guidedSkillUsed && <><span>|</span><Blocks className="h-3 w-3 text-primary" /><span>{message.trace.guidedSkillUsed}</span></>}
                {(message.saved ?? 0) > 0 && <><span>|</span><span className="text-success">saved ${(message.saved ?? 0).toFixed(4)}</span></>}
              </div>
            )}
            <div className="mt-2 flex items-center gap-1 text-muted-foreground">
              <Tooltip><TooltipTrigger asChild><button type="button" onClick={copyMessage} className="rounded p-1.5 transition-colors hover:bg-muted hover:text-foreground" aria-label="Copy response">{copied ? <Check className="h-3.5 w-3.5 text-success" /> : <Copy className="h-3.5 w-3.5" />}</button></TooltipTrigger><TooltipContent>Copy response</TooltipContent></Tooltip>
              <Tooltip><TooltipTrigger asChild><button type="button" onClick={() => { void downloadWord(message.content).then(() => toast.success('Word document downloaded')).catch((error) => toast.error(error instanceof Error ? error.message : 'Could not create Word document.')); }} className="rounded p-1.5 transition-colors hover:bg-muted hover:text-foreground" aria-label="Download Word"><FileText className="h-3.5 w-3.5" /></button></TooltipTrigger><TooltipContent>Download Word</TooltipContent></Tooltip>
              <Tooltip><TooltipTrigger asChild><button type="button" onClick={() => { void downloadPdf(message.content).then(() => toast.success('PDF downloaded')).catch((error) => toast.error(error instanceof Error ? error.message : 'Could not create PDF.')); }} className="rounded p-1.5 transition-colors hover:bg-muted hover:text-foreground" aria-label="Download PDF"><FileDown className="h-3.5 w-3.5" /></button></TooltipTrigger><TooltipContent>Download PDF</TooltipContent></Tooltip>
              <Tooltip><TooltipTrigger asChild><button type="button" className="rounded p-1.5 transition-colors hover:bg-muted hover:text-foreground" aria-label="Helpful"><ThumbsUp className="h-3.5 w-3.5" /></button></TooltipTrigger><TooltipContent>Helpful</TooltipContent></Tooltip>
              <Tooltip><TooltipTrigger asChild><button type="button" className="rounded p-1.5 transition-colors hover:bg-muted hover:text-foreground" aria-label="Not helpful"><ThumbsDown className="h-3.5 w-3.5" /></button></TooltipTrigger><TooltipContent>Not helpful</TooltipContent></Tooltip>
              {canViewOperationalDetails && message.trace && <button type="button" onClick={() => setShowTrace((value) => !value)} className="ml-1 flex items-center gap-1 rounded px-2 py-1 text-[11px] transition-colors hover:bg-muted hover:text-foreground"><Route className="h-3 w-3" />{showTrace ? 'Hide route' : 'View route'}</button>}
            </div>
            {canViewOperationalDetails && showTrace && message.trace && <div className="mt-3"><TracePanel trace={message.trace} /></div>}
          </div>
        )}
      </div>
      {isUser && <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-info/10 text-xs font-semibold text-info">You</div>}
    </article>
  );
}
