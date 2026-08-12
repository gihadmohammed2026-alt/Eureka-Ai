export type DocumentFormat = 'pdf' | 'docx' | 'xlsx' | 'pptx' | 'csv' | 'txt' | 'md' | 'html' | 'json';
const FORMATS: Array<[DocumentFormat, RegExp]> = [
  ['pdf', /\bpdf\b|بي\s*دي\s*اف/i], ['docx', /\b(?:word|docx)\b|وورد/i], ['xlsx', /\b(?:excel|xlsx)\b|اكسل|إكسل/i],
  ['pptx', /\b(?:powerpoint|pptx|presentation|slides?)\b|بوربوينت|عرض\s+تقديمي/i], ['csv', /\bcsv\b/i],
  ['html', /\bhtml\b/i], ['json', /\bjson\b/i], ['md', /\b(?:markdown|md)\b/i], ['txt', /\b(?:text|txt)\s+file\b|ملف\s+نص/i],
];
const CREATE = /\b(?:create|generate|make|prepare|build|produce|convert|write)\b|اعمل|أنشئ|انشئ|جهز|حضّر|حول|حوّل|اكتب/i;
export function requestedDocumentFormat(text: string): DocumentFormat | null { if (!CREATE.test(text)) return null; return FORMATS.find(([, pattern]) => pattern.test(text))?.[0] ?? null; }
export interface GeneratedDocument { id: string; filename: string; format: DocumentFormat; mimeType: string; size: number; downloadUrl: string; model: string; }
export async function generateDocument(prompt: string, format: DocumentFormat): Promise<GeneratedDocument> {
  const response = await fetch('/api/document', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ prompt, format }) });
  const body = await response.json().catch(() => null) as (GeneratedDocument & { error?: string }) | null;
  if (!response.ok || !body?.downloadUrl) throw new Error(body?.error ?? `Document generation failed (${response.status})`); return body;
}
export function documentMessage(file: GeneratedDocument) { const size = file.size < 1024 * 1024 ? `${Math.ceil(file.size / 1024)} KB` : `${(file.size / 1024 / 1024).toFixed(1)} MB`; return `Your ${file.format.toUpperCase()} file is ready (${size}).\n\n[Download ${file.filename}](${file.downloadUrl})`; }
