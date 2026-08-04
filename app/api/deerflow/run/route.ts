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

async function createThread(baseUrl: string) {
  const response = await fetch(`${baseUrl}/api/langgraph/threads`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ metadata: { client: 'eureka-ai' } }),
  });
  if (!response.ok) throw new Error(`Could not create DeerFlow thread (${response.status})`);
  const data = await response.json() as { thread_id?: string };
  if (!data.thread_id) throw new Error('DeerFlow did not return a thread id');
  return data.thread_id;
}

export async function POST(request: Request) {
  const parsed = requestSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: 'Invalid agent request' }, { status: 400 });

  const baseUrl = deerFlowUrl();
  try {
    const threadId = parsed.data.threadId || await createThread(baseUrl);
    const response = await fetch(`${baseUrl}/api/langgraph/threads/${encodeURIComponent(threadId)}/runs/stream`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'text/event-stream' },
      body: JSON.stringify({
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
      }),
    });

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
