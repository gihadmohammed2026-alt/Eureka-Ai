import type { ModelInfo, ProviderId } from './types';

interface RespondInput {
  model: ModelInfo;
  systemInstruction: string;
  optimizedPrompt: string;
  context: { role: string; content: string }[];
  category: string;
}

interface RespondResult {
  content: string;
  providerUsed: ProviderId;
  fallbackTriggered: boolean;
}

export async function generateResponse(
  input: RespondInput,
  onChunk: (chunk: string) => void
): Promise<RespondResult> {
  try {
    const response = await fetch('/api/chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        modelId: input.model.id,
        systemInstruction: input.systemInstruction,
        prompt: input.optimizedPrompt,
        context: input.context,
      }),
    });

    if (!response.ok || !response.body) {
      const details = await response.json().catch(() => null) as { error?: string } | null;
      throw new Error(details?.error ?? `AI request failed (${response.status})`);
    }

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
      providerUsed: input.model.provider,
      fallbackTriggered: false,
    };
  } catch (error) {
    console.error('Live provider unavailable', error);
    const message = error instanceof Error ? error.message : 'Unknown provider error';
    const content = `Reeka could not generate an answer: ${message}`;
    onChunk(content);
    return {
      content,
      providerUsed: input.model.provider,
      fallbackTriggered: true,
    };
  }
}
