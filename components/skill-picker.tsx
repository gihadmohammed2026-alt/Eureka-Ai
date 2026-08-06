'use client';

import * as React from 'react';
import { Blocks, Plus, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Switch } from '@/components/ui/switch';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { listCustomSkills, saveCustomSkill, deleteCustomSkill, setCustomSkillEnabled, type CustomSkill } from '@/lib/eureka/workspace';

export function SkillPicker({ disabled }: { disabled?: boolean }) {
  const [open, setOpen] = React.useState(false);
  const [skills, setSkills] = React.useState<CustomSkill[]>([]);
  const [showCreate, setShowCreate] = React.useState(false);
  const [name, setName] = React.useState('');
  const [description, setDescription] = React.useState('');
  const [instructions, setInstructions] = React.useState('');
  const [saving, setSaving] = React.useState(false);

  React.useEffect(() => { if (open) setSkills(listCustomSkills()); }, [open]);

  const handleCreate = () => {
    if (!name.trim() || !description.trim() || !instructions.trim()) {
      toast.error('Name, description, and instructions are required');
      return;
    }
    setSaving(true);
    try {
      saveCustomSkill({ name: name.trim(), description: description.trim(), instructions: instructions.trim() });
      setName(''); setDescription(''); setInstructions('');
      setShowCreate(false);
      setSkills(listCustomSkills());
      toast.success('Skill saved — Reeka will use it automatically when it matches a request');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = (id: string) => {
    deleteCustomSkill(id);
    setSkills((current) => current.filter((item) => item.id !== id));
  };

  const handleToggle = (id: string, enabled: boolean) => {
    setCustomSkillEnabled(id, enabled);
    setSkills((current) => current.map((item) => item.id === id ? { ...item, enabled } : item));
  };

  return (
    <>
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <Button type="button" variant="ghost" size="sm" className="h-8 gap-1.5 text-xs text-muted-foreground" disabled={disabled}>
            <Blocks className="h-3.5 w-3.5" />Skills
          </Button>
        </PopoverTrigger>
        <PopoverContent align="start" className="w-80 p-0">
          <div className="flex items-center gap-2 border-b border-border p-3">
            <Blocks className="h-4 w-4 text-primary" />
            <span className="text-sm font-medium">Custom skills</span>
          </div>
          <ScrollArea className="max-h-72">
            <div className="space-y-1 p-2">
              {skills.length === 0 && (
                <p className="px-1 py-4 text-center text-[11px] text-muted-foreground">
                  No custom skills yet. Reeka will automatically apply one whenever its description matches your request.
                </p>
              )}
              {skills.map((skill) => (
                <div key={skill.id} className="rounded-md border p-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="truncate text-xs font-medium">{skill.name}</p>
                      <p className="mt-0.5 text-[11px] leading-relaxed text-muted-foreground">{skill.description}</p>
                    </div>
                    <div className="flex shrink-0 items-center gap-1.5">
                      <Switch checked={skill.enabled} onCheckedChange={(value) => handleToggle(skill.id, value)} />
                      <Tooltip>
                        <TooltipTrigger asChild>
                          <button type="button" onClick={() => handleDelete(skill.id)} className="rounded p-1 text-muted-foreground hover:bg-muted hover:text-destructive" aria-label={`Delete ${skill.name}`}>
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </TooltipTrigger>
                        <TooltipContent>Delete {skill.name}</TooltipContent>
                      </Tooltip>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </ScrollArea>
          <div className="border-t border-border p-2">
            <Button type="button" variant="outline" size="sm" className="w-full gap-1.5 text-xs" onClick={() => setShowCreate(true)}>
              <Plus className="h-3 w-3" />New skill
            </Button>
          </div>
        </PopoverContent>
      </Popover>

      <Dialog open={showCreate} onOpenChange={setShowCreate}>
        <DialogContent>
          <DialogHeader><DialogTitle>New skill</DialogTitle></DialogHeader>
          <div className="space-y-3">
            <div>
              <label className="mb-1 block text-xs font-medium text-muted-foreground">Name</label>
              <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Contract review" />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-muted-foreground">Description</label>
              <Textarea value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Describe exactly when Reeka should use this skill — this text is matched against every request." rows={2} />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-muted-foreground">Instructions</label>
              <Textarea value={instructions} onChange={(e) => setInstructions(e.target.value)} placeholder="Full guidance the model should follow whenever this skill is triggered." rows={5} />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowCreate(false)} disabled={saving}>Cancel</Button>
            <Button onClick={handleCreate} disabled={saving}>{saving ? 'Saving…' : 'Save skill'}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
