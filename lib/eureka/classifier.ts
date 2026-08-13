import type { Classification, RequestCategory } from './types';

const CODE_KEYWORDS = [
  'function', 'class', 'array', 'object', 'string', 'integer', 'boolean',
  'regex', 'regex', 'sql', 'query', 'database', 'api', 'endpoint', 'http',
  'json', 'xml', 'html', 'css', 'javascript', 'typescript', 'python', 'java',
  'rust', 'go', 'golang', 'c++', 'c#', 'react', 'vue', 'angular', 'node',
  'docker', 'kubernetes', 'linux', 'shell', 'bash', 'git', 'compile', 'debug',
  'stack trace', 'error', 'exception', 'refactor', 'algorithm', 'leetcode',
  'code', 'programming', 'developer', 'framework', 'library', 'npm', 'pip',
];

const MATH_KEYWORDS = [
  'calculate', 'compute', 'sum', 'difference', 'product', 'quotient',
  'integral', 'derivative', 'equation', 'solve for', 'matrix', 'vector',
  'probability', 'statistics', 'theorem', 'proof', 'factorial', 'permutation',
  'combination', 'geometry', 'algebra', 'calculus', 'logarithm', 'exponent',
];

const TRANSLATION_KEYWORDS = [
  'translate', 'translation', 'in spanish', 'in french', 'in german',
  'in japanese', 'in chinese', 'in korean', 'in arabic', 'in russian',
  'in italian', 'in portuguese', 'traducir', '翻訳', '翻译',
];

const CREATIVE_KEYWORDS = [
  'write a story', 'poem', 'song', 'lyrics', 'screenplay', 'script',
  'creative', 'novel', 'fiction', 'character', 'plot', 'dialogue',
  'haiku', 'sonnet', 'metaphor', 'imagery', 'narrative',
];

const ANALYSIS_KEYWORDS = [
  'analyze', 'analysis', 'compare', 'contrast', 'evaluate', 'assess',
  'pros and cons', 'trade-off', 'tradeoff', 'implications', 'impact',
  'swot', 'breakdown', 'summarize the key', 'insights',
];

const REASONING_INDICATORS = [
  'why', 'how does', 'explain in detail', 'step by step', 'reasoning',
  'because', 'therefore', 'consequently', 'deduce', 'infer', 'prove',
  'justify', 'rationale', 'chain of thought', 'think through',
];

function estimateTokens(text: string): number {
  return Math.ceil(text.length / 4);
}

function detectLanguage(text: string): string {
  const lower = text.toLowerCase();
  if (/[\u4e00-\u9fff]/.test(text)) return 'zh';
  if (/[\u3040-\u30ff]/.test(text)) return 'ja';
  if (/[\uac00-\ud7af]/.test(text)) return 'ko';
  if (/[\u0600-\u06ff]/.test(text)) return 'ar';
  if (/[\u0400-\u04ff]/.test(text)) return 'ru';
  if (/\b(le|la|les|que|pour|avec|sans|donc)\b/i.test(lower)) return 'fr';
  if (/\b(der|die|das|und|oder|nicht)\b/i.test(lower)) return 'de';
  if (/\b(el|la|los|las|que|para|con|sin)\b/i.test(lower)) return 'es';
  return 'en';
}

export function classifyRequest(prompt: string): Classification {
  const lower = prompt.toLowerCase();
  const tokens = estimateTokens(prompt);

  const hasCode = CODE_KEYWORDS.some((k) => lower.includes(k)) ||
    /```|`[^`]+`/.test(prompt);
  const hasMath = MATH_KEYWORDS.some((k) => lower.includes(k)) ||
    /[0-9]\s*[+\-*/=]\s*[0-9]/.test(prompt);
  const hasTranslation = TRANSLATION_KEYWORDS.some((k) => lower.includes(k)) ||
    /(ترجم|ترجمة|بالإنجليزية|بالعربية|للعربية|للإنجليزية)/.test(lower);
  const hasCreative = CREATIVE_KEYWORDS.some((k) => lower.includes(k));
  const hasAnalysis = ANALYSIS_KEYWORDS.some((k) => lower.includes(k)) ||
    /(حلل|تحليل|قارن|مقارنة|قي[ّ]?م|تقييم|المميزات والعيوب|الإيجابيات والسلبيات|لخص أهم)/.test(lower);
  const hasReasoning = REASONING_INDICATORS.some((k) => lower.includes(k)) ||
    /(ليه|لماذا|إزاي|ازاي|كيف|اشرح|وضح|بالتفصيل|خطوة بخطوة|السبب)/.test(lower);
  const hasKnowledge = /\b(what is|who is|when did|where is|history of|definition of|explain)\b/i.test(lower) ||
    /(ما هو|ما هي|من هو|من هي|متى|أين|اين|تاريخ|تعريف)/.test(lower);

  let category: RequestCategory = 'simple';
  if (hasTranslation) category = 'translation';
  else if (hasCode) category = 'programming';
  else if (hasMath) category = 'math';
  else if (hasCreative) category = 'creative';
  else if (hasAnalysis) category = 'analysis';
  else if (hasReasoning) category = 'reasoning';
  else if (hasKnowledge) category = 'knowledge';

  let complexity: Classification['complexity'] = 'low';
  let requiredReasoning: Classification['requiredReasoning'] = 'low';
  let estimatedOutputTokens = Math.min(tokens * 2, 500);

  if (category === 'reasoning' || category === 'analysis') {
    complexity = 'high';
    requiredReasoning = 'high';
    estimatedOutputTokens = Math.min(tokens * 3, 2000);
  } else if (category === 'programming') {
    complexity = 'medium';
    requiredReasoning = 'high';
    estimatedOutputTokens = Math.min(tokens * 3, 1500);
  } else if (category === 'creative') {
    complexity = 'medium';
    requiredReasoning = 'medium';
    estimatedOutputTokens = Math.min(tokens * 4, 1500);
  } else if (category === 'math') {
    complexity = 'medium';
    requiredReasoning = 'high';
    estimatedOutputTokens = Math.min(tokens * 2, 800);
  } else if (category === 'knowledge') {
    complexity = 'medium';
    requiredReasoning = 'medium';
    estimatedOutputTokens = Math.min(tokens * 2, 1000);
  } else if (category === 'translation') {
    complexity = 'trivial';
    requiredReasoning = 'low';
    estimatedOutputTokens = tokens + 50;
  } else {
    complexity = tokens > 200 ? 'medium' : 'trivial';
    requiredReasoning = 'low';
    estimatedOutputTokens = Math.min(tokens + 200, 600);
  }

  if (tokens > 1000) complexity = 'high';
  if (tokens > 3000) complexity = 'expert';

  const confidence = Math.min(
    0.55 +
      (hasCode ? 0.25 : 0) +
      (hasMath ? 0.2 : 0) +
      (hasTranslation ? 0.25 : 0) +
      (hasCreative ? 0.15 : 0) +
      (hasAnalysis ? 0.15 : 0),
    0.98
  );

  return {
    category,
    complexity,
    language: detectLanguage(prompt),
    estimatedInputTokens: tokens,
    estimatedOutputTokens,
    requiredReasoning,
    needsCode: hasCode,
    needsKnowledge: hasKnowledge,
    confidence,
  };
}
