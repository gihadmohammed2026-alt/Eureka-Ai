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
  images: z.array(z.object({
    name: z.string().min(1).max(255),
    type: z.enum(['image/png', 'image/jpeg', 'image/webp', 'image/gif']),
    dataUrl: z.string().max(3_000_000).refine(
      (value) => /^data:image\/(png|jpeg|webp|gif);base64,[a-z0-9+/=\s]+$/i.test(value),
      'Invalid image data'
    ),
  })).max(4).optional().default([]),
  imageConsent: z.boolean().optional().default(false),
});

const MODEL_MAP: Record<string, string> = {
  'gpt-4o': 'openai/gpt-4o',
  'gpt-4o-mini': 'openai/gpt-4o-mini',
  'claude-3-5-sonnet': '~anthropic/claude-sonnet-latest',
  'claude-3-haiku': '~anthropic/claude-haiku-latest',
  'gemini-1.5-flash': 'google/gemini-2.5-flash',
  'gemini-1.5-pro': 'google/gemini-2.5-pro',
  'deepseek-chat': 'deepseek/deepseek-chat',
  'deepseek-reasoner': 'deepseek/deepseek-r1',
  'qwen-max': 'qwen/qwen-max',
  'qwen-turbo': 'qwen/qwen-turbo',
  'mistral-large': 'mistralai/mistral-large',
  'mistral-small': 'mistralai/mistral-small',
  'codex-mini': 'openai/gpt-4o-mini',
  auto: 'openrouter/auto',
};

export async function POST(request: Request) {
  const apiKey = process.env.OPENROUTER_API_KEY;
  if (!apiKey) {
    return Response.json({ error: 'OpenRouter is not configured' }, { status: 503 });
  }

  const parsed = requestSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return Response.json({ error: 'Invalid chat request' }, { status: 400 });
  }

  const { modelId, systemInstruction, prompt, context, images, imageConsent } = parsed.data;
  if (images.length && !imageConsent) {
    return Response.json({ error: 'Image analysis requires explicit consent.' }, { status: 400 });
  }
  let model = images.length ? 'openai/gpt-4o-mini' : (MODEL_MAP[modelId] ?? 'openrouter/auto');
  const userContent = images.length
    ? [
        { type: 'text', text: prompt },
        ...images.map((image) => ({ type: 'image_url', image_url: { url: image.dataUrl } })),
      ]
    : prompt;
  const messages = [
    { role: 'system', content: systemInstruction },
    ...context,
    { role: 'user', content: userContent },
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

    if (!upstream.ok && [400, 404, 408, 429, 502, 503, 504].includes(upstream.status) && model !== 'openai/gpt-4o-mini') {
      await upstream.body?.cancel();
      model = 'openai/gpt-4o-mini';
      upstream = await callOpenRouter(model);
    }

    if (upstream.status === 402 && model !== 'openrouter/free') {
      await upstream.body?.cancel();
      model = 'openrouter/free';
      upstream = await callOpenRouter(model);
    }
  } catch (error) {
    const cause = error instanceof Error && 'cause' in error
      ? (error.cause as { code?: string } | undefined)
      : undefined;
    const tlsError = cause?.code === 'UNABLE_TO_VERIFY_LEAF_SIGNATURE';
    console.error('OpenRouter connection failed', {
      message: error instanceof Error ? error.message : 'Unknown network error',
      code: cause?.code,
    });
    return Response.json(
      {
        error: tlsError
          ? 'OpenRouter certificate validation failed. Restart the app with system CA support.'
          : 'Unable to connect to OpenRouter. Check your network and try again.',
      },
      { status: 502 }
    );
  }

  if (!upstream.ok || !upstream.body) {
    const details = await upstream.json().catch(() => null) as { error?: { message?: string } } | null;
    return Response.json(
      { error: details?.error?.message ?? `OpenRouter request failed (${upstream.status})` },
      { status: upstream.status || 502 }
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
