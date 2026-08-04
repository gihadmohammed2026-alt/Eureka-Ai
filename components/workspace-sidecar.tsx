'use client';

import * as React from 'react';
import { BookOpen, CheckCircle2, Code2, Copy, Download, ExternalLink, FilePlus2, FileText, ListChecks, PanelRight, Pin, Play, Plus, Printer, RotateCcw, Save, Settings2, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Switch } from '@/components/ui/switch';
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from '@/components/ui/sheet';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import type { ResearchSource, ResearchStep } from '@/lib/eureka/types';
import { DEFAULT_RESEARCH_SETTINGS, advanceScheduledTask, deleteKnowledgeItem, deleteScheduledTask, getResearchSettings, listKnowledgeItems, listScheduledTasks, saveKnowledgeItem, saveResearchSettings, saveScheduledTask, type KnowledgeItem, type ResearchSettings, type ScheduledTask, type WorkspaceArtifact } from '@/lib/eureka/workspace';

interface Props { artifact: WorkspaceArtifact | null; sources: ResearchSource[]; steps: ResearchStep[]; onRetry?: () => void; onRunResearch?: (prompt: string) => void; }
function download(name: string, content: string, type: string) { const url = URL.createObjectURL(new Blob([content], { type })); const a = document.createElement('a'); a.href = url; a.download = name; a.click(); URL.revokeObjectURL(url); }
function slug(title: string) { return title.replace(/[^a-z0-9]+/gi, '-').toLowerCase() || 'eureka-report'; }

export function WorkspaceSidecar({ artifact, sources, steps, onRetry, onRunResearch }: Props) {
  const [draft, setDraft] = React.useState(artifact?.content ?? '');
  const [settings, setSettings] = React.useState<ResearchSettings>(DEFAULT_RESEARCH_SETTINGS);
  const [knowledge, setKnowledge] = React.useState<KnowledgeItem[]>([]);
  const [schedules, setSchedules] = React.useState<ScheduledTask[]>([]);
  const [pinned, setPinned] = React.useState<string[]>([]);
  const [excluded, setExcluded] = React.useState<string[]>([]);
  const [scheduleTitle, setScheduleTitle] = React.useState('');
  const [schedulePrompt, setSchedulePrompt] = React.useState('');
  const [code, setCode] = React.useState('<h1>Reeka Sandbox</h1>\n<button onclick="document.body.dataset.ran=true">Run safely</button>');
  const [preview, setPreview] = React.useState('');
  React.useEffect(() => { setDraft(artifact?.content ?? ''); }, [artifact?.id, artifact?.content]);
  React.useEffect(() => { setSettings(getResearchSettings()); setKnowledge(listKnowledgeItems()); setSchedules(listScheduledTasks()); }, []);
  const title = artifact?.title ?? 'Reeka report';
  const activeSources = sources.filter((source) => !excluded.includes(source.url));
  const saveSettings = () => { saveResearchSettings(settings); toast.success('Research settings saved'); };
  const exportHtml = () => download(`${slug(title)}.html`, `<!doctype html><meta charset="utf-8"><title>${title}</title><main style="max-width:800px;margin:40px auto;font:16px/1.6 system-ui;white-space:pre-wrap">${draft.replace(/&/g, '&amp;').replace(/</g, '&lt;')}</main>`, 'text/html');
  const printReport = () => { const win = window.open('', '_blank'); if (!win) return; win.document.write(`<title>${title}</title><style>body{max-width:800px;margin:40px auto;font:16px/1.6 system-ui;white-space:pre-wrap}</style>${draft.replace(/&/g, '&amp;').replace(/</g, '&lt;')}`); win.document.close(); win.print(); };
  const importFile = async (file?: File) => { if (!file) return; if (file.size > 2_000_000) return toast.error('Knowledge files must be 2 MB or smaller'); const content = await file.text(); const item = saveKnowledgeItem({ name: file.name, content, type: file.type || 'text/plain' }); setKnowledge((items) => [item, ...items]); toast.success('Added to knowledge library'); };
  const addSchedule = () => { if (!scheduleTitle.trim() || !schedulePrompt.trim()) return; const item = saveScheduledTask({ title: scheduleTitle.trim(), prompt: schedulePrompt.trim(), frequency: 'weekly', enabled: true }); setSchedules((items) => [item, ...items]); setScheduleTitle(''); setSchedulePrompt(''); };
  const improveReport = async (instruction: string) => {
    if (!draft.trim()) return;
    toast.loading('Improving report...', { id: 'report-improve' });
    try {
      const response = await fetch('/api/chat', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ modelId: 'auto', systemInstruction: 'You are a professional report editor. Return only the revised Markdown report.', prompt: `${instruction}\n\n${draft}`, context: [] }) });
      if (!response.ok) throw new Error('Report improvement failed');
      setDraft(await response.text());
      toast.success('Report updated', { id: 'report-improve' });
    } catch (error) { toast.error(error instanceof Error ? error.message : 'Report improvement failed', { id: 'report-improve' }); }
  };

  React.useEffect(() => {
    if (!onRunResearch) return;
    const timer = window.setInterval(() => {
      const due = listScheduledTasks().find((item) => item.enabled && item.nextRun <= Date.now());
      if (!due) return;
      const updated = advanceScheduledTask(due.id);
      if (updated) setSchedules(listScheduledTasks());
      onRunResearch(due.prompt);
      toast.info(`Scheduled task started: ${due.title}`);
    }, 60_000);
    return () => window.clearInterval(timer);
  }, [onRunResearch]);

  return <Sheet><SheetTrigger asChild><Button variant="outline" size="sm" className="h-8 gap-1.5 text-xs"><PanelRight className="h-3.5 w-3.5" />Workspace<Badge variant="secondary" className="h-5 px-1.5 text-[10px]">{activeSources.length + (artifact ? 1 : 0)}</Badge></Button></SheetTrigger>
    <SheetContent className="w-full overflow-y-auto sm:max-w-2xl"><SheetHeader><SheetTitle>Task workspace</SheetTitle></SheetHeader>
      <Tabs defaultValue={artifact ? 'report' : 'tasks'} className="mt-5"><TabsList className="grid h-auto w-full grid-cols-4 gap-1 lg:grid-cols-7">
        <TabsTrigger value="report" title="Report"><FileText className="h-4 w-4" /><span className="hidden lg:inline">Report</span></TabsTrigger><TabsTrigger value="sources" title="Sources"><BookOpen className="h-4 w-4" /><span className="hidden lg:inline">Sources</span></TabsTrigger><TabsTrigger value="tasks" title="Tasks"><ListChecks className="h-4 w-4" /><span className="hidden lg:inline">Tasks</span></TabsTrigger><TabsTrigger value="knowledge" title="Knowledge"><FilePlus2 className="h-4 w-4" /></TabsTrigger><TabsTrigger value="schedule" title="Schedules"><RotateCcw className="h-4 w-4" /></TabsTrigger><TabsTrigger value="settings" title="Settings"><Settings2 className="h-4 w-4" /></TabsTrigger><TabsTrigger value="sandbox" title="Sandbox"><Code2 className="h-4 w-4" /></TabsTrigger>
      </TabsList>
      <TabsContent value="report" className="mt-4 space-y-3">{artifact ? <><div className="flex items-center justify-between gap-3"><div><p className="text-sm font-semibold">{title}</p><p className="text-xs text-muted-foreground">Editable working report</p></div><div className="flex gap-1"><Button variant="ghost" size="icon" title="Copy" onClick={() => navigator.clipboard.writeText(draft).then(() => toast.success('Copied'))}><Copy className="h-4 w-4" /></Button><Button variant="ghost" size="icon" title="Markdown" onClick={() => download(`${slug(title)}.md`, draft, 'text/markdown')}><Download className="h-4 w-4" /></Button><Button variant="ghost" size="icon" title="HTML" onClick={exportHtml}><FileText className="h-4 w-4" /></Button><Button variant="ghost" size="icon" title="Print or PDF" onClick={printReport}><Printer className="h-4 w-4" /></Button></div></div><Textarea value={draft} onChange={(e) => setDraft(e.target.value)} className="min-h-[440px] font-mono text-xs leading-relaxed" /><div className="flex flex-wrap gap-2"><Button variant="outline" size="sm" onClick={()=>improveReport("Improve clarity, structure, and professional tone without losing evidence or citations.")}>Improve</Button><Button variant="outline" size="sm" onClick={()=>improveReport("Shorten this report while preserving its key findings, evidence, citations, and recommendations.")}>Condense</Button><Button variant="outline" size="sm" onClick={()=>improveReport("Strengthen the critical analysis, limitations, and actionable recommendations.")}>Strengthen analysis</Button></div><p className="text-[11px] text-muted-foreground">Use Print to save a PDF. HTML opens in Microsoft Word and can be saved as DOCX.</p></> : <Empty text="Complete a research task to create an editable report." />}</TabsContent>
      <TabsContent value="sources" className="mt-4 space-y-2">{sources.length ? sources.map((source, index) => { const isExcluded=excluded.includes(source.url); const isPinned=pinned.includes(source.url); return <div key={source.url} className={`rounded-md border p-3 ${isExcluded ? 'opacity-50' : ''}`}><div className="flex items-start gap-2"><span className="text-[10px] text-muted-foreground">[{index+1}]</span><div className="min-w-0 flex-1"><a href={source.url} target="_blank" rel="noreferrer" className="flex items-center gap-1 text-xs font-medium hover:text-primary">{source.title}<ExternalLink className="h-3 w-3" /></a><p className="mt-1 text-[11px] text-muted-foreground">{source.snippet}</p></div><Button variant="ghost" size="icon" title="Pin source" onClick={() => setPinned((items) => isPinned ? items.filter((url) => url!==source.url) : [...items,source.url])}><Pin className={`h-3.5 w-3.5 ${isPinned?'fill-primary text-primary':''}`} /></Button><Button variant="ghost" size="icon" title={isExcluded?'Restore source':'Exclude source'} onClick={() => setExcluded((items) => isExcluded ? items.filter((url)=>url!==source.url) : [...items,source.url])}><Trash2 className="h-3.5 w-3.5" /></Button></div></div>; }) : <Empty text="Verified sources will appear here." />}</TabsContent>
      <TabsContent value="tasks" className="mt-4 space-y-3">{steps.map((step) => <div key={step.id} className="rounded-md border p-3"><div className="flex items-center gap-2"><CheckCircle2 className={`h-4 w-4 ${step.status==='done'?'text-primary':'text-muted-foreground'}`} /><p className="text-xs font-medium">{step.label}</p><Badge variant="secondary" className="ml-auto text-[10px]">{step.status}</Badge></div><p className="ml-6 mt-1 text-[11px] text-muted-foreground">{step.detail}</p></div>)}{onRetry?<Button variant="outline" className="w-full gap-2" onClick={onRetry}><RotateCcw className="h-4 w-4" />Run research again</Button>:null}</TabsContent>
      <TabsContent value="knowledge" className="mt-4 space-y-3"><label className="flex cursor-pointer items-center justify-center gap-2 rounded-md border border-dashed p-5 text-xs hover:border-primary"><Plus className="h-4 w-4" />Add text, code, CSV, JSON, or Markdown<input type="file" accept=".txt,.md,.csv,.json,.js,.ts,.tsx,.html,.css" className="hidden" onChange={(e)=>importFile(e.target.files?.[0])} /></label>{knowledge.map((item)=><div key={item.id} className="flex items-center gap-3 rounded-md border p-3"><FileText className="h-4 w-4" /><div className="min-w-0 flex-1"><p className="truncate text-xs font-medium">{item.name}</p><p className="text-[10px] text-muted-foreground">{Math.ceil(item.content.length/4).toLocaleString()} estimated tokens</p></div><Button variant="ghost" size="icon" onClick={()=>{deleteKnowledgeItem(item.id);setKnowledge((v)=>v.filter((x)=>x.id!==item.id));}}><Trash2 className="h-4 w-4" /></Button></div>)}</TabsContent>
      <TabsContent value="schedule" className="mt-4 space-y-3"><Input placeholder="Task title" value={scheduleTitle} onChange={(e)=>setScheduleTitle(e.target.value)} /><Textarea placeholder="Research prompt" value={schedulePrompt} onChange={(e)=>setSchedulePrompt(e.target.value)} /><Button className="w-full gap-2" onClick={addSchedule}><Plus className="h-4 w-4" />Schedule weekly task</Button><p className="text-[11px] text-muted-foreground">Schedules run when Reeka is open. Server-side background execution requires deployment infrastructure.</p>{schedules.map((item)=><div key={item.id} className="flex items-center gap-3 rounded-md border p-3"><div className="flex-1"><p className="text-xs font-medium">{item.title}</p><p className="text-[10px] text-muted-foreground">Next: {new Date(item.nextRun).toLocaleString()}</p></div><Button variant="ghost" size="icon" title="Run now" onClick={()=>onRunResearch?.(item.prompt)}><Play className="h-4 w-4" /></Button><Button variant="ghost" size="icon" onClick={()=>{deleteScheduledTask(item.id);setSchedules((v)=>v.filter((x)=>x.id!==item.id));}}><Trash2 className="h-4 w-4" /></Button></div>)}</TabsContent>
      <TabsContent value="settings" className="mt-4 space-y-4"><Field label="Research depth"><select className="h-10 w-full rounded-md border bg-background px-3 text-sm" value={settings.depth} onChange={(e)=>setSettings({...settings,depth:e.target.value as ResearchSettings['depth']})}><option value="quick">Quick</option><option value="balanced">Balanced</option><option value="deep">Deep</option></select></Field><div className="grid grid-cols-2 gap-3"><Field label="Language"><Input value={settings.language} onChange={(e)=>setSettings({...settings,language:e.target.value})} /></Field><Field label="Country"><Input value={settings.country} onChange={(e)=>setSettings({...settings,country:e.target.value})} /></Field></div><Field label="Timeframe"><Input value={settings.timeframe} onChange={(e)=>setSettings({...settings,timeframe:e.target.value})} /></Field><div className="grid grid-cols-2 gap-3"><Field label="Maximum sources"><Input type="number" min={3} max={30} value={settings.maxSources} onChange={(e)=>setSettings({...settings,maxSources:Number(e.target.value)})} /></Field><Field label="Maximum cost (USD, 0 = free)"><Input type="number" min={0} step="0.01" value={settings.maxCost} onChange={(e)=>setSettings({...settings,maxCost:Number(e.target.value)})} /></Field></div><div className="flex items-center justify-between rounded-md border p-3"><div><p className="text-xs font-medium">Approval before execution</p><p className="text-[10px] text-muted-foreground">Review the plan and budget first</p></div><Switch checked={settings.requireApproval} onCheckedChange={(value)=>setSettings({...settings,requireApproval:value})} /></div><Button className="w-full gap-2" onClick={saveSettings}><Save className="h-4 w-4" />Save settings</Button></TabsContent>
      <TabsContent value="sandbox" className="mt-4 space-y-3"><Textarea value={code} onChange={(e)=>setCode(e.target.value)} className="min-h-[220px] font-mono text-xs" /><Button className="gap-2" onClick={()=>setPreview(code)}><Play className="h-4 w-4" />Run preview</Button><iframe title="Code sandbox preview" sandbox="allow-scripts" srcDoc={preview} className="h-64 w-full border bg-white" /></TabsContent>
      </Tabs></SheetContent></Sheet>;
}
function Empty({text}:{text:string}) { return <div className="rounded-md border border-dashed p-8 text-center text-xs text-muted-foreground">{text}</div>; }
function Field({label,children}:{label:string;children:React.ReactNode}) { return <label className="space-y-1.5"><span className="text-xs font-medium">{label}</span>{children}</label>; }
