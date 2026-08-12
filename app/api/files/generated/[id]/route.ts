import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

export const runtime = 'nodejs';

export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  if (!/^[a-f0-9-]{36}$/.test(id)) return Response.json({ error: 'Invalid file link' }, { status: 400 });
  const dir = path.join(os.tmpdir(), 'reeka-generated-files'); const metadataPath = path.join(dir, `${id}.json`);
  if (!fs.existsSync(metadataPath)) return Response.json({ error: 'This generated file has expired' }, { status: 404 });
  try {
    const metadata = JSON.parse(fs.readFileSync(metadataPath, 'utf8')) as { filename: string; mimeType: string; path: string; createdAt: number };
    if (Date.now() - metadata.createdAt > 24 * 60 * 60 * 1000 || !metadata.path.startsWith(dir) || !fs.existsSync(metadata.path)) return Response.json({ error: 'This generated file has expired' }, { status: 404 });
    return new Response(fs.readFileSync(metadata.path), { headers: { 'Content-Type': metadata.mimeType, 'Content-Disposition': `attachment; filename*=UTF-8''${encodeURIComponent(metadata.filename)}`, 'Cache-Control': 'private, max-age=3600' } });
  } catch { return Response.json({ error: 'Could not read the generated file' }, { status: 500 }); }
}
