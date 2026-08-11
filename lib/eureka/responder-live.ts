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
}

interface RespondResult {
  content: string;
  providerUsed: ProviderId;
  modelUsed: string;
  fallbackTriggered: boolean;
}

function providerFromModel(model: string, fallback: ProviderId): ProviderId {
  if (model.startsWith('openai/')) return 'openai';
  if (model.startsWith('anthropic/')) return 'claude';
  if (model.startsWith('google/')) return 'gemini';
  if (model.startsWith('deepseek/')) return 'deepseek';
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
    const form = new FormData();
    form.set('modelId', input.model.id);
    form.set('systemInstruction', input.systemInstruction);
    form.set('prompt', input.optimizedPrompt);
    form.set('context', JSON.stringify(input.context));
    form.set('imageConsent', String(Boolean(input.imageConsent)));
    for (const image of input.images ?? []) {
      const blob = await (await fetch(image.dataUrl)).blob();
      form.append('images', blob, image.name);
    }

    const response = await fetch('/api/chat', { method: 'POST', body: form });

    if (!response.ok || !response.body) {
      const details = await response.json().catch(() => null) as { error?: string } | null;
      throw new Error(details?.error ?? `AI request failed (${response.status})`);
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

    if (!content.trim()) throw new Error('The AI provider returned an empty response.');

    return {
      content,
      providerUsed: providerFromModel(actualModel, input.model.provider),
      modelUsed: actualModel,
      fallbackTriggered: actualModel !== input.model.id,
    };
  } catch (error) {
    console.error('Live provider unavailable', error);
    const message = error instanceof Error ? error.message : 'Unknown provider error';
    const content = `Reeka could not generate an answer: ${message}`;
    onChunk(content);
    return {
      content,
      providerUsed: input.model.provider,
      modelUsed: input.model.id,
      fallbackTriggered: true,
    };
  }
}
