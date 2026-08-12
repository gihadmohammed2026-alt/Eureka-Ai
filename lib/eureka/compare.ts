import type {
  ChatMessage,
  ModelInfo,
  ProviderInfo,
  ComparisonResult,
} from './types';
import { classifyRequest } from './classifier';
import { optimizePrompt } from './prompt-optimizer';
import { routeRequest } from './router';
import { compressHistory, buildContextMessages } from './memory';
import { generateResponse } from './responder-live';
import { PROVIDERS, ALL_MODELS } from './providers';

export interface CompareInput {
  prompt: string;
  history: ChatMessage[];
  modelAId?: string;
  modelBId?: string;
  onChunkA: (chunk: string) => void;
  onChunkB: (chunk: string) => void;
}

function pickModel(id: string | undefined, fallback: ModelInfo): ModelInfo {
  if (!id) return fallback;
  return ALL_MODELS.find((m) => m.id === id) || fallback;
}

export async function compareModels(
  input: CompareInput
): Promise<ComparisonResult> {
  const { prompt, history } = input;
  const classification = classifyRequest(prompt);
  const optimizedPrompt = optimizePrompt(prompt, classification);
  const route = routeRequest(classification);
  const compressed = compressHistory(history);
  const context = buildContextMessages(
    compressed.summary,
    compressed.recentMessages
  );

  const modelA = pickModel(input.modelAId, route.model);
  const providerA: ProviderInfo = PROVIDERS[modelA.provider];

  let modelB: ModelInfo;
  if (input.modelBId) {
    modelB = pickModel(input.modelBId, route.fallbackModel || ALL_MODELS[0]);
  } else if (route.fallbackModel) {
    modelB = route.fallbackModel;
  } else {
    const different = ALL_MODELS.filter((m) => m.id !== modelA.id);
    modelB = different[Math.floor(Math.random() * different.length)];
  }
  const providerB: ProviderInfo = PROVIDERS[modelB.provider];

  const startA = performance.now();
  const startB = performance.now();

  const [resA, resB] = await Promise.all([
    generateResponse(
      {
        model: modelA,
        systemInstruction: optimizedPrompt.systemInstruction,
        optimizedPrompt: optimizedPrompt.optimized,
        context,
        category: classification.category,
        operation: 'compare',
      },
      input.onChunkA
    ),
    generateResponse(
      {
        model: modelB,
        systemInstruction: optimizedPrompt.systemInstruction,
        optimizedPrompt: optimizedPrompt.optimized,
        context,
        category: classification.category,
        operation: 'compare',
      },
      input.onChunkB
    ),
  ]);

  const latencyMsA = Math.round(performance.now() - startA);
  const latencyMsB = Math.round(performance.now() - startB);

  const inputTokensA =
    classification.estimatedInputTokens +
    Math.ceil(optimizedPrompt.systemInstruction.length / 4);
  const outputTokensA = Math.ceil(resA.content.length / 4);
  const costA =
    (inputTokensA / 1000) * modelA.inputCostPer1k +
    (outputTokensA / 1000) * modelA.outputCostPer1k;

  const inputTokensB =
    classification.estimatedInputTokens +
    Math.ceil(optimizedPrompt.systemInstruction.length / 4);
  const outputTokensB = Math.ceil(resB.content.length / 4);
  const costB =
    (inputTokensB / 1000) * modelB.inputCostPer1k +
    (outputTokensB / 1000) * modelB.outputCostPer1k;

  return {
    prompt,
    modelA,
    modelB,
    providerA,
    providerB,
    contentA: resA.content,
    contentB: resB.content,
    costA,
    costB,
    latencyMsA,
    latencyMsB,
    tokensA: inputTokensA + outputTokensA,
    tokensB: inputTokensB + outputTokensB,
  };
}
