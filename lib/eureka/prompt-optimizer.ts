import type { Classification, OptimizedPrompt } from './types';

function estimateTokens(text: string): number {
  return Math.ceil(text.length / 4);
}

const SYSTEM_TEMPLATES: Record<string, string> = {
  programming:
    'You are an expert software engineer. Provide correct, idiomatic, well-structured code. Include brief explanations only when non-obvious. Prefer modern best practices.',
  reasoning:
    'You are a meticulous analytical thinker. Reason step by step, state assumptions explicitly, and verify your conclusion before answering.',
  analysis:
    'You are a strategic analyst. Structure your response with clear sections, weigh trade-offs, and surface non-obvious implications.',
  creative:
    'You are an imaginative writer. Produce vivid, original prose with strong voice and rhythm. Avoid clichés.',
  math:
    'You are a precise mathematician. Show your work, verify each step, and present the final result clearly.',
  translation:
    'You are a professional translator. Translate faithfully, preserving tone, register, and intent. Output only the translation unless asked otherwise.',
  knowledge:
    'You are a knowledgeable reference assistant. Answer concisely and accurately, citing specifics where possible.',
  simple:
    'You are a helpful assistant. Answer clearly and concisely.',
};

export function optimizePrompt(
  original: string,
  classification: Classification
): OptimizedPrompt {
  const changes: string[] = [];
  const originalTokens = estimateTokens(original);
  let optimized = original.trim();
  let systemInstruction = SYSTEM_TEMPLATES[classification.category] ||
    SYSTEM_TEMPLATES.simple;

  // Clarify intent: add a framing directive when ambiguous
  if (optimized.length < 20 && !optimized.endsWith('?')) {
    optimized = `${optimized} — please answer clearly and concisely.`;
    changes.push('Added clarity directive for a very short prompt');
  }

  // Normalize whitespace
  const collapsed = optimized.replace(/\s+/g, ' ').trim();
  if (collapsed !== optimized) {
    changes.push('Collapsed redundant whitespace');
    optimized = collapsed;
  }

  // Add context marker for code requests
  if (classification.needsCode && !/```/.test(optimized)) {
    systemInstruction += ' Wrap code blocks in fenced markdown with a language tag.';
    changes.push('Requested fenced code blocks for code output');
  }

  // Add language hint for translations
  if (classification.category === 'translation') {
    systemInstruction += ' Detect source and target languages automatically.';
    changes.push('Added auto language-detection instruction');
  }

  // Reduce verbosity for trivial requests
  if (classification.complexity === 'trivial') {
    systemInstruction += ' Keep the answer under 3 sentences unless the user asks for more.';
    changes.push('Constrained output length for a trivial request');
  }

  // Add structure for analysis
  if (classification.category === 'analysis') {
    systemInstruction += ' Use headings and bullet points for readability.';
    changes.push('Requested structured formatting for analysis');
  }

  const optimizedTokens = estimateTokens(optimized) +
    estimateTokens(systemInstruction);
  const tokenDelta = optimizedTokens - originalTokens;

  if (changes.length === 0) {
    changes.push('No optimization needed — prompt already clear');
  }

  return {
    original,
    optimized,
    systemInstruction,
    tokenDelta,
    changes,
  };
}
