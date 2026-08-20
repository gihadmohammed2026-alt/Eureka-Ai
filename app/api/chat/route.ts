import { setDefaultResultOrder } from 'node:dns';
import { request as httpsRequest } from 'node:https';
import { Readable } from 'node:stream';
import { z } from 'zod';
import { authorize } from '@/lib/auth/authorize';

export const runtime = 'nodejs';

setDefaultResultOrder('ipv4first');

const fieldsSchema = z.object({
  modelId: z.string().min(1).max(80),
  systemInstruction: z.string().max(12_000),
  prompt: z.string().min(1).max(200_000),
  context: z.array(z.object({
    role: z.enum(['user', 'assistant', 'system']),
    content: z.string().max(50_000),
  })).max(40),
  imageConsent: z.boolean().optional().default(false),
  operation: z.enum(['chat', 'compare']).optional().default('chat'),
});

const ALLOWED_IMAGE_TYPES = new Set(['image/png', 'image/jpeg', 'image/webp', 'image/gif']);
const MAX_IMAGE_BYTES = 3 * 1024 * 1024;
const MAX_IMAGES = 4;

async function fileToDataUrl(file: File): Promise<string> {
  const buffer = Buffer.from(await file.arrayBuffer());
  return `data:${file.type};base64,${buffer.toString('base64')}`;
}

const MODEL_MAP: Record<string, string> = {
  'gpt-4o': '~openai/gpt-latest',
  'gpt-4o-mini': '~openai/gpt-latest',
  'claude-3-5-sonnet': '~anthropic/claude-sonnet-latest',
  'claude-3-haiku': '~anthropic/claude-haiku-latest',
  'gemini-1.5-flash': '~google/gemini-flash-latest',
  'gemini-1.5-pro': '~google/gemini-pro-latest',
  'glm-5.2': 'z-ai/glm-5.2',
  'deepseek-chat': 'deepseek/deepseek-chat',
  'deepseek-reasoner': 'deepseek/deepseek-r1',
  'qwen-max': 'qwen/qwen3-max',
  'qwen-turbo': 'qwen/qwen3.7-flash',
  'mistral-large': 'mistralai/mistral-large',
  'mistral-small': 'mistralai/mistral-small-3.2-24b-instruct',
  'codex-mini': 'openai/gpt-4o-mini',
  auto: process.env.OPENROUTER_CHAT_MODEL ?? 'openrouter/auto',
};

const VISION_MODEL = process.env.OPENROUTER_VISION_MODEL ?? '~google/gemini-flash-latest';

function reasonForUpstreamStatus(status: number): string {
  switch (status) {
    case 400:
      return 'the request was malformed or the selected model rejected the input';
    case 401:
      return 'the OpenRouter API key is invalid or missing';
    case 402:
      return 'OpenRouter credits are required for reliable, high-quality chat and image analysis';
    case 403:
      return 'access to the requested model was denied';
    case 404:
      return 'the requested model could not be found on OpenRouter';
    case 408:
      return 'the request to OpenRouter timed out';
    case 429:
      return 'OpenRouter is rate-limiting requests right now — please wait and try again';
    case 500:
    case 502:
    case 503:
    case 504:
      return 'OpenRouter is temporarily unavailable';
    default:
      return `OpenRouter returned an unexpected error (status ${status})`;
  }
}

export async function POST(request: Request) {
  const isJson = request.headers.get('content-type')?.includes('application/json') ?? false;
  const payload = isJson
    ? await request.json().catch(() => null) as Record<string, unknown> | null
    : await request.formData().catch(() => null);
  if (!payload) return Response.json({ error: 'Invalid chat request' }, { status: 400 });

  const value = (key: string) => payload instanceof FormData ? payload.get(key) : payload[key];
  const operation = value('operation') === 'compare' ? 'compare' : 'chat';
  const authorization = await authorize(operation === 'compare' ? 'compare.use' : 'chat.use');
  if (authorization.response) return authorization.response;

  const apiKey = process.env.OPENROUTER_API_KEY;
  if (!apiKey) {
    return Response.json({ error: 'OpenRouter is not configured' }, { status: 503 });
  }


  let contextValue: unknown;
  try {
    const rawContext = value('context');
    contextValue = typeof rawContext === 'string' ? JSON.parse(rawContext) : rawContext ?? [];
  } catch {
    return Response.json({ error: 'Invalid chat request' }, { status: 400 });
  }

  const parsed = fieldsSchema.safeParse({
    modelId: value('modelId'),
    systemInstruction: value('systemInstruction'),
    prompt: value('prompt'),
    context: contextValue,
    imageConsent: value('imageConsent') === true || value('imageConsent') === 'true',
    operation,
  });
  if (!parsed.success) {
    return Response.json({ error: 'Invalid chat request' }, { status: 400 });
  }

  const imageFiles = payload instanceof FormData
    ? payload.getAll('images').filter((entry): entry is File => entry instanceof File)
    : [];
  if (imageFiles.length > MAX_IMAGES || imageFiles.some((file) => !ALLOWED_IMAGE_TYPES.has(file.type) || file.size > MAX_IMAGE_BYTES)) {
    return Response.json({ error: 'Invalid image attachment' }, { status: 400 });
  }

  const { modelId, systemInstruction, prompt, context, imageConsent } = parsed.data;
  if (imageFiles.length && !imageConsent) {
    return Response.json({ error: 'Image analysis requires explicit consent.' }, { status: 400 });
  }
  let model = imageFiles.length ? VISION_MODEL : (MODEL_MAP[modelId] ?? 'openrouter/auto');
  const userContent = imageFiles.length
    ? [
        { type: 'text', text: prompt },
        ...(await Promise.all(imageFiles.map(async (file) => ({ type: 'image_url', image_url: { url: await fileToDataUrl(file) } })))),
      ]
    : prompt;
  const messages = [
    { role: 'system', content: systemInstruction },
    ...context,
    { role: 'user', content: userContent },
  ];

  const requestWithNodeHttps = (requestedModel: string) => new Promise<Response>((resolve, reject) => {
    const body = JSON.stringify({
      model: requestedModel,
      messages,
      stream: true,
      temperature: 0.4,
      max_tokens: 4096,
      ...(requestedModel === 'openrouter/auto'
        ? { plugins: [{ id: 'auto-router', cost_quality_tradeoff: 2 }] }
        : {}),
    });
    const upstreamRequest = httpsRequest('https://openrouter.ai/api/v1/chat/completions', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
        'Content-Length': Buffer.byteLength(body),
        'Accept-Encoding': 'identity',
        'HTTP-Referer': process.env.NEXT_PUBLIC_APP_URL ?? 'http://localhost:3000',
        'X-OpenRouter-Title': 'Reeka AI',
      },
    }, (upstreamResponse) => {
      const headers = new Headers();
      for (const [name, value] of Object.entries(upstreamResponse.headers)) {
        if (Array.isArray(value)) value.forEach((item) => headers.append(name, item));
        else if (value !== undefined) headers.set(name, value);
      }
      resolve(new Response(Readable.toWeb(upstreamResponse) as ReadableStream<Uint8Array>, {
        status: upstreamResponse.statusCode ?? 502,
        headers,
      }));
    });
    upstreamRequest.setTimeout(60_000, () => upstreamRequest.destroy(Object.assign(new Error('OpenRouter request timed out'), { code: 'ETIMEDOUT' })));
    upstreamRequest.on('error', reject);
    upstreamRequest.end(body);
  });

  const callOpenRouter = async (requestedModel: string) => {
    let lastError: unknown;
    for (let attempt = 1; attempt <= 3; attempt += 1) {
      try {
        return await requestWithNodeHttps(requestedModel);
      } catch (error) {
        lastError = error;
        const cause = error instanceof Error && 'cause' in error
          ? (error.cause as { code?: string } | undefined)
          : undefined;
        console.warn('OpenRouter network attempt failed', { attempt, model: requestedModel, code: cause?.code });
        if (attempt < 3) await new Promise((resolve) => setTimeout(resolve, attempt * 500));
      }
    }
    throw lastError;
  };

  let upstream: Response;
  try {
    upstream = await callOpenRouter(model);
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
          ? "the app's connection to OpenRouter failed certificate validation — restart the app with system CA support"
          : 'Reeka could not connect to OpenRouter — check your network and try again',
      },
      { status: 502 }
    );
  }

  if (!upstream.ok || !upstream.body) {
    const details = await upstream.json().catch(() => null) as { error?: { message?: string } } | null;
    const message = details?.error?.message ?? reasonForUpstreamStatus(upstream.status);
    console.error('OpenRouter chat request failed', { status: upstream.status, model, message: details?.error?.message });
    return Response.json(
      { error: message },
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
        let emitted = false;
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
              emitted = true;
            }
          } catch {
            // Ignore non-JSON keep-alive events.
          }
        }
        if (emitted) return;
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
