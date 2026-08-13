'use client';

import { toast } from 'sonner';
import * as remote from './db';
import { isSupabaseConfigured } from './supabase';
import type { ChatMessage, OrchestratorTrace } from './eureka/types';

export type { DbConversation, DbAppSettings, DbPromptTemplate } from './db';
import type { DbConversation, DbAppSettings, DbPromptTemplate } from './db';

interface LocalMessage extends ChatMessage {
  conversationId: string;
}

interface LocalUsageEvent {
  id: string;
  conversation_id: string | null;
  category: string | null;
  complexity: string | null;
  provider: string | null;
  model: string | null;
  input_tokens: number;
  output_tokens: number;
  total_tokens: number;
  cost: number;
  baseline_cost: number;
  savings: number;
  cache_hit: boolean;
  skill_hit: boolean;
  fallback_triggered: boolean;
  latency_ms: number;
  created_at: string;
}

const KEYS = {
  conversations: 'eureka-local-conversations',
  messages: 'eureka-local-messages',
  usage: 'eureka-local-usage',
  settings: 'eureka-local-settings',
  templates: 'eureka-local-templates',
};

let storageOwner: string | null = null;

export function setStorageOwner(email: string): void {
  const normalized = email.trim().toLowerCase();
  if (!normalized) throw new Error('A signed-in user is required for chat storage.');
  storageOwner = encodeURIComponent(normalized);
}

export function getOwnedStorageKey(key: string): string {
  if (!storageOwner) throw new Error('Chat storage was accessed before the user session was loaded.');
  return `${key}:${storageOwner}`;
}

function read<T>(key: string, fallback: T): T {
  if (typeof window === 'undefined') return fallback;
  try {
    const value = window.localStorage.getItem(getOwnedStorageKey(key));
    return value ? JSON.parse(value) as T : fallback;
  } catch {
    return fallback;
  }
}

function isQuotaExceeded(error: unknown): boolean {
  return error instanceof DOMException && (error.name === 'QuotaExceededError' || error.code === 22 || error.code === 1014);
}

// Local storage (used only when Supabase isn't configured) has a hard ~5-10MB
// cap per origin, and generated images embedded as base64 in message content
// can be over 1MB each. Rather than let a full quota permanently break every
// future save, evict the oldest messages and retry until it fits.
function write<T>(key: string, value: T) {
  const storageKey = getOwnedStorageKey(key);
  let payload = value;
  for (let attempt = 0; attempt < 20; attempt += 1) {
    try {
      window.localStorage.setItem(storageKey, JSON.stringify(payload));
      if (payload !== value) toast.warning('Local storage was full, so some older messages were removed to make room.');
      return;
    } catch (error) {
      if (!isQuotaExceeded(error)) throw error;
      if (key !== KEYS.messages || !Array.isArray(payload) || payload.length <= 1) {
        throw new Error('Local storage is full. Delete old conversations, avoid attaching large images, or connect Supabase for persistent storage.');
      }
      const items = payload as unknown as LocalMessage[];
      payload = items.slice(Math.ceil(items.length / 2)) as unknown as T;
    }
  }
  throw new Error('Local storage is full. Delete old conversations, avoid attaching large images, or connect Supabase for persistent storage.');
}

function configured() {
  return isSupabaseConfigured();
}

export async function migrateLocalChatsToServer(): Promise<void> {
  if (typeof window === 'undefined') return;
  const marker = getOwnedStorageKey('eureka-server-chat-migration-v1');
  if (window.localStorage.getItem(marker) === 'done') return;
  const conversations = read<DbConversation[]>(KEYS.conversations, []);
  const messages = read<LocalMessage[]>(KEYS.messages, []);
  if (conversations.length || messages.length) {
    await api('/api/chat-storage', { method: 'POST', body: JSON.stringify({ action: 'import', conversations, messages }) });
  }
  window.localStorage.setItem(marker, 'done');
}

async function api<T>(url: string, init?: RequestInit): Promise<T> {
  const response = await fetch(url, { cache: 'no-store', ...init, headers: init?.body ? { 'Content-Type': 'application/json', ...init.headers } : init?.headers });
  const body = await response.json().catch(() => null) as (T & { error?: string }) | null;
  if (!response.ok || !body) throw new Error(body?.error ?? `Chat storage request failed (${response.status}).`);
  return body;
}

export async function createConversation(title = 'New chat'): Promise<DbConversation> {
  if (configured()) return remote.createConversation(title);
  const body = await api<{ conversation: DbConversation }>('/api/chat-storage', { method: 'POST', body: JSON.stringify({ action: 'create', title }) });
  return body.conversation;
}

export async function listConversations(): Promise<DbConversation[]> {
  if (configured()) return remote.listConversations();
  const body = await api<{ conversations: DbConversation[] }>('/api/chat-storage?action=conversations');
  return body.conversations;
}

export async function updateConversation(id: string, patch: Partial<Pick<DbConversation, 'title' | 'pinned' | 'folder'>>): Promise<void> {
  if (configured()) return remote.updateConversation(id, patch);
  await api('/api/chat-storage', { method: 'POST', body: JSON.stringify({ action: 'update', id, ...patch }) });
}

export async function deleteConversation(id: string): Promise<void> {
  if (configured()) return remote.deleteConversation(id);
  await api('/api/chat-storage', { method: 'POST', body: JSON.stringify({ action: 'delete', id }) });
}

export async function getMessages(conversationId: string): Promise<ChatMessage[]> {
  if (configured()) return remote.getMessages(conversationId);
  const body = await api<{ messages: ChatMessage[] }>(`/api/chat-storage?action=messages&conversationId=${encodeURIComponent(conversationId)}`);
  return body.messages;
}

export async function addMessage(conversationId: string, message: Omit<ChatMessage, 'id'> & { createdAt?: number }): Promise<ChatMessage> {
  if (configured()) return remote.addMessage(conversationId, message);
  const body = await api<{ message: ChatMessage }>('/api/chat-storage', { method: 'POST', body: JSON.stringify({ action: 'message', conversationId, message }) });
  return body.message;
}

export async function touchConversation(id: string): Promise<void> {
  if (configured()) return remote.touchConversation(id);
  await api('/api/chat-storage', { method: 'POST', body: JSON.stringify({ action: 'update', id }) });
}

const DEFAULT_SETTINGS: DbAppSettings = { id: 'default', budget_limit: 100, budget_alert_threshold: 80, budget_period: 'monthly' };

export async function getAppSettings(): Promise<DbAppSettings> {
  if (configured()) return remote.getAppSettings();
  return read<DbAppSettings>(KEYS.settings, DEFAULT_SETTINGS);
}

export async function updateAppSettings(patch: Partial<Pick<DbAppSettings, 'budget_limit' | 'budget_alert_threshold' | 'budget_period'>>): Promise<DbAppSettings> {
  if (configured()) return remote.updateAppSettings(patch);
  const settings = { ...read<DbAppSettings>(KEYS.settings, DEFAULT_SETTINGS), ...patch };
  write(KEYS.settings, settings);
  return settings;
}

export async function getTotalSpent(): Promise<number> {
  if (configured()) return remote.getTotalSpent();
  return read<LocalUsageEvent[]>(KEYS.usage, []).reduce((sum, event) => sum + Number(event.cost), 0);
}

function defaultTemplates(): DbPromptTemplate[] {
  const now = new Date('2026-01-01T00:00:00.000Z').toISOString();
  const seed: Array<[string, string, string, string]> = [
    ['default-research-brief', 'Research brief', 'Research', 'Research this topic and create an executive brief with current evidence, key findings, risks, limitations, and recommended next steps:\n\n'],
    ['default-product-comparison', 'Product comparison', 'Strategy', 'Compare these products using capabilities, pricing, implementation effort, risks, and best-fit use cases. End with a recommendation:\n\n'],
    ['default-code-review', 'Code review', 'Engineering', 'Review the following code. Prioritize correctness bugs, security risks, regressions, performance issues, and missing tests. Include concrete fixes:\n\n'],
    ['default-data-analysis', 'Data analysis', 'Analysis', 'Analyze the attached data. Explain data quality, important patterns, anomalies, metrics, and actionable conclusions. Use tables where useful.\n\n'],
    ['default-write-report', 'Professional report', 'Writing', 'Turn the following material into a professional report with an executive summary, findings, analysis, recommendations, and next steps:\n\n'],
    ['default-summarize', 'Smart summary', 'Productivity', 'Summarize the following content. Separate key points, decisions, supporting evidence, risks, open questions, and action items:\n\n'],
  ];
  return seed.map(([id, title, category, body]) => ({ id, title, body, category, created_at: now, updated_at: now }));
}

function getStoredTemplates(): DbPromptTemplate[] {
  const stored = read<DbPromptTemplate[] | null>(KEYS.templates, null);
  if (stored !== null) return stored;
  const seeded = defaultTemplates();
  write(KEYS.templates, seeded);
  return seeded;
}

export async function listPromptTemplates(): Promise<DbPromptTemplate[]> {
  if (configured()) return remote.listPromptTemplates();
  return getStoredTemplates();
}

export async function createPromptTemplate(title: string, body: string, category = 'general'): Promise<DbPromptTemplate> {
  if (configured()) return remote.createPromptTemplate(title, body, category);
  const now = new Date().toISOString();
  const template: DbPromptTemplate = { id: crypto.randomUUID(), title, body, category, created_at: now, updated_at: now };
  write(KEYS.templates, [template, ...getStoredTemplates()]);
  return template;
}

export async function deletePromptTemplate(id: string): Promise<void> {
  if (configured()) return remote.deletePromptTemplate(id);
  write(KEYS.templates, getStoredTemplates().filter((item) => item.id !== id));
}

export async function recordUsageEvent(trace: OrchestratorTrace, conversationId?: string): Promise<void> {
  const event: LocalUsageEvent = {
    id: crypto.randomUUID(), conversation_id: conversationId || null,
    category: trace.classification.category, complexity: trace.classification.complexity,
    provider: trace.providerUsed, model: trace.modelUsed,
    input_tokens: trace.actualInputTokens, output_tokens: trace.actualOutputTokens,
    total_tokens: trace.actualInputTokens + trace.actualOutputTokens,
    cost: trace.actualCost, baseline_cost: trace.estimatedCostBaseline, savings: trace.savings,
    cache_hit: trace.usedCache, skill_hit: trace.usedSkill, fallback_triggered: trace.fallbackTriggered,
    latency_ms: trace.latencyMs, created_at: new Date().toISOString(),
  };
  try {
    const response = await fetch('/api/usage', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(event) });
    if (response.ok) return;
  } catch { /* Keep the existing storage as an offline fallback. */ }
  if (configured()) return remote.recordUsageEvent(trace, conversationId);
  write(KEYS.usage, [...read<LocalUsageEvent[]>(KEYS.usage, []), event]);
}


export interface MeteredUsageInput {
  conversationId?: string;
  category: string;
  provider: string;
  model: string;
  inputTokens: number;
  outputTokens: number;
  cost: number;
  latencyMs: number;
}

export async function recordMeteredUsage(input: MeteredUsageInput): Promise<void> {
  const event: LocalUsageEvent = {
    id: crypto.randomUUID(), conversation_id: input.conversationId || null,
    category: input.category, complexity: 'advanced', provider: input.provider, model: input.model,
    input_tokens: input.inputTokens, output_tokens: input.outputTokens,
    total_tokens: input.inputTokens + input.outputTokens, cost: input.cost,
    baseline_cost: input.cost, savings: 0, cache_hit: false, skill_hit: false,
    fallback_triggered: false, latency_ms: input.latencyMs, created_at: new Date().toISOString(),
  };
  try {
    const response = await fetch('/api/usage', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(event) });
    if (response.ok) return;
  } catch { /* Browser storage remains the offline fallback. */ }
  write(KEYS.usage, [...read<LocalUsageEvent[]>(KEYS.usage, []), event]);
}export function getLocalUsageEvents(): LocalUsageEvent[] {
  return read<LocalUsageEvent[]>(KEYS.usage, []);
}
