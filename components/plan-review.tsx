'use client';

import * as React from 'react';
import { Check, X, Pencil, Plus, Trash2, ListChecks } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { cn } from '@/lib/utils';

interface PlanReviewProps {
  plan: string[];
  onApprove: (plan: string[]) => void;
  onCancel: () => void;
}

export function PlanReview({ plan, onApprove, onCancel }: PlanReviewProps) {
  const [editing, setEditing] = React.useState(false);
  const [items, setItems] = React.useState(plan);

  React.useEffect(() => {
    setItems(plan);
  }, [plan]);

  const updateItem = (i: number, val: string) => {
    setItems((prev) => prev.map((item, idx) => (idx === i ? val : item)));
  };

  const deleteItem = (i: number) => {
    setItems((prev) => prev.filter((_, idx) => idx !== i));
  };

  const addItem = () => {
    setItems((prev) => [...prev, 'New sub-question']);
  };

  const handleApprove = () => {
    const cleaned = items.map((s) => s.trim()).filter(Boolean);
    if (cleaned.length === 0) return;
    onApprove(cleaned);
  };

  return (
    <div className="rounded-lg border border-primary/30 bg-primary/5 p-4 space-y-3 animate-fade-in">
      <div className="flex items-center gap-2">
        <ListChecks className="h-4 w-4 text-primary" />
        <span className="text-sm font-semibold">Review Research Plan</span>
        <span className="text-[11px] text-muted-foreground ml-1">
          Reeka decomposed your question into sub-questions. Edit, add, or remove them before continuing.
        </span>
      </div>

      <div className="space-y-2">
        {items.map((item, i) => (
          <div key={i} className="flex items-start gap-2">
            <span className="flex h-6 w-6 items-center justify-center rounded-md bg-primary/10 text-primary text-[11px] font-mono shrink-0 mt-0.5">
              {i + 1}
            </span>
            {editing ? (
              <>
                <Textarea
                  value={item}
                  onChange={(e) => updateItem(i, e.target.value)}
                  rows={1}
                  className="text-xs min-h-[40px] resize-none"
                  autoFocus={i === 0}
                />
                <Tooltip>
                  <TooltipTrigger asChild>
                    <button
                      onClick={() => deleteItem(i)}
                      className="text-muted-foreground hover:text-destructive shrink-0 mt-1.5"
                      aria-label="Delete sub-question"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </TooltipTrigger>
                  <TooltipContent>Delete sub-question</TooltipContent>
                </Tooltip>
              </>
            ) : (
              <p className="text-xs text-muted-foreground pt-1 leading-relaxed">{item}</p>
            )}
          </div>
        ))}
      </div>

      {editing && (
        <Button
          variant="ghost"
          size="sm"
          className="gap-1.5 text-xs text-muted-foreground"
          onClick={addItem}
        >
          <Plus className="h-3 w-3" />
          Add sub-question
        </Button>
      )}

      <div className="flex items-center gap-2 pt-1 border-t border-border">
        {!editing ? (
          <Button
            variant="outline"
            size="sm"
            className="gap-1.5 text-xs"
            onClick={() => setEditing(true)}
          >
            <Pencil className="h-3 w-3" />
            Edit plan
          </Button>
        ) : (
          <Button
            variant="outline"
            size="sm"
            className="gap-1.5 text-xs"
            onClick={() => { setItems(plan); setEditing(false); }}
          >
            Cancel edit
          </Button>
        )}
        <div className="ml-auto flex items-center gap-2">
          <Button
            variant="ghost"
            size="sm"
            className="gap-1.5 text-xs text-muted-foreground"
            onClick={onCancel}
          >
            <X className="h-3.5 w-3.5" />
            Cancel research
          </Button>
          <Button
            size="sm"
            className="gap-1.5 text-xs"
            onClick={handleApprove}
          >
            <Check className="h-3.5 w-3.5" />
            Approve & research
          </Button>
        </div>
      </div>
    </div>
  );
}
