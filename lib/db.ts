'use client';

import { getSupabase } from './supabase';
import type { ChatMessage, OrchestratorTrace } from './eureka/types';

export interface DbConversation {
  id: string;
  title: string;
  pinned: boolean;
  folder: string | null;
  created_at: string;
  updated_at: string;
}

export interface DbMessage {
  id: string;
  conversation_id: string;
  role: string;
  content: string;
  model: string | null;
  provider: string | null;
  tokens: number;
  cost: number;
  saved: number;
  via_skill: boolean;
  via_cache: boolean;
  trace: unknown;
  created_at: string;
}

function dbMessageToChat(m: DbMessage): ChatMessage {
  return {
    id: m.id,
    role: m.role as ChatMessage['role'],
    content: m.content,
    createdAt: new Date(m.created_at).getTime(),
    model: m.model || undefined,
    provider: (m.provider as ChatMessage['provider']) || undefined,
    tokens: m.tokens,
    cost: Number(m.cost),
    saved: Number(m.saved),
    viaSkill: m.via_skill,
    viaCache: m.via_cache,
    trace: m.trace as OrchestratorTrace | undefined,
  };
}

export function createConversation(title = 'New chat'): Promise<DbConversation> {
  const sb = getSupabase();
  return Promise.resolve(
    sb.from('conversations').insert({ title }).select().single()
  ).then(({ data, error }) => {
    if (error) throw error;
    return data as DbConversation;
  });
}

export function listConversations(): Promise<DbConversation[]> {
  const sb = getSupabase();
  return Promise.resolve(
    sb.from('conversations').select('*').order('updated_at', { ascending: false })
  ).then(({ data, error }) => {
    if (error) throw error;
    return (data as DbConversation[]) || [];
  });
}

export function updateConversation(
  id: string,
  patch: Partial<Pick<DbConversation, 'title' | 'pinned' | 'folder'>>
): Promise<void> {
  const sb = getSupabase();
  return Promise.resolve(
    sb.from('conversations').update({ ...patch, updated_at: new Date().toISOString() }).eq('id', id)
  ).then(({ error }) => {
    if (error) throw error;
  });
}

export function deleteConversation(id: string): Promise<void> {
  const sb = getSupabase();
  return Promise.resolve(
    sb.from('conversations').delete().eq('id', id)
  ).then(({ error }) => {
    if (error) throw error;
  });
}

export function getMessages(conversationId: string): Promise<ChatMessage[]> {
  const sb = getSupabase();
  return Promise.resolve(
    sb.from('messages').select('*').eq('conversation_id', conversationId).order('created_at', { ascending: true })
  ).then(({ data, error }) => {
    if (error) throw error;
    return (data as DbMessage[]).map(dbMessageToChat);
  });
}

export function addMessage(
  conversationId: string,
  message: Omit<ChatMessage, 'id'> & { createdAt?: number }
): Promise<ChatMessage> {
  const sb = getSupabase();
  const insert = {
    conversation_id: conversationId,
    role: message.role,
    content: message.content,
    model: message.model || null,
    provider: message.provider || null,
    tokens: message.tokens || 0,
    cost: message.cost || 0,
    saved: message.saved || 0,
    via_skill: message.viaSkill || false,
    via_cache: message.viaCache || false,
    trace: message.trace || null,
  };
  return Promise.resolve(
    sb.from('messages').insert(insert).select().single()
  ).then(({ data, error }) => {
    if (error) throw error;
    return dbMessageToChat(data as DbMessage);
  });
}

export function touchConversation(id: string): Promise<void> {
  const sb = getSupabase();
  return Promise.resolve(
    sb.from('conversations').update({ updated_at: new Date().toISOString() }).eq('id', id)
  ).then(({ error }) => {
    if (error) throw error;
  });
}

export interface DbAppSettings {
  id: string;
  budget_limit: number;
  budget_alert_threshold: number;
  budget_period: string;
}

export async function getAppSettings(): Promise<DbAppSettings> {
  const sb = getSupabase();
  const { data, error } = await sb
    .from('app_settings')
    .select('*')
    .eq('id', 'default')
    .single();
  if (error) throw error;
  return data as DbAppSettings;
}

export async function updateAppSettings(
  patch: Partial<Pick<DbAppSettings, 'budget_limit' | 'budget_alert_threshold' | 'budget_period'>>
): Promise<DbAppSettings> {
  const sb = getSupabase();
  const { data, error } = await sb
    .from('app_settings')
    .update({ ...patch, updated_at: new Date().toISOString() })
    .eq('id', 'default')
    .select('*')
    .single();
  if (error) throw error;
  return data as DbAppSettings;
}

export async function getTotalSpent(): Promise<number> {
  const sb = getSupabase();
  const { data, error } = await sb
    .from('usage_events')
    .select('cost');
  if (error) throw error;
  return (data || []).reduce((sum: number, row: { cost: number }) => sum + Number(row.cost), 0);
}

export interface DbPromptTemplate {
  id: string;
  title: string;
  body: string;
  category: string;
  created_at: string;
  updated_at: string;
}

export async function listPromptTemplates(): Promise<DbPromptTemplate[]> {
  const sb = getSupabase();
  const { data, error } = await sb
    .from('prompt_templates')
    .select('*')
    .order('category', { ascending: true })
    .order('created_at', { ascending: false });
  if (error) throw error;
  return (data as DbPromptTemplate[]) || [];
}

export async function createPromptTemplate(
  title: string,
  body: string,
  category = 'general'
): Promise<DbPromptTemplate> {
  const sb = getSupabase();
  const { data, error } = await sb
    .from('prompt_templates')
    .insert({ title, body, category })
    .select('*')
    .single();
  if (error) throw error;
  return data as DbPromptTemplate;
}

export async function deletePromptTemplate(id: string): Promise<void> {
  const sb = getSupabase();
  const { error } = await sb.from('prompt_templates').delete().eq('id', id);
  if (error) throw error;
}

export function recordUsageEvent(trace: OrchestratorTrace, conversationId?: string): Promise<void> {
  const insert = {
    conversation_id: conversationId || null,
    category: trace.classification.category,
    complexity: trace.classification.complexity,
    provider: trace.providerUsed,
    model: trace.modelUsed,
    input_tokens: trace.actualInputTokens,
    output_tokens: trace.actualOutputTokens,
    total_tokens: trace.actualInputTokens + trace.actualOutputTokens,
    cost: trace.actualCost,
    baseline_cost: trace.estimatedCostBaseline,
    savings: trace.savings,
    cache_hit: trace.usedCache,
    skill_hit: trace.usedSkill,
    fallback_triggered: trace.fallbackTriggered,
    latency_ms: trace.latencyMs,
  };
  return fetch('/api/analytics', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(insert),
  }).then(async (response) => {
    if (!response.ok) {
      const body = await response.json().catch(() => ({})) as { error?: string };
      console.error('Failed to record usage event', body.error || response.statusText);
    }
  });
}
