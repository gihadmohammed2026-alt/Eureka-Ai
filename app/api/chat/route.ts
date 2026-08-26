import { z } from 'zod';

export const runtime = 'nodejs';

const requestSchema = z.object({
  modelId: z.string().min(1).max(80),
  systemInstruction: z.string().max(12_000),
  prompt: z.string().min(1).max(200_000),
  context: z.array(z.object({
    role: z.enum(['user', 'assistant', 'system']),
    content: z.string().max(50_000),
  })).max(40),
});

const MODEL_MAP: Record<string, string> = {
  'gpt-4o': '~openai/gpt-latest',
  'gpt-4o-mini': '~openai/gpt-mini-latest',
  'claude-3-5-sonnet': '~anthropic/claude-sonnet-latest',
  'claude-3-haiku': '~anthropic/claude-haiku-latest',
  'gemini-1.5-flash': '~google/gemini-flash-latest',
  'gemini-1.5-pro': '~google/gemini-pro-latest',
  'deepseek-chat': 'deepseek/deepseek-chat',
  'deepseek-reasoner': 'deepseek/deepseek-r1',
  'qwen-max': 'qwen/qwen-max',
  'qwen-turbo': 'qwen/qwen-turbo',
  'mistral-large': 'mistralai/mistral-large',
  'mistral-small': 'mistralai/mistral-small',
  'codex-mini': '~openai/gpt-mini-latest',
  auto: 'google/gemini-2.5-flash',
};

const DISABLED_MODEL_IDS = new Set(['glm-5.2', 'glm-5.3']);
const MODEL_NOT_FOUND_FALLBACK = '~google/gemini-flash-latest';

export async function POST(request: Request) {
  const apiKey = process.env.OPENROUTER_API_KEY;
  if (!apiKey) {
    return Response.json({ error: 'OpenRouter is not configured' }, { status: 503 });
  }

  const parsed = requestSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return Response.json({ error: 'Invalid chat request' }, { status: 400 });
  }

  const { modelId, systemInstruction, prompt, context } = parsed.data;
  if (DISABLED_MODEL_IDS.has(modelId)) {
    return Response.json(
      { error: 'The selected GLM model is temporarily disabled. Choose another model and try again.' },
      { status: 400 }
    );
  }
  let model = MODEL_MAP[modelId] ?? MODEL_MAP.auto;
  const messages = [
    { role: 'system', content: systemInstruction },
    ...context,
    { role: 'user', content: prompt },
  ];

  const callOpenRouter = (requestedModel: string) => fetch('https://openrouter.ai/api/v1/chat/completions', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
      'HTTP-Referer': process.env.NEXT_PUBLIC_APP_URL ?? 'http://localhost:3000',
      'X-OpenRouter-Title': 'Reeka AI',
    },
    body: JSON.stringify({ model: requestedModel, messages, stream: true }),
  });

  let upstream: Response;
  try {
    upstream = await callOpenRouter(model);
    if (upstream.status === 404 && model !== MODEL_NOT_FOUND_FALLBACK) {
      model = MODEL_NOT_FOUND_FALLBACK;
      upstream = await callOpenRouter(model);
    }
    if (upstream.status === 402 && model !== 'openrouter/free') {
      model = 'openrouter/free';
      upstream = await callOpenRouter(model);
    }
  } catch {
    return Response.json(
      { error: 'Unable to connect to OpenRouter. Check your network and try again.' },
      { status: 502 }
    );
  }

  if (!upstream.ok || !upstream.body) {
    const details = await upstream.json().catch(() => null) as { error?: { message?: string } } | null;
    const responseStatus = upstream.status === 404 ? 502 : (upstream.status || 502);
    return Response.json(
      { error: details?.error?.message ?? `OpenRouter request failed (${upstream.status})` },
      { status: responseStatus }
    );
  }

  const encoder = new TextEncoder();
  const decoder = new TextDecoder();
  const reader = upstream.body.getReader();
  let buffer = '';

  const stream = new ReadableStream<Uint8Array>({
    async pull(controller) {
      while (true) {
        const { done, value } = await reader.read();
        if (done) {
          controller.close();
          return;
        }
        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split('\n');
        buffer = lines.pop() ?? '';
        for (const line of lines) {
          if (!line.startsWith('data: ')) continue;
          const payload = line.slice(6).trim();
          if (!payload || payload === '[DONE]') continue;
          try {
            const chunk = JSON.parse(payload) as {
              error?: { message?: string };
              choices?: Array<{ delta?: { content?: string } }>;
            };
            if (chunk.error) {
              controller.error(new Error(chunk.error.message ?? 'OpenRouter stream failed'));
              return;
            }
            const content = chunk.choices?.[0]?.delta?.content;
            if (content) {
              controller.enqueue(encoder.encode(content));
              return;
            }
          } catch {
            // Ignore non-JSON keep-alive events.
          }
        }
      }
    },
    cancel() {
      reader.cancel();
    },
  });

  return new Response(stream, {
    headers: {
      'Content-Type': 'text/plain; charset=utf-8',
      'Cache-Control': 'no-cache, no-transform',
      'X-Reeka-Model': model,
    },
  });
}
