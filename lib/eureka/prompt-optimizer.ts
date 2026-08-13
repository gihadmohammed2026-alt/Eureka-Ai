import type { Classification, OptimizedPrompt } from './types';
import { isRtlText } from './text-direction';

function estimateTokens(text: string): number {
  return Math.ceil(text.length / 4);
}

const SYSTEM_TEMPLATES: Record<string, string> = {
  programming: 'You are an expert software engineer. Provide correct, idiomatic, well-structured code. Include brief explanations only when non-obvious. Prefer modern best practices.',
  reasoning: 'You are a meticulous analytical thinker. Reason carefully, state assumptions explicitly, and verify your conclusion before answering.',
  analysis: 'You are a strategic analyst. Structure your response with clear sections, weigh trade-offs, and surface non-obvious implications.',
  creative: 'You are an imaginative writer. Produce vivid, original prose with strong voice and rhythm. Avoid cliches.',
  math: 'You are a precise mathematician. Show your work, verify each step, and present the final result clearly.',
  translation: 'You are a professional translator. Translate faithfully, preserving tone, register, and intent. Output only the translation unless asked otherwise.',
  knowledge: 'You are a knowledgeable reference assistant. Answer concisely and accurately, citing specifics where possible.',
  simple: 'You are a capable, careful assistant. Give a direct, complete, and well-organized answer. Explain important details in plain language and ask a focused clarification only when missing information prevents a reliable answer.',
};

export function optimizePrompt(original: string, classification: Classification): OptimizedPrompt {
  const changes: string[] = [];
  const originalTokens = estimateTokens(original);
  let optimized = original.trim();
  let systemInstruction = SYSTEM_TEMPLATES[classification.category] || SYSTEM_TEMPLATES.simple;
  const arabic = classification.language === 'ar' || isRtlText(original);

  systemInstruction += arabic
    ? ' The user is writing in Arabic. Understand Modern Standard Arabic and common regional dialects, including Egyptian Arabic. Reply naturally in the same Arabic variety and level of formality used by the user unless they request another language. Preserve names, numbers, code, URLs, and necessary technical terms accurately. Explain unfamiliar technical terms in clear Arabic, avoid awkward literal translation, and use right-to-left-friendly formatting.'
    : ' Reply in the same language the user uses unless they explicitly request another language.';

  if (optimized.length < 20 && !optimized.endsWith('?') && !optimized.endsWith('؟')) {
    optimized = arabic ? `${optimized} - أجب بوضوح وبشكل مباشر.` : `${optimized} - please answer clearly and concisely.`;
    changes.push('Added clarity directive for a very short prompt');
  }

  const collapsed = optimized.replace(/[ \t]+/g, ' ').replace(/\n{3,}/g, '\n\n').trim();
  if (collapsed !== optimized) {
    changes.push('Collapsed redundant whitespace');
    optimized = collapsed;
  }

  if (classification.needsCode && !/```/.test(optimized)) {
    systemInstruction += ' Wrap code blocks in fenced markdown with a language tag.';
    changes.push('Requested fenced code blocks for code output');
  }
  if (classification.category === 'translation') {
    systemInstruction += ' Detect source and target languages automatically.';
    changes.push('Added auto language-detection instruction');
  }
  if (classification.category === 'analysis') {
    systemInstruction += ' Use headings and bullet points for readability.';
    changes.push('Requested structured formatting for analysis');
  }

  const optimizedTokens = estimateTokens(optimized) + estimateTokens(systemInstruction);
  if (changes.length === 0) changes.push('No optimization needed - prompt already clear');
  return { original, optimized, systemInstruction, tokenDelta: optimizedTokens - originalTokens, changes };
}
