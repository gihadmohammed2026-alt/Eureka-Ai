'use client';

import * as React from 'react';
import { Brain, Plus, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { addMemoryItem, clearMemoryItems, deleteMemoryItem, listMemoryItems, type MemoryItem } from '@/lib/eureka/workspace';

export function MemorySettings() {
  const [items, setItems] = React.useState<MemoryItem[]>([]);
  const [content, setContent] = React.useState('');
  const [category, setCategory] = React.useState<MemoryItem['category']>('preference');
  React.useEffect(() => setItems(listMemoryItems()), []);
  const add = () => {
    const value = content.trim();
    if (!value) return;
    setItems((current) => [addMemoryItem(value, category), ...current]);
    setContent('');
    toast.success('Memory saved');
  };
  return <Card><CardHeader><CardTitle className="flex items-center gap-2 text-base"><Brain className="h-4 w-4 text-primary" />User memory</CardTitle><CardDescription>Only information you approve is added to future prompts. Review or delete it at any time.</CardDescription></CardHeader><CardContent className="space-y-4"><div className="flex flex-col gap-2 sm:flex-row"><Select value={category} onValueChange={(value) => setCategory(value as MemoryItem['category'])}><SelectTrigger className="sm:w-36"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="preference">Preference</SelectItem><SelectItem value="context">Context</SelectItem><SelectItem value="instruction">Instruction</SelectItem></SelectContent></Select><Input value={content} onChange={(event) => setContent(event.target.value)} onKeyDown={(event) => { if (event.key === 'Enter') add(); }} placeholder="e.g. Prefer concise answers with examples" /><Button onClick={add} className="gap-1.5"><Plus className="h-4 w-4" />Add</Button></div>{items.length ? <div className="space-y-2">{items.map((item) => <div key={item.id} className="flex items-start gap-3 rounded-md border p-3"><span className="rounded bg-muted px-1.5 py-0.5 text-[10px] uppercase text-muted-foreground">{item.category}</span><p className="flex-1 text-xs leading-relaxed">{item.content}</p><Tooltip><TooltipTrigger asChild><Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => { deleteMemoryItem(item.id); setItems((current) => current.filter((value) => value.id !== item.id)); }} aria-label="Delete memory"><Trash2 className="h-3.5 w-3.5" /></Button></TooltipTrigger><TooltipContent>Delete memory</TooltipContent></Tooltip></div>)}</div> : <p className="rounded-md border border-dashed p-5 text-center text-xs text-muted-foreground">No saved memory. Reeka will not assume personal preferences.</p>}{items.length ? <Button variant="outline" size="sm" className="gap-1.5 text-destructive" onClick={() => { clearMemoryItems(); setItems([]); toast.success('Memory cleared'); }}><Trash2 className="h-3.5 w-3.5" />Clear memory</Button> : null}</CardContent></Card>;
}
