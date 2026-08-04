'use client';

import * as React from 'react';
import { FileText, Loader2, Microscope, Paperclip, Send, Sparkles, X } from 'lucide-react';
import { toast } from 'sonner';
import { Textarea } from '@/components/ui/textarea';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { PromptTemplatePicker } from '@/components/prompt-template-picker';
import { SkillPicker } from '@/components/skill-picker';
import { CompareModelPicker, type CompareSelection } from '@/components/compare-model-picker';

interface ChatInputProps {
  onSend: (text: string) => void;
  disabled?: boolean;
  streaming?: boolean;
  compareMode?: boolean;
  onToggleCompare?: (value: boolean) => void;
  compareSelection: CompareSelection;
  onCompareSelectionChange: (value: CompareSelection) => void;
  researchMode?: boolean;
  onToggleResearch?: (value: boolean) => void;
}

interface AttachedFile {
  id: string;
  name: string;
  size: number;
  content: string;
}

const STARTERS = ['Summarize a complex topic', 'Review a product strategy', 'Write and improve code'];
const MAX_FILE_SIZE = 2 * 1024 * 1024;
const ACCEPTED_EXTENSIONS = ['txt', 'md', 'markdown', 'csv', 'json', 'ts', 'tsx', 'js', 'jsx', 'css', 'html', 'xml', 'yaml', 'yml', 'py', 'sql', 'log'];

function formatBytes(bytes: number) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function ChatInput({ onSend, disabled, streaming, compareMode, onToggleCompare, compareSelection, onCompareSelectionChange, researchMode, onToggleResearch }: ChatInputProps) {
  const [value, setValue] = React.useState('');
  const [files, setFiles] = React.useState<AttachedFile[]>([]);
  const [readingFiles, setReadingFiles] = React.useState(false);
  const textareaRef = React.useRef<HTMLTextAreaElement>(null);
  const fileInputRef = React.useRef<HTMLInputElement>(null);

  const handleSend = () => {
    const text = value.trim();
    if ((!text && files.length === 0) || disabled || readingFiles) return;
    const attachments = files.map((file) => `\n\n--- Attached file: ${file.name} ---\n${file.content}`).join('');
    onSend(`${text || 'Please review the attached file.'}${attachments}`);
    setValue('');
    setFiles([]);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleFiles = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const selected = Array.from(event.target.files ?? []);
    if (selected.length === 0) return;
    setReadingFiles(true);
    const accepted: AttachedFile[] = [];
    for (const file of selected) {
      const extension = file.name.split('.').pop()?.toLowerCase() ?? '';
      if (!ACCEPTED_EXTENSIONS.includes(extension)) {
        toast.error(`${file.name} is not a supported text file`);
        continue;
      }
      if (file.size > MAX_FILE_SIZE) {
        toast.error(`${file.name} exceeds the 2 MB limit`);
        continue;
      }
      try {
        accepted.push({ id: crypto.randomUUID(), name: file.name, size: file.size, content: await file.text() });
      } catch {
        toast.error(`Could not read ${file.name}`);
      }
    }
    setFiles((current) => [...current, ...accepted]);
    setReadingFiles(false);
    event.target.value = '';
  };

  React.useEffect(() => {
    const textarea = textareaRef.current;
    if (!textarea) return;
    textarea.style.height = 'auto';
    textarea.style.height = `${Math.min(textarea.scrollHeight, 180)}px`;
  }, [value]);

  const canSend = (value.trim().length > 0 || files.length > 0) && !readingFiles;
  const estimatedTokens = Math.ceil((value.length + files.reduce((sum, file) => sum + file.content.length, 0)) / 4);
  const estimatedCost = estimatedTokens * 0.000003;

  return (
    <div className="space-y-3">
      {!value && files.length === 0 && (
        <div className="hidden flex-wrap justify-center gap-2 md:flex">
          {STARTERS.map((starter) => <button key={starter} type="button" disabled={disabled} onClick={() => setValue(starter)} className="rounded-md border border-border bg-background px-3 py-1.5 text-xs text-muted-foreground transition-colors hover:border-primary/40 hover:text-foreground disabled:opacity-50">{starter}</button>)}
        </div>
      )}
      <div className={cn('rounded-lg border border-border bg-card shadow-sm transition-colors focus-within:border-primary/50 focus-within:ring-2 focus-within:ring-primary/10', disabled && 'opacity-60')}>
        {files.length > 0 && (
          <div className="flex flex-wrap gap-2 border-b border-border/70 px-3 py-2.5">
            {files.map((file) => (
              <div key={file.id} className="flex min-w-0 max-w-full items-center gap-2 rounded-md border border-border bg-muted/50 px-2.5 py-1.5">
                <FileText className="h-4 w-4 shrink-0 text-primary" />
                <div className="min-w-0"><p className="max-w-[180px] truncate text-xs font-medium">{file.name}</p><p className="text-[10px] text-muted-foreground">{formatBytes(file.size)}</p></div>
                <button type="button" onClick={() => setFiles((current) => current.filter((item) => item.id !== file.id))} className="rounded p-0.5 text-muted-foreground hover:bg-background hover:text-foreground" title={`Remove ${file.name}`}><X className="h-3.5 w-3.5" /></button>
              </div>
            ))}
          </div>
        )}
        <Textarea ref={textareaRef} value={value} onChange={(event) => setValue(event.target.value)} onKeyDown={(event) => { if (event.key === 'Enter' && !event.shiftKey) { event.preventDefault(); handleSend(); } }} placeholder={researchMode ? 'Ask a research question...' : compareMode ? 'Ask two models to answer...' : files.length ? 'Ask something about the attached file...' : 'Ask Eureka anything...'} disabled={disabled} rows={2} className="min-h-[76px] resize-none border-0 bg-transparent px-4 py-3 text-sm shadow-none focus-visible:ring-0 focus-visible:ring-offset-0" />
        <div className="flex flex-wrap items-center gap-1.5 border-t border-border/70 px-2 py-2">
          <input ref={fileInputRef} type="file" multiple accept={ACCEPTED_EXTENSIONS.map((extension) => `.${extension}`).join(',')} onChange={handleFiles} className="sr-only" aria-label="Attach text files" />
          <Button type="button" variant="ghost" size="icon" className="h-8 w-8" title="Attach text files" disabled={disabled || readingFiles} onClick={() => fileInputRef.current?.click()}>{readingFiles ? <Loader2 className="h-4 w-4 animate-spin" /> : <Paperclip className="h-4 w-4" />}</Button>
          <PromptTemplatePicker onPick={setValue} disabled={disabled} />
          <SkillPicker onPick={setValue} disabled={disabled} />
          <span className="flex h-8 items-center gap-1.5 px-2 text-xs text-muted-foreground" title="Eureka selects the best available model automatically"><Sparkles className="h-3.5 w-3.5 text-primary" /> Auto route</span>
          <div className="ml-auto flex items-center gap-1.5">
            <Button type="button" variant={researchMode ? 'secondary' : 'ghost'} size="sm" className="h-8 gap-1.5 text-xs" onClick={() => onToggleResearch?.(!researchMode)} disabled={disabled} aria-pressed={researchMode}><Microscope className={cn('h-3.5 w-3.5', researchMode && 'text-primary')} /><span className="hidden sm:inline">Research</span></Button>
            <CompareModelPicker value={compareSelection} enabled={!!compareMode} disabled={disabled} onChange={onCompareSelectionChange} onEnabledChange={(enabled) => onToggleCompare?.(enabled)} />
            <Button type="button" size="icon" className="h-8 w-8 rounded-md" onClick={handleSend} disabled={disabled || !canSend} title="Send message">{streaming ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}</Button>
          </div>
        </div>
      </div>
      <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-[11px] text-muted-foreground"><span>Attach text or code files up to 2 MB.</span>{estimatedTokens > 0 ? <><span>~{estimatedTokens.toLocaleString()} input tokens</span><span>Estimated from ${estimatedCost.toFixed(4)}</span></> : null}<span>Eureka can make mistakes, so review important information.</span></div>
    </div>
  );
}
