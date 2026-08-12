import { spawn } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { z } from 'zod';

export const runtime = 'nodejs';
const schema = z.object({ prompt: z.string().min(3).max(120_000), format: z.enum(['pdf', 'docx', 'xlsx', 'pptx', 'csv', 'txt', 'md', 'html', 'json']) });
const MODEL = process.env.OPENROUTER_DOCUMENT_MODEL ?? process.env.OPENROUTER_CHAT_MODEL ?? 'openrouter/auto';

function cleanup() {
  const dir = path.join(os.tmpdir(), 'reeka-generated-files'); if (!fs.existsSync(dir)) return;
  const cutoff = Date.now() - 24 * 60 * 60 * 1000;
  for (const name of fs.readdirSync(dir)) { const file = path.join(dir, name); try { if (fs.statSync(file).mtimeMs < cutoff) fs.unlinkSync(file); } catch {} }
}
function filename(prompt: string, format: string) { const base = prompt.replace(/\b(?:create|generate|make|prepare|file|document|pdf|word|docx|excel|xlsx|powerpoint|pptx)\b/gi, '').replace(/[^a-z0-9\u0600-\u06ff]+/gi, '-').replace(/^-+|-+$/g, '').slice(0, 52); return `${base || 'reeka-document'}.${format}`; }

function runWorker(worker: string, payload: string) {
  return new Promise<string>((resolve, reject) => {
    const child = spawn(process.execPath, ['--max-old-space-size=192', worker], { env: { ...process.env, NODE_OPTIONS: '--dns-result-order=ipv4first' }, stdio: ['pipe', 'pipe', 'pipe'] });
    let stdout = ''; let stderr = ''; const timer = setTimeout(() => { child.kill(); reject(new Error('Document generation timed out')); }, 60_000);
    child.stdout.setEncoding('utf8'); child.stderr.setEncoding('utf8'); child.stdout.on('data', (chunk) => { stdout += chunk; }); child.stderr.on('data', (chunk) => { stderr += chunk; });
    child.on('error', (error) => { clearTimeout(timer); reject(error); }); child.on('close', (code) => { clearTimeout(timer); code === 0 ? resolve(stdout) : reject(new Error(stderr || `Document worker stopped (${code})`)); });
    child.stdin.end(payload);
  });
}

async function generateContent(prompt: string, format: string, apiKey: string) {
  const structured = ['xlsx', 'csv'].includes(format) ? 'For spreadsheet formats, include a clear Markdown table with useful column headers and rows.' : format === 'pptx' ? 'Use one level-1 or level-2 Markdown heading per slide, followed by concise slide content.' : '';
  const response = await fetch('https://openrouter.ai/api/v1/chat/completions', { method: 'POST', headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json', 'HTTP-Referer': process.env.NEXT_PUBLIC_APP_URL ?? 'http://localhost:3000', 'X-OpenRouter-Title': 'Reeka AI' }, body: JSON.stringify({ model: MODEL, messages: [
    { role: 'system', content: `Create the complete content for the requested file. Use the user's language. Return only clean Markdown content with a title and appropriate sections. ${structured}` },
    { role: 'user', content: prompt },
  ], temperature: 0.35, max_tokens: 6000, ...(MODEL === 'openrouter/auto' ? { plugins: [{ id: 'auto-router', cost_quality_tradeoff: 2 }] } : {}) }) });
  const body = await response.json().catch(() => null) as { error?: { message?: string }; model?: string; choices?: Array<{ message?: { content?: string } }> } | null;
  const content = body?.choices?.[0]?.message?.content;
  if (!response.ok || !content) throw new Error(body?.error?.message ?? `OpenRouter failed (${response.status})`);
  return { content, model: body?.model ?? MODEL };
}

export async function POST(request: Request) {
  const apiKey = process.env.OPENROUTER_API_KEY; if (!apiKey) return Response.json({ error: 'OpenRouter is not configured' }, { status: 503 });
  const parsed = schema.safeParse(await request.json().catch(() => null)); if (!parsed.success) return Response.json({ error: 'Invalid document request' }, { status: 400 });
  try {
    cleanup(); const generated = await generateContent(parsed.data.prompt, parsed.data.format, apiKey); const id = crypto.randomUUID();
    const worker = path.join(process.cwd(), 'scripts', 'document-worker.cjs'); const fontPath = path.join(process.cwd(), 'public', 'fonts', 'NotoSansArabic-Regular.ttf');
    const payload = JSON.stringify({ id, format: parsed.data.format, content: generated.content, filename: filename(parsed.data.prompt, parsed.data.format), fontPath });
    const stdout = await runWorker(worker, payload);
    const file = JSON.parse(stdout) as { filename: string; mimeType: string; size: number };
    return Response.json({ id, filename: file.filename, format: parsed.data.format, mimeType: file.mimeType, size: file.size, downloadUrl: `/api/files/generated/${id}`, model: generated.model });
  } catch (error) { console.error('Document generation failed', error); return Response.json({ error: error instanceof Error ? error.message : 'Could not generate the file' }, { status: 502 }); }
}
