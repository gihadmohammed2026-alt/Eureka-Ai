'use client';

export type ClientDocumentFormat = 'word' | 'pdf';

const CREATE_REQUEST = /(?:\b(?:create|generate|make|write|prepare|produce)\b|اعمل|تعمل|أنشئ|انشئ|تنشئ|جهز|تجهز|حضّر|اكتب|تكتب|تسوي)/i;
const WORD_REQUEST = /(?:\b(?:word|docx)\b|ملف\s+و?ورد|و?ورد)/i;
const PDF_REQUEST = /(?:\bpdf\b|بي\s*دي\s*اف|ملف\s+pdf)/i;
const CAPABILITY_QUESTION = /(?:\bcan\s+you\b|\bare\s+you\s+able\b|هل\s+تستطيع|هل\s+تقدر|تقدر|ممكن)/i;

export function requestedDocumentFormat(text: string): ClientDocumentFormat | null {
  if (!CREATE_REQUEST.test(text)) return null;
  if (PDF_REQUEST.test(text)) return 'pdf';
  if (WORD_REQUEST.test(text)) return 'word';
  return null;
}

export function isDocumentCapabilityQuestion(text: string): boolean {
  return CAPABILITY_QUESTION.test(text);
}

function escapeHtml(value: string): string {
  return value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

function contentHtml(markdown: string): string {
  return markdown.split('\n').map((raw) => {
    const line = raw.trim();
    if (!line) return '<div class="space"></div>';
    const heading = line.match(/^(#{1,3})\s+(.+)$/);
    if (heading) return `<h${heading[1].length}>${escapeHtml(heading[2])}</h${heading[1].length}>`;
    const bullet = line.match(/^[-*]\s+(.+)$/);
    if (bullet) return `<div class="bullet">&#8226;&nbsp; ${escapeHtml(bullet[1])}</div>`;
    return `<p>${escapeHtml(line).replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')}</p>`;
  }).join('');
}

function documentHtml(content: string): string {
  const rtl = /[\u0600-\u06ff]/.test(content);
  return `<!doctype html><html dir="${rtl ? 'rtl' : 'ltr'}"><head><meta charset="utf-8"><style>@page{size:A4;margin:20mm}body{font-family:Arial,"Noto Sans Arabic",sans-serif;color:#171717;font-size:12pt;line-height:1.65}h1{font-size:22pt}h2{font-size:17pt}h3{font-size:14pt}p{margin:0 0 10pt}.bullet{margin:0 18pt 7pt}.space{height:7pt}</style></head><body>${contentHtml(content)}</body></html>`;
}

function filename(content: string, extension: string): string {
  const firstLine = content.split('\n').find((line) => line.trim()) ?? 'reeka-document';
  const slug = firstLine.replace(/^#+\s*/, '').replace(/[^a-z0-9\u0600-\u06ff]+/gi, '-').replace(/^-+|-+$/g, '').slice(0, 48);
  return `${slug || 'reeka-document'}.${extension}`;
}

export function downloadWord(content: string): void {
  const blob = new Blob(['\ufeff', documentHtml(content)], { type: 'application/msword;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename(content, 'doc');
  anchor.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function preparePdfFrame(): HTMLIFrameElement {
  const frame = document.createElement('iframe');
  frame.setAttribute('aria-hidden', 'true');
  frame.style.position = 'fixed';
  frame.style.width = '1px';
  frame.style.height = '1px';
  frame.style.right = '0';
  frame.style.bottom = '0';
  frame.style.border = '0';
  frame.style.opacity = '0';
  frame.style.pointerEvents = 'none';
  document.body.appendChild(frame);
  return frame;
}

export function discardPdfFrame(frame?: HTMLIFrameElement | null): void {
  frame?.remove();
}

export function printPdf(content: string, preparedFrame?: HTMLIFrameElement | null): void {
  const frame = preparedFrame?.isConnected ? preparedFrame : preparePdfFrame();
  const printWindow = frame.contentWindow;
  const printDocument = frame.contentDocument;
  if (!printWindow || !printDocument) {
    frame.remove();
    throw new Error('Could not prepare the PDF.');
  }
  printDocument.open();
  printDocument.write(documentHtml(content));
  printDocument.close();
  printWindow.onafterprint = () => frame.remove();
  window.setTimeout(() => {
    printWindow.focus();
    printWindow.print();
  }, 250);
}
