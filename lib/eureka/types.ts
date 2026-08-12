// Reeka AI - Core type definitions shared across the orchestrator

export type ProviderId =
  | 'openai'
  | 'claude'
  | 'gemini'
  | 'deepseek'
  | 'qwen'
  | 'mistral'
  | 'codex'
  | 'openrouter';

export interface ModelInfo {
  id: string;
  label: string;
  provider: ProviderId;
  contextWindow: number;
  inputCostPer1k: number; // USD per 1k tokens
  outputCostPer1k: number;
  strengths: string[];
  speed: 'instant' | 'fast' | 'balanced' | 'slow';
  reasoning: 'low' | 'medium' | 'high';
}

export interface ProviderInfo {
  id: ProviderId;
  label: string;
  models: ModelInfo[];
  color: string;
}

export type RequestCategory =
  | 'simple'
  | 'programming'
  | 'reasoning'
  | 'translation'
  | 'creative'
  | 'math'
  | 'analysis'
  | 'knowledge';

export interface Classification {
  category: RequestCategory;
  complexity: 'trivial' | 'low' | 'medium' | 'high' | 'expert';
  language: string;
  estimatedInputTokens: number;
  estimatedOutputTokens: number;
  requiredReasoning: 'low' | 'medium' | 'high';
  needsCode: boolean;
  needsKnowledge: boolean;
  confidence: number;
}

export interface OptimizedPrompt {
  original: string;
  optimized: string;
  systemInstruction: string;
  tokenDelta: number; // tokens saved (negative) or added (positive)
  changes: string[];
}

export interface SkillResult {
  skillId: string;
  skillName: string;
  matched: boolean;
  output: string;
  tokensSaved: number;
}

export interface CacheResult {
  hit: boolean;
  key: string;
  answer?: string;
  tokensSaved?: number;
  costSaved?: number;
}

export interface RouteDecision {
  model: ModelInfo;
  provider: ProviderInfo;
  reasoning: string;
  estimatedCost: number;
  fallbackModel?: ModelInfo;
}

export interface OrchestratorTrace {
  classification: Classification;
  optimizedPrompt: OptimizedPrompt;
  skillCheck: SkillResult;
  cacheCheck: CacheResult;
  route: RouteDecision;
  usedSkill: boolean;
  usedCache: boolean;
  actualInputTokens: number;
  actualOutputTokens: number;
  actualCost: number;
  estimatedCostBaseline: number;
  savings: number;
  latencyMs: number;
  providerUsed: ProviderId;
  modelUsed: string;
  fallbackTriggered: boolean;
  historyCompressed: boolean;
  messagesBeforeCompression: number;
  guidedSkillUsed?: string;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant' | 'system';
  content: string;
  createdAt: number;
  trace?: OrchestratorTrace;
  model?: string;
  provider?: ProviderId;
  tokens?: number;
  cost?: number;
  saved?: number;
  viaSkill?: boolean;
  viaCache?: boolean;
  document?: DocumentAttachment;
}

export interface DocumentAttachment {
  filename: string;
  format: 'word' | 'pdf';
  url: string;
  size: number;
}

export interface Conversation {
  id: string;
  title: string;
  messages: ChatMessage[];
  createdAt: number;
  updatedAt: number;
  pinned?: boolean;
  folder?: string | null;
}

export interface ComparisonResult {
  prompt: string;
  modelA: ModelInfo;
  modelB: ModelInfo;
  providerA: ProviderInfo;
  providerB: ProviderInfo;
  contentA: string;
  contentB: string;
  costA: number;
  costB: number;
  latencyMsA: number;
  latencyMsB: number;
  tokensA: number;
  tokensB: number;
}

export type ResearchStepStatus = 'pending' | 'active' | 'done' | 'skipped';

export interface ResearchStep {
  id: string;
  label: string;
  status: ResearchStepStatus;
  detail?: string;
  subSteps?: { label: string; status: ResearchStepStatus; detail?: string }[];
}

export interface ResearchSource {
  title: string;
  url: string;
  snippet: string;
}

export interface DeepResearchResult {
  query: string;
  plan: string[];
  sources: ResearchSource[];
  synthesis: string;
  steps: ResearchStep[];
  totalLatencyMs: number;
  totalCost: number;
  model?: string;
  tokensUsed?: number;
}

export interface UsageStats {
  totalRequests: number;
  totalTokens: number;
  promptTokens: number;
  completionTokens: number;
  estimatedCost: number;
  savedCost: number;
  cacheHits: number;
  skillHits: number;
  cacheSavings: number;
  skillSavings: number;
  modelUsage: Record<string, number>;
  providerUsage: Record<string, number>;
  dailyUsage: Record<string, number>;
  monthlyUsage: Record<string, number>;
  avgLatency: number;
  errorRate: number;
}
