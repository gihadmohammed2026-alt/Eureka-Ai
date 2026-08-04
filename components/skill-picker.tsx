'use client';

import { Blocks, Search } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { WORKSPACE_SKILLS } from '@/lib/eureka/workspace';

export function SkillPicker({ onPick, disabled }: { onPick: (prompt: string) => void; disabled?: boolean }) {
  return <Popover><PopoverTrigger asChild><Button type="button" variant="ghost" size="sm" className="h-8 gap-1.5 text-xs text-muted-foreground" disabled={disabled}><Blocks className="h-3.5 w-3.5" />Skills</Button></PopoverTrigger><PopoverContent align="start" className="w-80 p-2"><div className="flex items-center gap-2 border-b px-2 pb-2 text-sm font-medium"><Search className="h-4 w-4 text-primary" />Skill library</div><div className="max-h-80 space-y-1 overflow-y-auto pt-2">{WORKSPACE_SKILLS.map((skill) => <button key={skill.id} type="button" onClick={() => onPick(skill.prompt)} className="w-full rounded-md p-2.5 text-left transition-colors hover:bg-muted"><div className="flex items-center justify-between gap-2"><span className="text-xs font-medium">{skill.title}</span><span className="text-[10px] text-muted-foreground">{skill.category}</span></div><p className="mt-1 text-[11px] leading-relaxed text-muted-foreground">{skill.description}</p></button>)}</div></PopoverContent></Popover>;
}