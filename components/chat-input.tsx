'use client';

import * as React from 'react';
import {
  Send,
  Sparkles,
  Loader2,
  Wrench,
  Database,
  Cpu,
  GitCompare,
  Microscope,
} from 'lucide-react';
import { Textarea } from '@/components/ui/textarea';
import { Button } from '@/components/ui/button';
import { Switch } from '@/components/ui/switch';
import { Label } from '@/components/ui/label';
import { cn } from '@/lib/utils';
import { PromptTemplatePicker } from '@/components/prompt-template-picker';

interface ChatInputProps {
  onSend: (text: string) => void;
  disabled?: boolean;
  streaming?: boolean;
  compareMode?: boolean;
  onToggleCompare?: (v: boolean) => void;
  researchMode?: boolean;
  onToggleResearch?: (v: boolean) => void;
}

const EXAMPLES = [
  { label: 'Calculate', text: 'What is 1245 * 87 + 33?', icon: Cpu },
  { label: 'Code', text: 'Write a TypeScript function to debounce a callback', icon: Sparkles },
  { label: 'Base64', text: 'base64 encode Hello World', icon: Database },
  { label: 'Reasoning', text: 'Why does increasing context window reduce hallucinations?', icon: Sparkles },
];

export function ChatInput({ onSend, disabled, streaming, compareMode, onToggleCompare, researchMode, onToggleResearch }: ChatInputProps) {
  const [value, setValue] = React.useState('');
  const textareaRef = React.useRef<HTMLTextAreaElement>(null);

  const handleSend = () => {
    const text = value.trim();
    if (!text || disabled) return;
    onSend(text);
    setValue('');
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  React.useEffect(() => {
    const ta = textareaRef.current;
    if (!ta) return;
    ta.style.height = 'auto';
    ta.style.height = Math.min(ta.scrollHeight, 200) + 'px';
  }, [value]);

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <PromptTemplatePicker
          onPick={(body) => setValue(body)}
          disabled={disabled}
        />
        {EXAMPLES.map((ex) => {
          const Icon = ex.icon;
          return (
            <button
              key={ex.label}
              onClick={() => !disabled && setValue(ex.text)}
              disabled={disabled}
              className="flex items-center gap-1.5 rounded-full border border-border bg-card/50 px-3 py-1.5 text-xs text-muted-foreground hover:text-foreground hover:border-primary/40 transition-colors disabled:opacity-50"
            >
              <Icon className="h-3 w-3" />
              {ex.label}
            </button>
          );
        })}
        <div className="ml-auto flex items-center gap-2">
          <div className="flex items-center gap-2 rounded-full border border-border bg-card/50 px-3 py-1.5">
            <Microscope className={cn('h-3.5 w-3.5', researchMode ? 'text-primary' : 'text-muted-foreground')} />
            <Label htmlFor="research-toggle" className="text-xs cursor-pointer text-muted-foreground">
              Deep Research
            </Label>
            <Switch
              id="research-toggle"
              checked={!!researchMode}
              onCheckedChange={(v) => onToggleResearch?.(v)}
              disabled={disabled}
            />
          </div>
          <div className="flex items-center gap-2 rounded-full border border-border bg-card/50 px-3 py-1.5">
            <GitCompare className={cn('h-3.5 w-3.5', compareMode ? 'text-primary' : 'text-muted-foreground')} />
            <Label htmlFor="compare-toggle" className="text-xs cursor-pointer text-muted-foreground">
              A/B Compare
            </Label>
            <Switch
              id="compare-toggle"
              checked={!!compareMode}
              onCheckedChange={(v) => onToggleCompare?.(v)}
              disabled={disabled}
            />
          </div>
        </div>
      </div>
      <div
        className={cn(
          'relative flex items-end gap-2 rounded-xl border border-border bg-card p-2 shadow-sm transition-colors focus-within:border-primary/50',
          disabled && 'opacity-60'
        )}
      >
        <Textarea
          ref={textareaRef}
          value={value}
          onChange={(e) => setValue(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder={
            researchMode
              ? 'Ask a research question â€” Reeka will plan, search, analyze, and synthesize a full report'
              : compareMode
              ? 'Ask anything â€” Reeka sends to two models side-by-side'
              : 'Ask anything â€” Reeka picks the best model automatically'
          }
          disabled={disabled}
          className="min-h-[44px] resize-none border-0 bg-transparent p-2 focus-visible:ring-0 focus-visible:ring-offset-0"
          rows={1}
        />
        <Button
          onClick={handleSend}
          disabled={disabled || !value.trim()}
          size="icon"
          className="h-9 w-9 shrink-0 rounded-lg"
        >
          {streaming ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <Send className="h-4 w-4" />
          )}
        </Button>
      </div>
      <p className="text-center text-[11px] text-muted-foreground">
        {researchMode
          ? 'Deep Research decomposes your question into sub-questions, searches for sources, and synthesizes a structured report with citations.'
          : compareMode
          ? 'A/B mode sends your prompt to two different models at once so you can compare quality, cost, and speed.'
          : 'Reeka may use skills, cache, or smart routing to answer faster and cheaper.'}
      </p>
    </div>
  );
}
