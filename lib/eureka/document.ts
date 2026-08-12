export type DocumentFormat = 'pdf' | 'docx';

const PDF_REQUEST = /(?:\bpdf\b|بي\s*دي\s*اف|ملف\s+pdf)/i;
const WORD_REQUEST = /(?:\b(?:word|docx)\b|ملف\s+وورد)/i;
const CREATE_REQUEST = /(?:\b(?:create|generate|make|write|prepare|build|produce|turn|convert)\b|اعمل|أنشئ|انشئ|جهز|حضّر|حول|حوّل|اكتب)/i;

export function requestedDocumentFormat(text: string): DocumentFormat | null {
  if (!CREATE_REQUEST.test(text)) return null;
  if (PDF_REQUEST.test(text)) return 'pdf';
  if (WORD_REQUEST.test(text)) return 'docx';
  return null;
}

export interface GeneratedDocument {
  filename: string;
  format: DocumentFormat;
  mimeType: string;
  dataUrl: string;
  size: number;
  model: string;
}

export async function generateDocument(prompt: string, format: DocumentFormat): Promise<GeneratedDocument> {
  const response = await fetch('/api/document', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ prompt, format }),
  });
  const body = await response.json().catch(() => null) as (GeneratedDocument & { error?: string }) | null;
  if (!response.ok || !body?.dataUrl) throw new Error(body?.error ?? `Document generation failed (${response.status})`);
  return body;
}

export function documentMessage(document: GeneratedDocument): string {
  return `Your ${document.format === 'pdf' ? 'PDF' : 'Word'} document is ready.\n\n[Download ${document.filename}](${document.dataUrl})`;
}
