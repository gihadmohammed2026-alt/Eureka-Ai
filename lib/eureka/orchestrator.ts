import type {
  ChatMessage,
  OrchestratorTrace,
  OptimizedPrompt,
  Classification,
  RouteDecision,
  SkillResult,
  CacheResult,
} from './types';
import { classifyRequest } from './classifier';
import { optimizePrompt } from './prompt-optimizer';
import { checkSkills, matchGuidedSkill } from './skills';
import { checkCache, storeInCache } from './cache';
import { routeRequest, estimateBaselineCost } from './router';
import { compressHistory, buildContextMessages } from './memory';
import { generateResponse } from './responder-live';
import { listCustomSkills } from './workspace';
import type { ImageAttachment } from './file-context';

export interface OrchestrateInput {
  prompt: string;
  history: ChatMessage[];
  images?: ImageAttachment[];
  imageConsent?: boolean;
  onChunk: (chunk: string) => void;
}

export interface OrchestrateResult {
  content: string;
  trace: OrchestratorTrace;
}

export async function orchestrate(
  input: OrchestrateInput
): Promise<OrchestrateResult> {
  const start = performance.now();
  const { prompt, history, images = [], imageConsent = false, onChunk } = input;

  // 1. Classify the request
  const classification: Classification = classifyRequest(prompt);

  // 2. Optimize the prompt
  const optimizedPrompt: OptimizedPrompt = optimizePrompt(prompt, classification);

  // 3. Check skills first (skip LLM entirely)
  const skillCheck: SkillResult = images.length ? { skillId: '', skillName: '', matched: false, output: '', tokensSaved: 0 } : checkSkills(prompt);

  // 4. Check semantic cache
  const route: RouteDecision = routeRequest(classification);
  const cacheCheck: CacheResult = images.length ? { hit: false, key: '' } : checkCache(prompt, route.estimatedCost);

  // If a skill matched, return immediately
  if (skillCheck.matched) {
    const latencyMs = Math.round(performance.now() - start);
    const baseline = estimateBaselineCost(classification);
    const trace: OrchestratorTrace = {
      classification,
      optimizedPrompt,
      skillCheck,
      cacheCheck: { hit: false, key: '' },
      route,
      usedSkill: true,
      usedCache: false,
      actualInputTokens: 0,
      actualOutputTokens: Math.ceil(skillCheck.output.length / 4),
      actualCost: 0,
      estimatedCostBaseline: baseline,
      savings: baseline,
      latencyMs,
      providerUsed: route.provider.id,
      modelUsed: 'skill:' + skillCheck.skillId,
      fallbackTriggered: false,
      historyCompressed: false,
      messagesBeforeCompression: history.length,
    };
    // Stream the skill output too for a consistent feel
    const words = skillCheck.output.split(/(\s+)/);
    for (let i = 0; i < words.length; i += 2) {
      onChunk(words[i] + (words[i + 1] || ''));
      await new Promise((r) => setTimeout(r, 12));
    }
    return { content: skillCheck.output, trace };
  }

  // If cache hit, return cached answer
  if (cacheCheck.hit && cacheCheck.answer) {
    const latencyMs = Math.round(performance.now() - start);
    const baseline = estimateBaselineCost(classification);
    const trace: OrchestratorTrace = {
      classification,
      optimizedPrompt,
      skillCheck,
      cacheCheck,
      route,
      usedSkill: false,
      usedCache: true,
      actualInputTokens: 0,
      actualOutputTokens: Math.ceil(cacheCheck.answer.length / 4),
      actualCost: 0,
      estimatedCostBaseline: baseline,
      savings: baseline,
      latencyMs,
      providerUsed: route.provider.id,
      modelUsed: 'cache',
      fallbackTriggered: false,
      historyCompressed: false,
      messagesBeforeCompression: history.length,
    };
    const words = cacheCheck.answer.split(/(\s+)/);
    for (let i = 0; i < words.length; i += 2) {
      onChunk(words[i] + (words[i + 1] || ''));
      await new Promise((r) => setTimeout(r, 8));
    }
    return { content: cacheCheck.answer, trace };
  }

  // 5. Compress history if needed
  const compressed = compressHistory(history);
  const context = buildContextMessages(compressed.summary, compressed.recentMessages);

  // 5b. Check for a matching custom skill and extend the system instruction
  // with its guidance (progressive disclosure: the skill's full instructions
  // only enter the prompt when its description actually matches).
  const guidedSkill = matchGuidedSkill(prompt, listCustomSkills());
  let systemInstruction = guidedSkill
    ? `${optimizedPrompt.systemInstruction}\n\nActive skill — "${guidedSkill.skillName}":\n${guidedSkill.instructions}`
    : optimizedPrompt.systemInstruction;

  if (images.length) {
    systemInstruction += `\n\nVision task: ${images.length} image${images.length === 1 ? '' : 's'} are attached to the current user message. Inspect them directly and answer from visible evidence. Never say that you cannot access or review the attached images. If part of an image is unreadable, identify that specific limitation instead of refusing the whole task.`;
  }

  // 6. Generate response via the routed model
  const { content, providerUsed, modelUsed, fallbackTriggered } = await generateResponse(
    {
      model: route.model,
      systemInstruction,
      optimizedPrompt: optimizedPrompt.optimized,
      context,
      images,
      imageConsent,
      category: classification.category,
    },
    onChunk
  );

  // 7. Compute actuals
  const actualInputTokens =
    classification.estimatedInputTokens +
    Math.ceil(optimizedPrompt.systemInstruction.length / 4) +
    (compressed.summary ? Math.ceil(compressed.summary.length / 4) : 0);
  const actualOutputTokens = Math.ceil(content.length / 4);
  const actualCost =
    (actualInputTokens / 1000) * route.model.inputCostPer1k +
    (actualOutputTokens / 1000) * route.model.outputCostPer1k;
  const estimatedCostBaseline = estimateBaselineCost(classification);
  const savings = Math.max(estimatedCostBaseline - actualCost, 0);

  // 8. Store in cache for future semantic hits
  if (!images.length) storeInCache(prompt, content, actualInputTokens + actualOutputTokens, savings);

  const latencyMs = Math.round(performance.now() - start);

  const trace: OrchestratorTrace = {
    classification,
    optimizedPrompt,
    skillCheck,
    cacheCheck: { hit: false, key: cacheCheck.key },
    route,
    usedSkill: false,
    usedCache: false,
    actualInputTokens,
    actualOutputTokens,
    actualCost,
    estimatedCostBaseline,
    savings,
    latencyMs,
    providerUsed,
    modelUsed,
    fallbackTriggered,
    historyCompressed: compressed.compressed,
    messagesBeforeCompression: compressed.messagesBeforeCompression,
    guidedSkillUsed: guidedSkill?.skillName,
  };

  return { content, trace };
}
