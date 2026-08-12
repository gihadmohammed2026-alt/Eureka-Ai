'use client';

import type { ClientDocumentFormat } from './client-document-export';
import type { DocumentAttachment } from './eureka/types';

export async function generateDocumentAttachment(content: string, format: ClientDocumentFormat): Promise<DocumentAttachment> {
  const response = await fetch('/api/document', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ content, format: format === 'word' ? 'docx' : 'pdf' }),
  });
  if (!response.ok) {
    const body = await response.json().catch(() => null) as { error?: string } | null;
    throw new Error(body?.error || 'Could not create the document.');
  }
  const blob = await response.blob();
  const disposition = response.headers.get('content-disposition') ?? '';
  const encodedName = disposition.match(/filename\*=UTF-8''([^;]+)/i)?.[1];
  const plainName = disposition.match(/filename="?([^";]+)"?/i)?.[1];
  const filename = encodedName ? decodeURIComponent(encodedName) : plainName || `reeka-document.${format === 'word' ? 'docx' : 'pdf'}`;
  return { filename, format, url: URL.createObjectURL(blob), size: blob.size };
}
