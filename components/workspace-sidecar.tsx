'use client';

import * as React from 'react';
import { CheckCircle2, Copy, Download, ExternalLink, FileText, ListChecks, PanelRight, BookOpen } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from '@/components/ui/sheet';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import type { ResearchSource, ResearchStep } from '@/lib/eureka/types';
import type { WorkspaceArtifact } from '@/lib/eureka/workspace';

interface WorkspaceSidecarProps {
  artifact: WorkspaceArtifact | null;
  sources: ResearchSource[];
  steps: ResearchStep[];
}

export function WorkspaceSidecar({ artifact, sources, steps }: WorkspaceSidecarProps) {
  const available = Boolean(artifact || sources.length || steps.length);
  const copyArtifact = async () => {
    if (!artifact) return;
    await navigator.clipboard.writeText(artifact.content);
    toast.success('Artifact copied');
  };
  const downloadArtifact = () => {
    if (!artifact) return;
    const blob = new Blob([artifact.content], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = `${artifact.title.replace(/[^a-z0-9]+/gi, '-').toLowerCase() || 'artifact'}.md`;
    anchor.click();
    URL.revokeObjectURL(url);
  };

  return (
    <Sheet>
      <SheetTrigger asChild>
        <Button variant="outline" size="sm" className="h-8 gap-1.5 text-xs" disabled={!available}>
          <PanelRight className="h-3.5 w-3.5" /> Workspace
          {available ? <Badge variant="secondary" className="h-5 px-1.5 text-[10px]">{sources.length + (artifact ? 1 : 0)}</Badge> : null}
        </Button>
      </SheetTrigger>
      <SheetContent className="w-full overflow-y-auto sm:max-w-xl">
        <SheetHeader><SheetTitle>Task workspace</SheetTitle></SheetHeader>
        <Tabs defaultValue={artifact ? 'artifact' : sources.length ? 'sources' : 'tasks'} className="mt-5">
          <TabsList className="grid w-full grid-cols-3">
            <TabsTrigger value="artifact"><FileText className="mr-1.5 h-3.5 w-3.5" />Artifact</TabsTrigger>
            <TabsTrigger value="sources"><BookOpen className="mr-1.5 h-3.5 w-3.5" />Sources</TabsTrigger>
            <TabsTrigger value="tasks"><ListChecks className="mr-1.5 h-3.5 w-3.5" />Tasks</TabsTrigger>
          </TabsList>
          <TabsContent value="artifact" className="mt-4">
            {artifact ? <>
              <div className="mb-3 flex items-center justify-between gap-3"><div><p className="text-sm font-semibold">{artifact.title}</p><p className="text-xs text-muted-foreground">Markdown report</p></div><div className="flex gap-1"><Button variant="ghost" size="icon" onClick={copyArtifact} title="Copy artifact"><Copy className="h-4 w-4" /></Button><Button variant="ghost" size="icon" onClick={downloadArtifact} title="Download artifact"><Download className="h-4 w-4" /></Button></div></div>
              <pre className="whitespace-pre-wrap rounded-md border bg-muted/30 p-4 font-sans text-xs leading-relaxed">{artifact.content}</pre>
            </> : <Empty text="A report or generated document will appear here." />}
          </TabsContent>
          <TabsContent value="sources" className="mt-4 space-y-2">
            {sources.length ? sources.map((source, index) => <a key={source.url} href={source.url} target="_blank" rel="noopener noreferrer" className="block rounded-md border p-3 transition-colors hover:border-primary/50"><div className="flex items-start gap-2"><span className="text-[10px] text-muted-foreground">[{index + 1}]</span><div className="min-w-0 flex-1"><p className="flex items-center gap-1 text-xs font-medium">{source.title}<ExternalLink className="h-3 w-3 shrink-0" /></p><p className="mt-1 text-[11px] leading-relaxed text-muted-foreground">{source.snippet}</p></div></div></a>) : <Empty text="Verified research sources will appear here." />}
          </TabsContent>
          <TabsContent value="tasks" className="mt-4 space-y-3">
            {steps.length ? steps.map((step) => <div key={step.id} className="rounded-md border p-3"><div className="flex items-center gap-2"><CheckCircle2 className={`h-4 w-4 ${step.status === 'done' ? 'text-primary' : 'text-muted-foreground'}`} /><p className="text-xs font-medium">{step.label}</p><Badge variant="secondary" className="ml-auto text-[10px]">{step.status}</Badge></div>{step.detail ? <p className="ml-6 mt-1 text-[11px] text-muted-foreground">{step.detail}</p> : null}{step.subSteps?.map((sub) => <div key={sub.label} className="ml-6 mt-2 flex items-center gap-2 text-[11px] text-muted-foreground"><span className={`h-1.5 w-1.5 rounded-full ${sub.status === 'done' ? 'bg-primary' : 'bg-border'}`} />{sub.label}</div>)}</div>) : <Empty text="Task progress will appear here." />}
          </TabsContent>
        </Tabs>
      </SheetContent>
    </Sheet>
  );
}

function Empty({ text }: { text: string }) {
  return <div className="rounded-md border border-dashed p-8 text-center text-xs text-muted-foreground">{text}</div>;
}