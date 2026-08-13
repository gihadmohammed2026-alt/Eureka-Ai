'use client';

import JSZip from 'jszip';

export type ClientDocumentFormat = 'word' | 'pdf';

const CREATE_REQUEST = /(?:\b(?:create|generate|make|write|prepare|produce|export|download)\b|اعمل|اعملي|أنشئ|انشئ|جهز|حضّر|اكتب|صدر|نزّل)/i;
const WORD_REQUEST = /(?:\b(?:word|docx)\b|ملف\s+وورد|وورد)/i;
const PDF_REQUEST = /(?:\bpdf\b|بي\s*دي\s*اف|ملف\s+pdf)/i;

export function requestedDocumentFormat(text: string): ClientDocumentFormat | null {
  if (!CREATE_REQUEST.test(text)) return null;
  if (PDF_REQUEST.test(text)) return 'pdf';
  if (WORD_REQUEST.test(text)) return 'word';
  return null;
}


function safeFilename(content: string, extension: string): string {
  const firstLine = content.split('\n').find((line) => line.trim()) ?? 'reeka-document';
  const slug = firstLine.replace(/^#+\s*/, '').replace(/[*_`]/g, '').replace(/[^a-z0-9\u0600-\u06ff]+/gi, '-').replace(/^-+|-+$/g, '').slice(0, 60);
  return `${slug || 'reeka-document'}.${extension}`;
}

function saveBlob(blob: Blob, name: string): void {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = name;
  anchor.style.display = 'none';
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

function xml(value: string): string {
  return value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

function plainMarkdown(value: string): string {
  return value.replace(/^#{1,6}\s+/, '').replace(/^[-*]\s+/, '• ').replace(/\*\*(.+?)\*\*/g, '$1').replace(/`(.+?)`/g, '$1');
}

export async function downloadWord(content: string): Promise<void> {
  if (!content.trim()) throw new Error('There is no document content to export.');
  const rtl = /[\u0600-\u06ff]/.test(content);
  const paragraphs = content.split(/\r?\n/).map((raw) => {
    const text = plainMarkdown(raw.trim());
    const heading = /^(#{1,3})\s+/.exec(raw.trim());
    const size = heading ? String(34 - heading[1].length * 4) : '24';
    if (!text) return '<w:p/>';
    return `<w:p><w:pPr>${rtl ? '<w:bidi/>' : ''}<w:spacing w:after="140" w:line="360" w:lineRule="auto"/></w:pPr><w:r><w:rPr><w:sz w:val="${size}"/><w:szCs w:val="${size}"/>${heading ? '<w:b/>' : ''}${rtl ? '<w:rtl/>' : ''}</w:rPr><w:t xml:space="preserve">${xml(text)}</w:t></w:r></w:p>`;
  }).join('');

  const zip = new JSZip();
  zip.file('[Content_Types].xml', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/><Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/></Types>`);
  zip.folder('_rels')?.file('.rels', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>`);
  const word = zip.folder('word');
  word?.file('styles.xml', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:styles xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:docDefaults><w:rPrDefault><w:rPr><w:rFonts w:ascii="Arial" w:hAnsi="Arial" w:cs="Arial"/><w:lang w:val="en-US" w:bidi="ar-SA"/></w:rPr></w:rPrDefault></w:docDefaults></w:styles>`);
  word?.file('document.xml', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>${paragraphs}<w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1134" w:right="1134" w:bottom="1134" w:left="1134"/></w:sectPr></w:body></w:document>`);
  const blob = await zip.generateAsync({ type: 'blob', mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', compression: 'DEFLATE' });
  saveBlob(blob, safeFilename(content, 'docx'));
}

function wrapLine(context: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
  const words = text.split(/\s+/).filter(Boolean);
  if (!words.length) return [''];
  const lines: string[] = [];
  let line = words[0];
  for (const word of words.slice(1)) {
    const candidate = `${line} ${word}`;
    if (context.measureText(candidate).width <= maxWidth) line = candidate;
    else { lines.push(line); line = word; }
  }
  lines.push(line);
  return lines;
}

function jpegBytes(dataUrl: string): Uint8Array {
  const binary = atob(dataUrl.split(',')[1]);
  return Uint8Array.from(binary, (character) => character.charCodeAt(0));
}

function buildPdf(images: Uint8Array[], pixelWidth: number, pixelHeight: number): Blob {
  const encoder = new TextEncoder();
  const chunks: Uint8Array[] = [];
  const offsets: number[] = [0];
  let length = 0;
  const append = (value: string | Uint8Array) => { const bytes = typeof value === 'string' ? encoder.encode(value) : value; chunks.push(bytes); length += bytes.length; };
  append('%PDF-1.4\n%\xE2\xE3\xCF\xD3\n');
  const object = (id: number, parts: Array<string | Uint8Array>) => { offsets[id] = length; append(`${id} 0 obj\n`); parts.forEach(append); append('\nendobj\n'); };
  const kids = images.map((_, index) => `${3 + index * 3} 0 R`).join(' ');
  object(1, ['<< /Type /Catalog /Pages 2 0 R >>']);
  object(2, [`<< /Type /Pages /Count ${images.length} /Kids [${kids}] >>`]);
  images.forEach((image, index) => {
    const page = 3 + index * 3; const imageObject = page + 1; const contentObject = page + 2;
    object(page, [`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /XObject << /Im0 ${imageObject} 0 R >> >> /Contents ${contentObject} 0 R >>`]);
    object(imageObject, [`<< /Type /XObject /Subtype /Image /Width ${pixelWidth} /Height ${pixelHeight} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${image.length} >>\nstream\n`, image, '\nendstream']);
    const stream = 'q\n595 0 0 842 0 0 cm\n/Im0 Do\nQ';
    object(contentObject, [`<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`]);
  });
  const xref = length;
  append(`xref\n0 ${offsets.length}\n0000000000 65535 f \n`);
  for (let id = 1; id < offsets.length; id += 1) append(`${String(offsets[id]).padStart(10, '0')} 00000 n \n`);
  append(`trailer\n<< /Size ${offsets.length} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`);
  return new Blob(chunks, { type: 'application/pdf' });
}

export async function downloadPdf(content: string): Promise<void> {
  if (!content.trim()) throw new Error('There is no document content to export.');
  await document.fonts?.ready;
  const width = 1240; const height = 1754; const margin = 100; const bottom = height - margin;
  const rtl = /[\u0600-\u06ff]/.test(content);
  const pages: HTMLCanvasElement[] = [];
  let canvas!: HTMLCanvasElement; let context!: CanvasRenderingContext2D; let y = margin;
  const newPage = () => { canvas = document.createElement('canvas'); canvas.width = width; canvas.height = height; context = canvas.getContext('2d')!; context.fillStyle = '#ffffff'; context.fillRect(0, 0, width, height); context.fillStyle = '#171717'; context.textBaseline = 'top'; context.direction = rtl ? 'rtl' : 'ltr'; y = margin; pages.push(canvas); };
  newPage();
  for (const raw of content.split(/\r?\n/)) {
    const trimmed = raw.trim();
    if (!trimmed) { y += 26; continue; }
    const heading = /^(#{1,3})\s+/.exec(trimmed);
    const size = heading ? 42 - heading[1].length * 5 : 25;
    const bold = Boolean(heading || /^\*\*.+\*\*$/.test(trimmed));
    context.font = `${bold ? '700' : '400'} ${size}px Arial, "Noto Sans Arabic", sans-serif`;
    const text = plainMarkdown(trimmed);
    const lines = wrapLine(context, text, width - margin * 2);
    const lineHeight = Math.round(size * 1.55);
    for (const line of lines) {
      if (y + lineHeight > bottom) { newPage(); context.font = `${bold ? '700' : '400'} ${size}px Arial, "Noto Sans Arabic", sans-serif`; }
      context.textAlign = rtl ? 'right' : 'left';
      context.fillText(line, rtl ? width - margin : margin, y);
      y += lineHeight;
    }
    y += heading ? 18 : 8;
  }
  const images = pages.map((page) => jpegBytes(page.toDataURL('image/jpeg', 0.92)));
  saveBlob(buildPdf(images, width, height), safeFilename(content, 'pdf'));
}

// Kept for existing message actions; this now downloads a PDF instead of opening Print.
export async function printPdf(content: string, _preparedFrame?: unknown): Promise<void> {
  return downloadPdf(content);
}
