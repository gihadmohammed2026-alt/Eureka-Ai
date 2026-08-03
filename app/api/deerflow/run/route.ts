import { z } from 'zod';

export const runtime = 'nodejs';

const requestSchema = z.object({
  prompt: z.string().min(1).max(100_000),
  threadId: z.string().max(200).optional(),
  modelName: z.string().max(200).optional(),
});

function deerFlowUrl() {
  return (process.env.DEERFLOW_API_URL || 'http://127.0.0.1:2026').replace(/\/$/, '');
}

type ApiPrefix = '/api/langgraph' | '/api';

async function createThread(baseUrl: string) {
  for (const apiPrefix of ['/api/langgraph', '/api'] as const) {
    const response = await fetch(`${baseUrl}${apiPrefix}/threads`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ metadata: { client: 'eureka-ai' } }),
    });
    if (response.status === 404 && apiPrefix === '/api/langgraph') continue;
    if (!response.ok) throw new Error(`Could not create DeerFlow thread (${response.status})`);
    const data = await response.json() as { thread_id?: string };
    if (!data.thread_id) throw new Error('DeerFlow did not return a thread id');
    return { threadId: data.thread_id, apiPrefix };
  }
  throw new Error('DeerFlow thread API is unavailable');
}

async function startRun(baseUrl: string, apiPrefix: ApiPrefix, threadId: string, body: string) {
  return fetch(`${baseUrl}${apiPrefix}/threads/${encodeURIComponent(threadId)}/runs/stream`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'text/event-stream' },
    body,
  });
}

export async function POST(request: Request) {
  const parsed = requestSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: 'Invalid agent request' }, { status: 400 });

  const baseUrl = deerFlowUrl();
  try {
    const created = parsed.data.threadId
      ? { threadId: parsed.data.threadId, apiPrefix: '/api/langgraph' as ApiPrefix }
      : await createThread(baseUrl);
    const { threadId } = created;
    const runBody = JSON.stringify({
      input: { messages: [{ role: 'user', content: parsed.data.prompt }] },
      config: {
        recursion_limit: 100,
        configurable: {
          ...(parsed.data.modelName ? { model_name: parsed.data.modelName } : {}),
          thinking_enabled: true,
          is_plan_mode: true,
        },
      },
      stream_mode: ['values', 'messages-tuple', 'custom', 'updates'],
    });
    let response = await startRun(baseUrl, created.apiPrefix, threadId, runBody);
    if (response.status === 404 && created.apiPrefix === '/api/langgraph') {
      response = await startRun(baseUrl, '/api', threadId, runBody);
    }

    if (!response.ok || !response.body) {
      const detail = await response.text().catch(() => '');
      return Response.json({ error: detail || `DeerFlow run failed (${response.status})` }, { status: response.status || 502 });
    }

    return new Response(response.body, {
      headers: {
        'Content-Type': 'text/event-stream; charset=utf-8',
        'Cache-Control': 'no-cache, no-transform',
        'X-Accel-Buffering': 'no',
        'X-DeerFlow-Thread-Id': threadId,
      },
    });
  } catch (error) {
    return Response.json({
      error: error instanceof Error ? error.message : 'DeerFlow is unavailable',
    }, { status: 503 });
  }
}
