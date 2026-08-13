'use client';

import * as React from 'react';
import Image from 'next/image';
import { FileText, GitCompare, Image as ImageIcon, Loader2, MessageSquare, Microscope, Paperclip, Send, Sparkles, X } from 'lucide-react';
import { toast } from 'sonner';
import { Textarea } from '@/components/ui/textarea';
import { Button } from '@/components/ui/button';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { cn } from '@/lib/utils';
import { PromptTemplatePicker } from '@/components/prompt-template-picker';
import { SkillPicker } from '@/components/skill-picker';
import { CompareModelPicker, type CompareSelection } from '@/components/compare-model-picker';
import { hasPermission } from '@/lib/auth/permissions';
import type { UserRole } from '@/lib/auth/roles';
import { isRtlText } from '@/lib/eureka/text-direction';
import { ACCEPTED_ATTACHMENT_EXTENSIONS, buildFileContext, isProbablyBinaryText, readFileAsDataUrl, validateLocalFile, type ImageAttachment, type LocalAttachment } from '@/lib/eureka/file-context';

interface ChatInputProps { userRole: UserRole; onSend: (text: string, options?: { images?: ImageAttachment[]; imageConsent?: boolean; fileContext?: string; attachmentNames?: string[] }) => void; disabled?: boolean; streaming?: boolean; compareMode?: boolean; onToggleCompare?: (value: boolean) => void; compareSelection: CompareSelection; onCompareSelectionChange: (value: CompareSelection) => void; researchMode?: boolean; onToggleResearch?: (value: boolean) => void; imageMode?: boolean; onToggleImage?: (value: boolean) => void; }
type ComposerMode = 'chat' | 'research' | 'compare' | 'image';
const STARTERS = ['Summarize a complex topic', 'Review a product strategy', 'Write and improve code'];
function formatBytes(bytes: number) { if (bytes < 1024) return `${bytes} B`; if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`; return `${(bytes / (1024 * 1024)).toFixed(1)} MB`; }

export function ChatInput({ userRole, onSend, disabled, streaming, compareMode, onToggleCompare, compareSelection, onCompareSelectionChange, researchMode, onToggleResearch, imageMode, onToggleImage }: ChatInputProps) {
  const [value, setValue] = React.useState('');
  const [files, setFiles] = React.useState<LocalAttachment[]>([]);
  const [readingFiles, setReadingFiles] = React.useState(false);
  const textareaRef = React.useRef<HTMLTextAreaElement>(null);
  const fileInputRef = React.useRef<HTMLInputElement>(null);
  const mode: ComposerMode = imageMode ? 'image' : researchMode ? 'research' : compareMode ? 'compare' : 'chat';

  const selectMode = (next: ComposerMode) => { onToggleResearch?.(next === 'research'); onToggleCompare?.(next === 'compare'); onToggleImage?.(next === 'image'); };
  const handleSend = () => {
    const text = value.trim();
    if ((!text && files.length === 0) || disabled || readingFiles) return;
    const prompt = text || 'Please review and summarize the attached file.';
    const images = files.filter((file) => file.kind === 'image').map((file) => ({ name: file.name, type: file.type, dataUrl: file.content }));
    if (images.length && mode !== 'chat') { toast.error('Image analysis is available in Chat mode only'); return; }
    if (images.length && !window.confirm('Send the selected images to OpenRouter for AI analysis? Do not continue with confidential or sensitive images.')) return;
    onSend(prompt, {
      images,
      imageConsent: images.length > 0,
      fileContext: buildFileContext(prompt, files),
      attachmentNames: files.map((file) => file.name),
    });
    setValue(''); setFiles([]); if (fileInputRef.current) fileInputRef.current.value = '';
  };
  const handleFiles = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const selected = Array.from(event.target.files ?? []); if (!selected.length) return;
    setReadingFiles(true); const accepted: LocalAttachment[] = [];
    for (const file of selected) {
      const validation = validateLocalFile(file);
      if (!validation.ok) { toast.error(`${file.name}: ${validation.error}`); continue; }
      try {
        if (validation.kind === 'document') {
          const body = new FormData();
          body.append('file', file);
          const response = await fetch('/api/files/extract', { method: 'POST', body });
          const result = await response.json().catch(() => null) as { text?: string; error?: string } | null;
          if (!response.ok || !result?.text) throw new Error(result?.error ?? 'Could not extract document text');
          accepted.push({ id: crypto.randomUUID(), name: file.name, size: file.size, type: file.type, kind: 'text', content: result.text });
          continue;
        }
        if (validation.kind === 'image') {
          const imageCount = files.filter((item) => item.kind === 'image').length + accepted.filter((item) => item.kind === 'image').length;
          if (imageCount >= 4) { toast.error('You can attach up to 4 images'); continue; }
          accepted.push({ id: crypto.randomUUID(), name: file.name, size: file.size, type: file.type, kind: 'image', content: await readFileAsDataUrl(file) });
          continue;
        }
        const content = await file.text();
        if (isProbablyBinaryText(content)) { toast.error(`${file.name}: Binary files are not supported`); continue; }
        accepted.push({ id: crypto.randomUUID(), name: file.name, size: file.size, type: file.type, kind: 'text', content });
      }
      catch (error) { toast.error(`${file.name}: ${error instanceof Error ? error.message : 'Could not read file'}`); }
    }
    setFiles(accepted); setReadingFiles(false); event.target.value = '';
  };
  React.useEffect(() => { const textarea = textareaRef.current; if (!textarea) return; textarea.style.height = 'auto'; textarea.style.height = `${Math.min(textarea.scrollHeight, 180)}px`; }, [value]);
  const canSend = (value.trim().length > 0 || files.length > 0) && !readingFiles;
  const estimatedTokens = Math.ceil((value.length + files.filter((file) => file.kind === 'text').reduce((sum, file) => sum + file.content.length, 0)) / 4);
  const rtl = isRtlText(value);

  return <div className="space-y-3">
    {!value && !files.length ? <div className="hidden flex-wrap justify-center gap-2 md:flex">{STARTERS.map((starter) => <button key={starter} type="button" disabled={disabled} onClick={() => setValue(starter)} className="rounded-md border border-border bg-background px-3 py-1.5 text-xs text-muted-foreground transition-colors hover:border-primary/40 hover:text-foreground disabled:opacity-50">{starter}</button>)}</div> : null}
    <div className={cn('overflow-hidden rounded-lg border border-border bg-card shadow-sm transition-colors focus-within:border-primary/50 focus-within:ring-2 focus-within:ring-primary/10', disabled && 'opacity-60')}>
      <div className="flex items-center justify-between gap-3 border-b border-border/70 bg-muted/20 px-3 py-2">
        <div className="flex flex-wrap gap-1 rounded-md border bg-background p-1" aria-label="Workspace mode">
          <ModeButton active={mode === 'chat'} icon={<MessageSquare className="h-3.5 w-3.5" />} label="Chat" onClick={() => selectMode('chat')} disabled={disabled} />
          {hasPermission(userRole, 'research.use') ? <ModeButton active={mode === 'research'} icon={<Microscope className="h-3.5 w-3.5" />} label="Research" onClick={() => selectMode('research')} disabled={disabled} /> : null}
          {hasPermission(userRole, 'compare.use') ? <ModeButton active={mode === 'compare'} icon={<GitCompare className="h-3.5 w-3.5" />} label="Compare" onClick={() => selectMode('compare')} disabled={disabled} /> : null}
          {hasPermission(userRole, 'image.generate') ? <ModeButton active={mode === 'image'} icon={<ImageIcon className="h-3.5 w-3.5" />} label="Image" onClick={() => selectMode('image')} disabled={disabled} /> : null}
        </div>
        <span className="hidden items-center gap-1.5 text-[11px] text-muted-foreground sm:flex"><span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />Reeka Auto</span>
      </div>
      {files.length ? <div className="flex flex-wrap gap-2 border-b border-border/70 px-3 py-2.5">{files.map((file) => <div key={file.id} className="flex min-w-0 max-w-full items-center gap-2 rounded-md border bg-muted/50 px-2.5 py-1.5">{file.kind === 'image' ? <Image src={file.content} alt="" width={40} height={40} unoptimized className="h-10 w-10 shrink-0 rounded object-cover" /> : <FileText className="h-4 w-4 shrink-0 text-primary" />}<div className="min-w-0"><p className="max-w-[180px] truncate text-xs font-medium">{file.name}</p><p className="text-[10px] text-muted-foreground">{formatBytes(file.size)}</p></div><Tooltip><TooltipTrigger asChild><button type="button" onClick={() => setFiles((current) => current.filter((item) => item.id !== file.id))} className="rounded p-0.5 text-muted-foreground hover:bg-background hover:text-foreground" aria-label={`Remove ${file.name}`}><X className="h-3.5 w-3.5" /></button></TooltipTrigger><TooltipContent>Remove {file.name}</TooltipContent></Tooltip></div>)}</div> : null}
      <Textarea ref={textareaRef} dir={rtl ? 'rtl' : 'ltr'} value={value} onChange={(event) => setValue(event.target.value)} onKeyDown={(event) => { if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) { event.preventDefault(); handleSend(); } }} placeholder={mode === 'research' ? 'Describe the question Reeka should investigate...' : mode === 'compare' ? 'Ask two models the same question...' : mode === 'image' ? 'Describe the PNG image Reeka should create...' : files.length ? 'Ask something about the attached file...' : 'Message Reeka AI...'} disabled={disabled} rows={2} className={cn('min-h-[88px] resize-none border-0 bg-transparent px-4 py-3 text-sm shadow-none focus-visible:ring-0 focus-visible:ring-offset-0', rtl ? 'text-right' : 'text-left')} />
      <div className="flex flex-wrap items-center gap-1.5 border-t border-border/70 px-2 py-2">
        <input ref={fileInputRef} type="file" multiple accept={ACCEPTED_ATTACHMENT_EXTENSIONS.map((extension) => `.${extension}`).join(',')} onChange={handleFiles} className="sr-only" aria-label="Attach files" />
        <Tooltip><TooltipTrigger asChild><Button type="button" variant="ghost" size="icon" className="h-8 w-8" aria-label="Attach files" disabled={disabled || readingFiles} onClick={() => fileInputRef.current?.click()}>{readingFiles ? <Loader2 className="h-4 w-4 animate-spin" /> : <Paperclip className="h-4 w-4" />}</Button></TooltipTrigger><TooltipContent>Attach files</TooltipContent></Tooltip>
        <PromptTemplatePicker onPick={setValue} disabled={disabled} userRole={userRole} /><SkillPicker disabled={disabled} />
        <span className="hidden h-8 items-center gap-1.5 px-2 text-xs text-muted-foreground md:flex"><Sparkles className="h-3.5 w-3.5 text-primary" />Auto route</span>
        <div className="ml-auto flex min-w-0 items-center gap-1.5">{compareMode ? <CompareModelPicker value={compareSelection} enabled disabled={disabled} onChange={onCompareSelectionChange} onEnabledChange={(enabled) => { if (!enabled) selectMode('chat'); }} /> : null}<Tooltip><TooltipTrigger asChild><Button type="button" size="icon" className="h-9 w-9 shrink-0 rounded-md" onClick={handleSend} disabled={disabled || !canSend} aria-label="Send message">{streaming ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}</Button></TooltipTrigger><TooltipContent>Send message</TooltipContent></Tooltip></div>
      </div>
    </div>
    <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-[11px] text-muted-foreground"><span>{files.length ? 'Attachments are ready to send.' : 'Attach PDF, Word, Excel, images, text, or code.'}</span>{estimatedTokens ? <span>~{estimatedTokens.toLocaleString()} text tokens</span> : null}<span>Documents up to 10 MB.</span></div>
  </div>;
}
function ModeButton({ active, icon, label, onClick, disabled }: { active: boolean; icon: React.ReactNode; label: string; onClick: () => void; disabled?: boolean }) { return <button type="button" aria-pressed={active} disabled={disabled} onClick={onClick} className={cn('flex h-7 items-center justify-center gap-1.5 rounded px-2 text-[11px] font-medium text-muted-foreground transition-colors hover:text-foreground disabled:opacity-50', active && 'bg-primary/10 text-primary shadow-sm ring-1 ring-primary/20')}>{icon}<span>{label}</span></button>; }
