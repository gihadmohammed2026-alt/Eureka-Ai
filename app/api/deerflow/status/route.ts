export const runtime = 'nodejs';

function deerFlowUrl() {
  return (process.env.DEERFLOW_API_URL || 'http://127.0.0.1:2026').replace(/\/$/, '');
}

export async function GET() {
  const baseUrl = deerFlowUrl();
  try {
    const response = await fetch(`${baseUrl}/api/models`, {
      headers: { Accept: 'application/json' },
      cache: 'no-store',
      signal: AbortSignal.timeout(5000),
    });
    if (!response.ok) throw new Error(`DeerFlow returned ${response.status}`);
    const data = await response.json() as { models?: unknown[] };
    return Response.json({ connected: true, modelCount: data.models?.length ?? 0 });
  } catch (error) {
    return Response.json({
      connected: false,
      error: error instanceof Error ? error.message : 'DeerFlow is unavailable',
    });
  }
}
