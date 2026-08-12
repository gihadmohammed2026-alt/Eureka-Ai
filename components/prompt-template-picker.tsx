'use client';

import * as React from 'react';
import { FileText, Plus, Trash2, X, Search } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@/components/ui/dialog';
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/components/ui/popover';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Badge } from '@/components/ui/badge';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { toast } from 'sonner';
import type { DbPromptTemplate } from '@/lib/db-safe';
import { hasPermission } from '@/lib/auth/permissions';
import type { UserRole } from '@/lib/auth/roles';

interface PromptTemplatePickerProps {
  onPick: (body: string) => void;
  disabled?: boolean;
  userRole?: UserRole;
}

export function PromptTemplatePicker({ onPick, disabled, userRole }: PromptTemplatePickerProps) {
  const canManage = hasPermission(userRole ?? 'member', 'templates.manage');
  const [open, setOpen] = React.useState(false);
  const [templates, setTemplates] = React.useState<DbPromptTemplate[]>([]);
  const [loading, setLoading] = React.useState(false);
  const [search, setSearch] = React.useState('');
  const [showCreate, setShowCreate] = React.useState(false);
  const [newTitle, setNewTitle] = React.useState('');
  const [newBody, setNewBody] = React.useState('');
  const [newCategory, setNewCategory] = React.useState('general');
  const [saving, setSaving] = React.useState(false);

  const load = React.useCallback(async () => {
    setLoading(true);
    try {
      const response = await fetch('/api/templates', { cache: 'no-store' });
      const data = await response.json() as { templates?: DbPromptTemplate[]; error?: string };
      if (!response.ok) throw new Error(data.error);
      setTemplates(data.templates ?? []);
    } catch {
      // ignore
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    if (open) load();
  }, [open, load]);

  const filtered = React.useMemo(() => {
    const q = search.toLowerCase();
    if (!q) return templates;
    return templates.filter(
      (t) =>
        t.title.toLowerCase().includes(q) ||
        t.body.toLowerCase().includes(q) ||
        t.category.toLowerCase().includes(q)
    );
  }, [templates, search]);

  const grouped = React.useMemo(() => {
    const map: Record<string, DbPromptTemplate[]> = {};
    for (const t of filtered) {
      if (!map[t.category]) map[t.category] = [];
      map[t.category].push(t);
    }
    return map;
  }, [filtered]);

  const handleCreate = async () => {
    if (!newTitle.trim() || !newBody.trim()) {
      toast.error('Title and body are required');
      return;
    }
    setSaving(true);
    try {
      const response = await fetch('/api/templates', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ title: newTitle.trim(), body: newBody.trim(), category: newCategory.trim() || 'general' }) });
      const result = await response.json() as { error?: string };
      if (!response.ok) throw new Error(result.error);
      setNewTitle('');
      setNewBody('');
      setNewCategory('general');
      setShowCreate(false);
      toast.success('Template saved');
      await load();
    } catch {
      toast.error('Could not save template');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    try {
      const response = await fetch(`/api/templates?id=${encodeURIComponent(id)}`, { method: 'DELETE' });
      const result = await response.json() as { error?: string };
      if (!response.ok) throw new Error(result.error);
      setTemplates((prev) => prev.filter((t) => t.id !== id));
      toast.success('Template deleted');
    } catch {
      toast.error('Could not delete template');
    }
  };

  return (
    <>
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <Button
            variant="ghost"
            size="sm"
            disabled={disabled}
            className="h-8 gap-1.5 text-xs text-muted-foreground shrink-0"
          >
            <FileText className="h-3.5 w-3.5" />
            Templates
          </Button>
        </PopoverTrigger>
        <PopoverContent className="w-80 p-0" align="start">
          <div className="p-3 border-b border-border">
            <div className="flex items-center gap-2 mb-2">
              <FileText className="h-4 w-4 text-primary" />
              <span className="text-sm font-medium">Prompt Templates</span>
            </div>
            <div className="relative">
              <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search templates"
                className="h-8 pl-8 text-xs"
              />
            </div>
          </div>
          <ScrollArea className="h-64">
            <div className="p-2 space-y-3">
              {loading && (
                <div className="text-center text-xs text-muted-foreground py-4">Loading…</div>
              )}
              {!loading && filtered.length === 0 && (
                <div className="text-center text-xs text-muted-foreground py-4">
                  No templates yet. Create one!
                </div>
              )}
              {Object.entries(grouped).map(([cat, items]) => (
                <div key={cat}>
                  <div className="px-1 pb-1 text-[10px] font-medium uppercase tracking-wide text-muted-foreground">
                    {cat}
                  </div>
                  {items.map((t) => (
                    <div
                      key={t.id}
                      className="group flex items-start gap-2 rounded-lg p-2 hover:bg-muted/60 cursor-pointer transition-colors"
                      onClick={() => {
                        onPick(t.body);
                        setOpen(false);
                      }}
                    >
                      <div className="flex-1 min-w-0">
                        <div className="text-xs font-medium truncate">{t.title}</div>
                        <div className="text-[11px] text-muted-foreground line-clamp-2">
                          {t.body}
                        </div>
                      </div>
                      <Tooltip>
                        <TooltipTrigger asChild>
                          <button
                            disabled={!canManage}
                            onClick={(e) => {
                              e.stopPropagation();
                              handleDelete(t.id);
                            }}
                            className="opacity-0 group-hover:opacity-100 transition-opacity text-muted-foreground hover:text-destructive shrink-0"
                            aria-label={`Delete ${t.title}`}
                          >
                            <Trash2 className="h-3 w-3" />
                          </button>
                        </TooltipTrigger>
                        <TooltipContent>Delete template</TooltipContent>
                      </Tooltip>
                    </div>
                  ))}
                </div>
              ))}
            </div>
          </ScrollArea>
          <div className="p-2 border-t border-border">
            <Button
              variant="outline"
              size="sm"
              className="w-full gap-1.5 text-xs"
              onClick={() => setShowCreate(true)}
              disabled={!canManage}
            >
              <Plus className="h-3 w-3" />
              New template
            </Button>
          </div>
        </PopoverContent>
      </Popover>

      <Dialog open={showCreate} onOpenChange={setShowCreate}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>New Prompt Template</DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <div>
              <label className="text-xs font-medium text-muted-foreground mb-1 block">Title</label>
              <Input
                value={newTitle}
                onChange={(e) => setNewTitle(e.target.value)}
                placeholder="e.g. Code Review"
              />
            </div>
            <div>
              <label className="text-xs font-medium text-muted-foreground mb-1 block">Category</label>
              <Input
                value={newCategory}
                onChange={(e) => setNewCategory(e.target.value)}
                placeholder="e.g. programming"
              />
            </div>
            <div>
              <label className="text-xs font-medium text-muted-foreground mb-1 block">Prompt body</label>
              <Textarea
                value={newBody}
                onChange={(e) => setNewBody(e.target.value)}
                placeholder="Write the prompt template…"
                rows={5}
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowCreate(false)} disabled={saving}>
              Cancel
            </Button>
            <Button onClick={handleCreate} disabled={saving}>
              {saving ? 'Saving…' : 'Save template'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
