export const ACCEPTED_TEXT_EXTENSIONS = ['txt', 'md', 'csv', 'json', 'xml', 'yaml', 'yml', 'log', 'env', 'js', 'jsx', 'ts', 'tsx', 'html', 'css', 'py', 'java', 'c', 'cpp', 'h', 'hpp', 'cs', 'go', 'rs', 'rb', 'php', 'sql', 'sh', 'ps1'] as const;
export const ACCEPTED_IMAGE_EXTENSIONS = ['png', 'jpg', 'jpeg', 'webp', 'gif'] as const;
export const ACCEPTED_DOCUMENT_EXTENSIONS = ['pdf', 'docx', 'xlsx', 'xls'] as const;
export const ACCEPTED_ATTACHMENT_EXTENSIONS = [...ACCEPTED_TEXT_EXTENSIONS, ...ACCEPTED_IMAGE_EXTENSIONS, ...ACCEPTED_DOCUMENT_EXTENSIONS] as const;

const IMAGE_MIME_TYPES = new Set(['image/png', 'image/jpeg', 'image/webp', 'image/gif']);
const TEXT_MIME_TYPES = new Set(['application/json', 'application/ld+json', 'application/javascript', 'application/xml', 'application/x-yaml']);

export interface ImageAttachment { name: string; type: string; dataUrl: string; }
export interface LocalAttachment { id: string; name: string; size: number; type: string; kind: 'text' | 'image'; content: string; }
export interface FileChunk { fileName: string; index: number; text: string; score: number; }
export function validateLocalFile(file: { name: string; type: string; size: number }) {
  const extension = file.name.split('.').pop()?.toLowerCase() ?? '';
  if (file.size <= 0) return { ok: false as const, error: 'The file is empty' };
  const isDocument = ACCEPTED_DOCUMENT_EXTENSIONS.includes(extension as (typeof ACCEPTED_DOCUMENT_EXTENSIONS)[number]);
  const maxBytes = isDocument ? 10 * 1024 * 1024 : 2 * 1024 * 1024;
  if (file.size > maxBytes) return { ok: false as const, error: `File exceeds the ${isDocument ? 10 : 2} MB limit` };
  if (isDocument) return { ok: true as const, extension, kind: 'document' as const };
  const isImageExtension = ACCEPTED_IMAGE_EXTENSIONS.includes(extension as (typeof ACCEPTED_IMAGE_EXTENSIONS)[number]);
  const isImageMime = IMAGE_MIME_TYPES.has(file.type);
  if (isImageExtension || isImageMime) {
    if (!isImageExtension || !isImageMime) return { ok: false as const, error: 'Image extension and file type do not match' };
    return { ok: true as const, extension, kind: 'image' as const };
  }
  const isTextExtension = ACCEPTED_TEXT_EXTENSIONS.includes(extension as (typeof ACCEPTED_TEXT_EXTENSIONS)[number]);
  const isTextMime = !file.type || file.type.startsWith('text/') || TEXT_MIME_TYPES.has(file.type);
  if (!isTextExtension || !isTextMime) return { ok: false as const, error: 'Supported files: PNG, JPG, WEBP, GIF, text, code, CSV, JSON, XML, and Markdown' };
  return { ok: true as const, extension, kind: 'text' as const };
}
export function isProbablyBinaryText(content: string): boolean {
  if (!content) return false;
  const sample = content.slice(0, 8192);
  let suspicious = 0;
  for (const character of sample) {
    const code = character.charCodeAt(0);
    if (character === '\uFFFD' || code === 0 || (code < 32 && code !== 9 && code !== 10 && code !== 13)) suspicious += 1;
  }
  return suspicious / sample.length > 0.005;
}
export function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => typeof reader.result === 'string' ? resolve(reader.result) : reject(new Error('Invalid image data'));
    reader.onerror = () => reject(reader.error ?? new Error('Could not read image'));
    reader.readAsDataURL(file);
  });
}
export function chunkText(text: string, size = 3200, overlap = 320): string[] {
  const clean = text.replace(/\0/g, '').trim();
  if (!clean) return [];
  const chunks: string[] = [];
  for (let start = 0; start < clean.length; start += size - overlap) { const end = Math.min(start + size, clean.length); chunks.push(clean.slice(start, end)); if (end === clean.length) break; }
  return chunks;
}
function terms(query: string) { return [...new Set(query.toLowerCase().match(/[a-z0-9\u0600-\u06ff]{3,}/g) ?? [])]; }
export function retrieveRelevantChunks(query: string, files: LocalAttachment[], limit = 5): FileChunk[] {
  const queryTerms = terms(query);
  const chunks = files.filter((file) => file.kind === 'text').flatMap((file) => chunkText(file.content).map((text, index) => ({ fileName: file.name, index, text, score: queryTerms.reduce((score, term) => score + (text.toLowerCase().includes(term) ? 1 : 0), 0) })));
  const ranked = chunks.filter((chunk) => chunk.score > 0).sort((a, b) => b.score - a.score || a.index - b.index).slice(0, limit);
  return ranked.length ? ranked : chunks.slice(0, Math.min(limit, chunks.length));
}
export function buildFileContext(query: string, files: LocalAttachment[]): string {
  const chunks = retrieveRelevantChunks(query, files);
  return chunks.map((chunk) => `\n\n--- File: ${chunk.fileName}; relevant section ${chunk.index + 1} ---\n${chunk.text}`).join('');
}
