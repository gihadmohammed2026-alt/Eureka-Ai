import { z } from 'zod';

export const runtime = 'nodejs';

const schema = z.object({ content: z.string().min(1).max(120_000), format: z.enum(['pdf', 'docx']) });

export async function POST(request: Request) {
  const serviceUrl = process.env.DOCUMENT_SERVICE_URL?.replace(/\/$/, '');
  const serviceToken = process.env.DOCUMENT_SERVICE_TOKEN;
  if (!serviceUrl || !serviceToken) {
    return Response.json({ error: 'Document service is not configured.' }, { status: 503 });
  }
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: 'Invalid document request.' }, { status: 400 });

  try {
    const response = await fetch(`${serviceUrl}/generate`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${serviceToken}`, 'Content-Type': 'application/json' },
      body: JSON.stringify(parsed.data),
      signal: AbortSignal.timeout(45_000),
    });
    if (!response.ok) {
      const details = await response.json().catch(() => null) as { error?: string } | null;
      return Response.json({ error: details?.error || `Document service failed (${response.status}).` }, { status: 502 });
    }
    const body = await response.arrayBuffer();
    const contentType = response.headers.get('content-type') || 'application/octet-stream';
    const disposition = response.headers.get('content-disposition') || `attachment; filename="reeka-document.${parsed.data.format}"`;
    return new Response(body, { headers: { 'Content-Type': contentType, 'Content-Disposition': disposition, 'Cache-Control': 'no-store' } });
  } catch (error) {
    console.error('Document service unavailable', error);
    return Response.json({ error: 'Document service is unavailable.' }, { status: 502 });
  }
}
