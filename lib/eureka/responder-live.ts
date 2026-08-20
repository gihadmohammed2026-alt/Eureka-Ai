import type { ModelInfo, ProviderId } from './types';
import type { ImageAttachment } from './file-context';

interface RespondInput {
  model: ModelInfo;
  systemInstruction: string;
  optimizedPrompt: string;
  context: { role: string; content: string }[];
  images?: ImageAttachment[];
  imageConsent?: boolean;
  category: string;
  operation?: 'chat' | 'compare';
}

interface RespondResult {
  content: string;
  providerUsed: ProviderId;
  modelUsed: string;
  fallbackTriggered: boolean;
}

function describeHttpFailure(status: number): string {
  switch (status) {
    case 401:
      return 'the AI provider rejected the request due to an authentication problem';
    case 402:
      return 'the connected AI account has run out of credits';
    case 403:
      return 'access to the requested model was denied';
    case 404:
      return 'the app could not find its /api/chat endpoint; restart the local server or redeploy the latest application build';
    case 413:
      return 'the chat request was too large; attach a smaller file or ask about a more specific section';
    case 408:
      return 'the request to the AI provider timed out';
    case 429:
      return 'the AI provider is receiving too many requests right now — please wait and try again';
    case 500:
    case 502:
    case 503:
    case 504:
      return 'the AI provider is temporarily unavailable';
    default:
      return `the AI provider returned an unexpected error (status ${status})`;
  }
}

function providerFromModel(model: string, fallback: ProviderId): ProviderId {
  if (model.startsWith('openai/')) return 'openai';
  if (model.startsWith('anthropic/')) return 'claude';
  if (model.startsWith('google/')) return 'gemini';
  if (model.startsWith('deepseek/')) return 'deepseek';
  if (model.startsWith('z-ai/')) return 'zai';
  if (model.startsWith('qwen/')) return 'qwen';
  if (model.startsWith('mistralai/')) return 'mistral';
  if (model.startsWith('openrouter/')) return 'openrouter';
  return fallback;
}

export async function generateResponse(
  input: RespondInput,
  onChunk: (chunk: string) => void
): Promise<RespondResult> {
  try {
    const images = input.images ?? [];
    let body: BodyInit;
    let headers: HeadersInit | undefined;

    if (images.length) {
      const form = new FormData();
      form.set('modelId', input.model.id);
      form.set('systemInstruction', input.systemInstruction);
      form.set('prompt', input.optimizedPrompt);
      form.set('context', JSON.stringify(input.context));
      form.set('imageConsent', String(Boolean(input.imageConsent)));
      form.set('operation', input.operation ?? 'chat');
      for (const image of images) {
        const blob = await (await fetch(image.dataUrl)).blob();
        form.append('images', blob, image.name);
      }
      body = form;
    } else {
      headers = { 'Content-Type': 'application/json' };
      body = JSON.stringify({
        modelId: input.model.id,
        systemInstruction: input.systemInstruction,
        prompt: input.optimizedPrompt,
        context: input.context,
        imageConsent: false,
        operation: input.operation ?? 'chat',
      });
    }

    const response = await fetch('/api/chat', { method: 'POST', headers, body });

    if (!response.ok || !response.body) {
      const details = await response.json().catch(() => null) as { error?: string } | null;
      if (response.status === 401 && typeof window !== 'undefined') {
        window.location.replace('/login');
      }
      throw new Error(details?.error ?? describeHttpFailure(response.status));
    }

    const actualModel = response.headers.get('X-Reeka-Model') ?? input.model.id;
    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    let content = '';

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      const chunk = decoder.decode(value, { stream: true });
      if (!chunk) continue;
      content += chunk;
      onChunk(chunk);
    }

    if (!content.trim()) throw new Error('the model returned no content — it may have refused the request or hit a content filter');

    return {
      content,
      providerUsed: providerFromModel(actualModel, input.model.provider),
      modelUsed: actualModel,
      fallbackTriggered: actualModel !== input.model.id,
    };
  } catch (error) {
    console.error('Live provider unavailable', error);
    const reason = error instanceof Error && error.message ? error.message : 'an unknown error occurred';
    throw new Error(reason, { cause: error });
  }
}
