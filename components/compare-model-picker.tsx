'use client';

import * as React from 'react';
import { ArrowLeftRight, Check, GitCompare, Sparkles } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Select, SelectContent, SelectGroup, SelectItem, SelectLabel, SelectTrigger, SelectValue } from '@/components/ui/select';
import { ALL_MODELS, PROVIDERS } from '@/lib/eureka/providers';
import { cn } from '@/lib/utils';

export interface CompareSelection {
  modelAId: string;
  modelBId: string;
}

interface CompareModelPickerProps {
  value?: CompareSelection;
  enabled: boolean;
  disabled?: boolean;
  onChange: (value: CompareSelection) => void;
  onEnabledChange: (enabled: boolean) => void;
}

export function CompareModelPicker({ value, enabled, disabled, onChange, onEnabledChange }: CompareModelPickerProps) {
  const [open, setOpen] = React.useState(false);
  const selection = value ?? { modelAId: 'claude-3-5-sonnet', modelBId: 'gpt-4o' };
  const modelA = ALL_MODELS.find((model) => model.id === selection.modelAId);
  const modelB = ALL_MODELS.find((model) => model.id === selection.modelBId);

  const selectModel = (side: 'A' | 'B', modelId: string) => {
    if (side === 'A') onChange({ modelAId: modelId, modelBId: modelId === selection.modelBId ? selection.modelAId : selection.modelBId });
    else onChange({ modelAId: modelId === selection.modelAId ? selection.modelBId : selection.modelAId, modelBId: modelId });
  };

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button type="button" variant={enabled ? 'secondary' : 'ghost'} size="sm" className="h-8 gap-1.5 text-xs" disabled={disabled} aria-pressed={enabled}>
          <GitCompare className={cn('h-3.5 w-3.5', enabled && 'text-primary')} />
          <span className="hidden sm:inline">{enabled && modelA && modelB ? `${shortName(modelA.label)} vs ${shortName(modelB.label)}` : 'Compare'}</span>
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" side="top" className="w-[340px] p-0">
        <div className="border-b border-border px-4 py-3">
          <div className="flex items-center gap-2"><GitCompare className="h-4 w-4 text-primary" /><h3 className="text-sm font-semibold">Compare models</h3></div>
          <p className="mt-1 text-xs text-muted-foreground">Send the same prompt to two models simultaneously.</p>
        </div>
        <div className="space-y-3 p-4">
          <ModelSelect label="Model A" value={selection.modelAId} disabledId={selection.modelBId} onChange={(id) => selectModel('A', id)} />
          <div className="flex items-center gap-2 text-[11px] text-muted-foreground"><span className="h-px flex-1 bg-border" /><ArrowLeftRight className="h-3.5 w-3.5" /><span className="h-px flex-1 bg-border" /></div>
          <ModelSelect label="Model B" value={selection.modelBId} disabledId={selection.modelAId} onChange={(id) => selectModel('B', id)} />
          <Button type="button" className="w-full gap-2" variant={enabled ? 'outline' : 'default'} onClick={() => { onEnabledChange(!enabled); setOpen(false); }}>
            {enabled ? 'Turn off comparison' : <><Check className="h-4 w-4" />Compare with these models</>}
          </Button>
        </div>
      </PopoverContent>
    </Popover>
  );
}

function ModelSelect({ label, value, disabledId, onChange }: { label: string; value: string; disabledId: string; onChange: (id: string) => void }) {
  const selected = ALL_MODELS.find((model) => model.id === value);
  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between"><label className="text-xs font-medium">{label}</label>{selected && <span className="text-[10px] capitalize text-muted-foreground">{selected.speed} · {selected.reasoning} reasoning</span>}</div>
      <Select value={value} onValueChange={onChange}>
        <SelectTrigger className="h-10"><SelectValue /></SelectTrigger>
        <SelectContent>
          {Object.values(PROVIDERS).map((provider) => (
            <SelectGroup key={provider.id}>
              <SelectLabel className="flex items-center gap-2 pl-2 text-xs"><span className="h-2 w-2 rounded-full" style={{ backgroundColor: provider.color }} />{provider.label}</SelectLabel>
              {provider.models.map((model) => <SelectItem key={model.id} value={model.id} disabled={model.id === disabledId}><span className="flex items-center gap-2"><Sparkles className="h-3.5 w-3.5" style={{ color: provider.color }} />{model.label}</span></SelectItem>)}
            </SelectGroup>
          ))}
        </SelectContent>
      </Select>
      {selected && <p className="line-clamp-1 text-[10px] capitalize text-muted-foreground">Best for {selected.strengths.slice(0, 3).join(', ')}</p>}
    </div>
  );
}

function shortName(label: string) {
  return label.replace('Claude ', '').replace('Gemini ', '').replace('DeepSeek ', '').replace('GPT-', 'GPT ');
}
