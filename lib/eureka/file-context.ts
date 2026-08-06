export interface LocalAttachment { id: string; name: string; size: number; type: string; content: string; }
export interface FileChunk { fileName: string; index: number; text: string; score: number; }
export function validateLocalFile(file: { name: string; type: string; size: number }, maxBytes = 2 * 1024 * 1024) {
  const extension = file.name.split('.').pop()?.toLowerCase() ?? '';
  if (file.size <= 0) return { ok: false as const, error: 'The file is empty' };
  if (file.size > maxBytes) return { ok: false as const, error: 'File exceeds the 2 MB limit' };
  return { ok: true as const, extension };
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
  const chunks = files.flatMap((file) => chunkText(file.content).map((text, index) => ({ fileName: file.name, index, text, score: queryTerms.reduce((score, term) => score + (text.toLowerCase().includes(term) ? 1 : 0), 0) })));
  const ranked = chunks.filter((chunk) => chunk.score > 0).sort((a, b) => b.score - a.score || a.index - b.index).slice(0, limit);
  return ranked.length ? ranked : chunks.slice(0, Math.min(limit, chunks.length));
}
export function buildFileContext(query: string, files: LocalAttachment[]): string {
  if (!files.length) return '';
  const chunks = retrieveRelevantChunks(query, files);
  return chunks.map((chunk) => `\n\n--- ${chunk.fileName}, relevant section ${chunk.index + 1} ---\n${chunk.text}`).join('');
}
