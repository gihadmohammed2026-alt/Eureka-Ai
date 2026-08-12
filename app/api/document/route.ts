import fs from 'node:fs';
import path from 'node:path';
import PDFDocument from 'pdfkit';
import { Document, HeadingLevel, Packer, Paragraph, TextRun } from 'docx';
import bidiFactory from 'bidi-js';
import { ArabicShaper } from 'arabic-persian-reshaper';
import { z } from 'zod';

export const runtime = 'nodejs';

const schema = z.object({ prompt: z.string().min(3).max(100_000), format: z.enum(['pdf', 'docx']) });
const MODEL = process.env.OPENROUTER_DOCUMENT_MODEL ?? process.env.OPENROUTER_CHAT_MODEL ?? 'openrouter/auto';
const bidi = bidiFactory();

function cleanMarkdown(text: string) { return text.replace(/```\w*\n?/g, '').replace(/```/g, '').trim(); }

function visualRtlText(text: string) {
  if (!/[\u0600-\u06ff]/.test(text)) return text;
  const shaped = ArabicShaper.convertArabic(text);
  const levels = bidi.getEmbeddingLevels(shaped, 'rtl');
  const characters = shaped.split('');
  for (const [index, replacement] of bidi.getMirroredCharactersMap(shaped, levels)) characters[index] = replacement;
  for (const [start, end] of bidi.getReorderSegments(shaped, levels)) {
    for (let left = start, right = end; left < right; left += 1, right -= 1) {
      [characters[left], characters[right]] = [characters[right], characters[left]];
    }
  }
  return characters.join('');
}
function filenameFrom(prompt: string, extension: string) {
  const title = prompt.replace(/\b(?:create|generate|make|word|docx|pdf|document|file)\b/gi, '').replace(/[^a-z0-9\u0600-\u06ff]+/gi, '-').replace(/^-+|-+$/g, '').slice(0, 55);
  return `${title || 'reeka-document'}.${extension}`;
}

async function createContent(prompt: string, apiKey: string) {
  const response = await fetch('https://openrouter.ai/api/v1/chat/completions', {
    method: 'POST',
    headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json', 'HTTP-Referer': process.env.NEXT_PUBLIC_APP_URL ?? 'http://localhost:3000', 'X-OpenRouter-Title': 'Reeka AI' },
    body: JSON.stringify({ model: MODEL, messages: [
      { role: 'system', content: 'Create the complete content for the requested professional document. Use the user language. Return only the document content in clean Markdown with a title and clear sections. Do not discuss how to create or download the file.' },
      { role: 'user', content: prompt },
    ], temperature: 0.35, max_tokens: 6000, ...(MODEL === 'openrouter/auto' ? { plugins: [{ id: 'auto-router', cost_quality_tradeoff: 2 }] } : {}) }),
  });
  const body = await response.json().catch(() => null) as { error?: { message?: string }; model?: string; choices?: Array<{ message?: { content?: string } }> } | null;
  const content = body?.choices?.[0]?.message?.content;
  if (!response.ok || !content) throw new Error(body?.error?.message ?? `OpenRouter document request failed (${response.status})`);
  return { content: cleanMarkdown(content), model: body?.model ?? MODEL };
}

function wordParagraphs(markdown: string) {
  return markdown.split('\n').map((line) => line.trim()).filter(Boolean).map((line) => {
    const heading = line.match(/^(#{1,3})\s+(.+)$/);
    if (heading) return new Paragraph({ text: heading[2], heading: heading[1].length === 1 ? HeadingLevel.TITLE : heading[1].length === 2 ? HeadingLevel.HEADING_1 : HeadingLevel.HEADING_2, bidirectional: /[\u0600-\u06ff]/.test(heading[2]) });
    const list = line.match(/^[-*]\s+(.+)$/);
    const text = (list?.[1] ?? line).replace(/\*\*/g, '');
    return new Paragraph({ children: [new TextRun({ text, size: 24 })], bullet: list ? { level: 0 } : undefined, bidirectional: /[\u0600-\u06ff]/.test(text), spacing: { after: 140 } });
  });
}

async function makeDocx(content: string) {
  return Buffer.from(await Packer.toBuffer(new Document({ sections: [{ properties: {}, children: wordParagraphs(content) }] })));
}

function makePdf(content: string) {
  return new Promise<Buffer>((resolve, reject) => {
    const font = path.join(process.cwd(), 'public', 'fonts', 'NotoSansArabic-Regular.ttf');
    const doc = new PDFDocument({ size: 'A4', font, margins: { top: 54, bottom: 54, left: 54, right: 54 }, info: { Title: 'Reeka AI Document', Creator: 'Reeka AI' } });
    const chunks: Buffer[] = [];
    doc.on('data', (chunk) => chunks.push(Buffer.from(chunk)));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);
    if (!fs.existsSync(font)) throw new Error('The bundled PDF font is missing');
    for (const raw of content.split('\n')) {
      const line = raw.trim();
      if (!line) { doc.moveDown(0.5); continue; }
      const heading = line.match(/^(#{1,3})\s+(.+)$/);
      const text = (heading?.[2] ?? line).replace(/\*\*/g, '').replace(/^[-*]\s+/, '• ');
      const rtl = /[\u0600-\u06ff]/.test(text);
      doc.fontSize(heading ? (heading[1].length === 1 ? 20 : 15) : 11).text(rtl ? visualRtlText(text) : text, { align: rtl ? 'right' : 'left', lineGap: 4 });
      doc.moveDown(heading ? 0.55 : 0.25);
    }
    doc.end();
  });
}

export async function POST(request: Request) {
  const apiKey = process.env.OPENROUTER_API_KEY;
  if (!apiKey) return Response.json({ error: 'OpenRouter is not configured' }, { status: 503 });
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: 'Invalid document request' }, { status: 400 });
  try {
    const result = await createContent(parsed.data.prompt, apiKey);
    const buffer = parsed.data.format === 'pdf' ? await makePdf(result.content) : await makeDocx(result.content);
    const mimeType = parsed.data.format === 'pdf' ? 'application/pdf' : 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
    return Response.json({ filename: filenameFrom(parsed.data.prompt, parsed.data.format), format: parsed.data.format, mimeType, dataUrl: `data:${mimeType};base64,${buffer.toString('base64')}`, size: buffer.length, model: result.model });
  } catch (error) {
    console.error('Document generation failed', error);
    return Response.json({ error: error instanceof Error ? error.message : 'Could not generate the document' }, { status: 502 });
  }
}
