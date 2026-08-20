import type { ProviderInfo, ProviderId, ModelInfo } from './types';

export const PROVIDERS: Record<ProviderId, ProviderInfo> = {
  openai: {
    id: 'openai',
    label: 'OpenAI',
    color: '#10a37f',
    models: [
      {
        id: 'gpt-4o',
        label: 'GPT-4o',
        provider: 'openai',
        contextWindow: 128000,
        inputCostPer1k: 0.005,
        outputCostPer1k: 0.015,
        strengths: ['creative', 'analysis', 'general'],
        speed: 'balanced',
        reasoning: 'high',
      },
      {
        id: 'gpt-4o-mini',
        label: 'GPT-4o mini',
        provider: 'openai',
        contextWindow: 128000,
        inputCostPer1k: 0.00015,
        outputCostPer1k: 0.0006,
        strengths: ['simple', 'translation'],
        speed: 'fast',
        reasoning: 'medium',
      },
    ],
  },
  claude: {
    id: 'claude',
    label: 'Anthropic Claude',
    color: '#d97757',
    models: [
      {
        id: 'claude-3-5-sonnet',
        label: 'Claude 3.5 Sonnet',
        provider: 'claude',
        contextWindow: 200000,
        inputCostPer1k: 0.003,
        outputCostPer1k: 0.015,
        strengths: ['reasoning', 'programming', 'analysis'],
        speed: 'balanced',
        reasoning: 'high',
      },
      {
        id: 'claude-3-haiku',
        label: 'Claude 3 Haiku',
        provider: 'claude',
        contextWindow: 200000,
        inputCostPer1k: 0.00025,
        outputCostPer1k: 0.00125,
        strengths: ['simple', 'fast reasoning'],
        speed: 'fast',
        reasoning: 'medium',
      },
    ],
  },
  gemini: {
    id: 'gemini',
    label: 'Google Gemini',
    color: '#4285f4',
    models: [
      {
        id: 'gemini-1.5-flash',
        label: 'Gemini 1.5 Flash',
        provider: 'gemini',
        contextWindow: 1000000,
        inputCostPer1k: 0.000075,
        outputCostPer1k: 0.0003,
        strengths: ['translation', 'simple', 'fast'],
        speed: 'instant',
        reasoning: 'low',
      },
      {
        id: 'gemini-1.5-pro',
        label: 'Gemini 1.5 Pro',
        provider: 'gemini',
        contextWindow: 2000000,
        inputCostPer1k: 0.00125,
        outputCostPer1k: 0.005,
        strengths: ['reasoning', 'knowledge', 'analysis'],
        speed: 'balanced',
        reasoning: 'high',
      },
    ],
  },
  deepseek: {
    id: 'deepseek',
    label: 'DeepSeek',
    color: '#4d6bfe',
    models: [
      {
        id: 'deepseek-chat',
        label: 'DeepSeek Chat',
        provider: 'deepseek',
        contextWindow: 64000,
        inputCostPer1k: 0.00014,
        outputCostPer1k: 0.00028,
        strengths: ['simple', 'programming', 'math'],
        speed: 'fast',
        reasoning: 'medium',
      },
      {
        id: 'deepseek-reasoner',
        label: 'DeepSeek Reasoner',
        provider: 'deepseek',
        contextWindow: 64000,
        inputCostPer1k: 0.00055,
        outputCostPer1k: 0.00219,
        strengths: ['reasoning', 'math', 'analysis'],
        speed: 'slow',
        reasoning: 'high',
      },
    ],
  },
  zai: {
    id: 'zai',
    label: 'Z.ai',
    color: '#2f6bff',
    models: [
      {
        id: 'glm-5.2',
        label: 'GLM 5.2',
        provider: 'zai',
        contextWindow: 1050000,
        inputCostPer1k: 0.00095,
        outputCostPer1k: 0.003,
        strengths: ['programming', 'reasoning', 'analysis', 'long documents', 'agent tasks'],
        speed: 'slow',
        reasoning: 'high',
      },
    ],
  },
  qwen: {
    id: 'qwen',
    label: 'Qwen',
    color: '#615ced',
    models: [
      {
        id: 'qwen-max',
        label: 'Qwen Max',
        provider: 'qwen',
        contextWindow: 32000,
        inputCostPer1k: 0.0016,
        outputCostPer1k: 0.0064,
        strengths: ['reasoning', 'creative', 'translation'],
        speed: 'balanced',
        reasoning: 'high',
      },
      {
        id: 'qwen-turbo',
        label: 'Qwen Turbo',
        provider: 'qwen',
        contextWindow: 128000,
        inputCostPer1k: 0.00005,
        outputCostPer1k: 0.0002,
        strengths: ['simple', 'fast'],
        speed: 'instant',
        reasoning: 'low',
      },
    ],
  },
  mistral: {
    id: 'mistral',
    label: 'Mistral',
    color: '#ff7000',
    models: [
      {
        id: 'mistral-large',
        label: 'Mistral Large',
        provider: 'mistral',
        contextWindow: 32000,
        inputCostPer1k: 0.002,
        outputCostPer1k: 0.006,
        strengths: ['reasoning', 'programming', 'creative'],
        speed: 'balanced',
        reasoning: 'high',
      },
      {
        id: 'mistral-small',
        label: 'Mistral Small',
        provider: 'mistral',
        contextWindow: 32000,
        inputCostPer1k: 0.0002,
        outputCostPer1k: 0.0006,
        strengths: ['simple', 'fast'],
        speed: 'fast',
        reasoning: 'medium',
      },
    ],
  },
  codex: {
    id: 'codex',
    label: 'Codex',
    color: '#10a37f',
    models: [
      {
        id: 'codex-mini',
        label: 'Codex Mini',
        provider: 'codex',
        contextWindow: 128000,
        inputCostPer1k: 0.0015,
        outputCostPer1k: 0.006,
        strengths: ['programming', 'code review'],
        speed: 'fast',
        reasoning: 'high',
      },
    ],
  },
  openrouter: {
    id: 'openrouter',
    label: 'OpenRouter',
    color: '#8a3ffc',
    models: [
      {
        id: 'auto',
        label: 'OpenRouter Auto',
        provider: 'openrouter',
        contextWindow: 128000,
        inputCostPer1k: 0.001,
        outputCostPer1k: 0.003,
        strengths: ['fallback', 'general'],
        speed: 'balanced',
        reasoning: 'medium',
      },
    ],
  },
};

export const ALL_MODELS: ModelInfo[] = Object.values(PROVIDERS).flatMap(
  (p) => p.models
);

export function getModel(id: string): ModelInfo | undefined {
  return ALL_MODELS.find((m) => m.id === id);
}

export function getProvider(id: ProviderId): ProviderInfo {
  return PROVIDERS[id];
}
