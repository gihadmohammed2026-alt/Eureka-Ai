import type { Classification, RouteDecision } from './types';
import { ALL_MODELS, PROVIDERS, getModel } from './providers';
import type { ModelInfo, ProviderId } from './types';

const CATEGORY_PREFERENCES: Record<string, ProviderId[]> = {
  simple: ['deepseek', 'gemini', 'qwen'],
  programming: ['claude', 'codex', 'deepseek', 'openai'],
  reasoning: ['claude', 'deepseek', 'openai', 'qwen'],
  translation: ['gemini', 'qwen', 'openai'],
  creative: ['openai', 'mistral', 'claude'],
  math: ['deepseek', 'claude', 'openai'],
  analysis: ['claude', 'openai', 'gemini'],
  knowledge: ['gemini', 'openai', 'claude'],
};

const GLM_CATEGORIES = new Set(['programming', 'reasoning', 'analysis']);

const REASONING_TIER: Record<string, 'low' | 'medium' | 'high'> = {
  low: 'low',
  medium: 'medium',
  high: 'high',
};

function modelReasoningSufficient(
  model: ModelInfo,
  required: string
): boolean {
  const order = { low: 0, medium: 1, high: 2 };
  return order[model.reasoning] >= order[required as keyof typeof order];
}

export function routeRequest(
  classification: Classification
): RouteDecision {
  const categoryProviders =
    CATEGORY_PREFERENCES[classification.category] ||
    CATEGORY_PREFERENCES.simple;
  const shouldPreferGlm = GLM_CATEGORIES.has(classification.category) &&
    (classification.complexity === 'high' ||
      classification.complexity === 'expert' ||
      classification.estimatedInputTokens >= 3000);
  const preferredProviders = shouldPreferGlm
    ? ['zai' as const, ...categoryProviders.filter((provider) => provider !== 'zai')]
    : categoryProviders;

  const required = REASONING_TIER[classification.requiredReasoning] || 'low';

  // Find the cheapest model from the preferred providers that meets reasoning needs
  let chosen: ModelInfo | undefined;
  let chosenReason = '';

  for (const providerId of preferredProviders) {
    const provider = PROVIDERS[providerId];
    if (!provider) continue;
    const candidates = provider.models
      .filter((m) => modelReasoningSufficient(m, required))
      .sort(
        (a, b) =>
          a.outputCostPer1k + a.inputCostPer1k - (b.outputCostPer1k + b.inputCostPer1k)
      );
    if (candidates.length > 0) {
      chosen = candidates[0];
      chosenReason = `Routed to ${chosen.label} — cheapest ${provider.label} model meeting ${required} reasoning for a "${classification.category}" request (complexity: ${classification.complexity}).`;
      break;
    }
  }

  if (!chosen) {
    // Fallback: cheapest model overall meeting reasoning
    const candidates = ALL_MODELS.filter((m) =>
      modelReasoningSufficient(m, required)
    ).sort(
      (a, b) =>
        a.outputCostPer1k + a.inputCostPer1k - (b.outputCostPer1k + b.inputCostPer1k)
    );
    chosen = candidates[0] || ALL_MODELS[0];
    chosenReason = `No preferred provider for "${classification.category}" met the reasoning requirement; fell back to ${chosen.label}.`;
  }

  // Pick a fallback model (next preferred provider)
  let fallbackModel: ModelInfo | undefined;
  const nextProviders = preferredProviders.filter(
    (p) => p !== chosen!.provider
  );
  for (const providerId of nextProviders) {
    const provider = PROVIDERS[providerId];
    if (!provider) continue;
    const candidates = provider.models
      .filter((m) => modelReasoningSufficient(m, required))
      .sort(
        (a, b) =>
          a.outputCostPer1k + a.inputCostPer1k - (b.outputCostPer1k + b.inputCostPer1k)
      );
    if (candidates.length > 0) {
      fallbackModel = candidates[0];
      break;
    }
  }

  const estimatedCost =
    (classification.estimatedInputTokens / 1000) * chosen.inputCostPer1k +
    (classification.estimatedOutputTokens / 1000) * chosen.outputCostPer1k;

  return {
    model: chosen,
    provider: PROVIDERS[chosen.provider],
    reasoning: chosenReason,
    estimatedCost,
    fallbackModel,
  };
}

export function estimateBaselineCost(
  classification: Classification
): number {
  // Baseline = always using the most expensive "premium" model (GPT-4o)
  const baseline = getModel('gpt-4o')!;
  return (
    (classification.estimatedInputTokens / 1000) * baseline.inputCostPer1k +
    (classification.estimatedOutputTokens / 1000) * baseline.outputCostPer1k
  );
}
