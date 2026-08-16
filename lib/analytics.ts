'use client';

import { getSupabase, isSupabaseConfigured } from './supabase';
import { getLocalUsageEvents } from './db-safe';
import { PROVIDERS } from './eureka/providers';
import type { UsageStats } from './eureka/types';

function finiteNumber(value: unknown): number {
  const number = Number(value);
  return Number.isFinite(number) ? number : 0;
}

export interface DbUsageEvent {
  id: string;
  conversation_id: string | null;
  email?: string;
  team?: string | null;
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

export async function fetchUsageEvents(days = 30, conversationId?: string, currentUser?: { email: string | null; team: string | null }): Promise<DbUsageEvent[]> {
  const cutoff = Date.now() - days * 86400000;
  const localEvents = !isSupabaseConfigured()
    ? getLocalUsageEvents().filter((event) => new Date(event.created_at).getTime() >= cutoff && (!conversationId || event.conversation_id === conversationId)).map((event) => ({ ...event, email: currentUser?.email ?? undefined, team: currentUser?.team ?? null })) as DbUsageEvent[]
    : [];

  let sharedEvents: DbUsageEvent[] = [];
  try {
    const params = new URLSearchParams({ days: String(days) });
    if (conversationId) params.set('conversationId', conversationId);
    const response = await fetch(`/api/usage?${params.toString()}`, { cache: 'no-store' });
    const body = await response.json() as { events?: DbUsageEvent[] };
    if (response.ok) sharedEvents = body.events ?? [];
  } catch {
    // Continue with the existing browser or Supabase history.
  }

  if (!isSupabaseConfigured()) {
    const unique = new Map<string, DbUsageEvent>();
    for (const event of [...localEvents, ...sharedEvents]) unique.set(event.id, event);
    return [...unique.values()].sort((a, b) => a.created_at.localeCompare(b.created_at));
  }

  const sb = getSupabase();
  const since = new Date(cutoff);
  let query = sb.from('usage_events').select('*').gte('created_at', since.toISOString()).order('created_at', { ascending: true });
  if (conversationId) query = query.eq('conversation_id', conversationId);
  const { data, error } = await query;
  if (error) throw error;
  const unique = new Map<string, DbUsageEvent>();
  for (const event of [...((data as DbUsageEvent[]) || []), ...sharedEvents]) unique.set(event.id, event);
  return [...unique.values()].sort((a, b) => a.created_at.localeCompare(b.created_at));
}
export function aggregateStats(events: DbUsageEvent[]): UsageStats {
  const stats: UsageStats = {
    totalRequests: events.length,
    totalTokens: 0,
    promptTokens: 0,
    completionTokens: 0,
    estimatedCost: 0,
    savedCost: 0,
    cacheHits: 0,
    skillHits: 0,
    cacheSavings: 0,
    skillSavings: 0,
    modelUsage: {},
    providerUsage: {},
    dailyUsage: {},
    monthlyUsage: {},
    avgLatency: 0,
    errorRate: 0,
  };

  let totalLatency = 0;
  for (const e of events) {
    stats.totalTokens += finiteNumber(e.total_tokens);
    stats.promptTokens += finiteNumber(e.input_tokens);
    stats.completionTokens += finiteNumber(e.output_tokens);
    stats.estimatedCost += finiteNumber(e.cost);
    stats.savedCost += finiteNumber(e.savings);
    if (e.cache_hit) {
      stats.cacheHits += 1;
      stats.cacheSavings += finiteNumber(e.baseline_cost);
    }
    if (e.skill_hit) {
      stats.skillHits += 1;
      stats.skillSavings += finiteNumber(e.baseline_cost);
    }
    if (e.model) stats.modelUsage[e.model] = (stats.modelUsage[e.model] || 0) + 1;
    if (e.provider) stats.providerUsage[e.provider] = (stats.providerUsage[e.provider] || 0) + 1;
    const day = e.created_at.slice(0, 10);
    stats.dailyUsage[day] = (stats.dailyUsage[day] || 0) + 1;
    const month = e.created_at.slice(0, 7);
    stats.monthlyUsage[month] = (stats.monthlyUsage[month] || 0) + 1;
    totalLatency += finiteNumber(e.latency_ms);
  }
  stats.avgLatency = events.length ? Math.round(totalLatency / events.length) : 0;
  return stats;
}

export function buildDailySeries(events: DbUsageEvent[], days = 14) {
  const map = new Map<string, { requests: number; cost: number; savings: number; tokens: number }>();
  const today = new Date();
  for (let i = days - 1; i >= 0; i--) {
    const d = new Date(today);
    d.setDate(d.getDate() - i);
    const key = d.toISOString().slice(0, 10);
    map.set(key, { requests: 0, cost: 0, savings: 0, tokens: 0 });
  }
  for (const e of events) {
    const key = e.created_at.slice(0, 10);
    if (map.has(key)) {
      const row = map.get(key)!;
      row.requests += 1;
      row.cost += finiteNumber(e.cost);
      row.savings += finiteNumber(e.savings);
      row.tokens += finiteNumber(e.total_tokens);
    }
  }
  return Array.from(map.entries()).map(([date, v]) => ({ date, ...v }));
}

export function buildProviderSeries(events: DbUsageEvent[]) {
  const map = new Map<string, number>();
  for (const e of events) {
    const p = e.provider || 'unknown';
    map.set(p, (map.get(p) || 0) + 1);
  }
  return Array.from(map.entries()).map(([provider, count]) => ({ provider, count }));
}

export function buildCategorySeries(events: DbUsageEvent[]) {
  const map = new Map<string, number>();
  for (const e of events) {
    const c = e.category || 'unknown';
    map.set(c, (map.get(c) || 0) + 1);
  }
  return Array.from(map.entries()).map(([category, count]) => ({ category, count }));
}

export interface ProviderDetail {
  provider: string;
  label: string;
  color: string;
  requests: number;
  tokens: number;
  cost: number;
  savings: number;
  cacheHits: number;
  skillHits: number;
  avgLatency: number;
}

export function buildProviderDetailSeries(events: DbUsageEvent[]): ProviderDetail[] {
  const map = new Map<string, ProviderDetail>();
  for (const e of events) {
    const p = e.provider || 'unknown';
    if (!map.has(p)) {
      const info = PROVIDERS[p as keyof typeof PROVIDERS];
      map.set(p, {
        provider: p,
        label: info?.label || p,
        color: info?.color || '#888',
        requests: 0,
        tokens: 0,
        cost: 0,
        savings: 0,
        cacheHits: 0,
        skillHits: 0,
        avgLatency: 0,
      });
    }
    const row = map.get(p)!;
    row.requests += 1;
    row.tokens += finiteNumber(e.total_tokens);
    row.cost += finiteNumber(e.cost);
    row.savings += finiteNumber(e.savings);
    if (e.cache_hit) row.cacheHits += 1;
    if (e.skill_hit) row.skillHits += 1;
  }
  const rows = Array.from(map.values());
  for (const row of rows) {
    const providerEvents = events.filter((e) => e.provider === row.provider);
    row.avgLatency = providerEvents.length
      ? Math.round(providerEvents.reduce((s, e) => s + finiteNumber(e.latency_ms), 0) / providerEvents.length)
      : 0;
  }
  rows.sort((a, b) => b.requests - a.requests);
  return rows;
}

export interface ModelDetail {
  model: string;
  provider: string;
  providerLabel: string;
  color: string;
  requests: number;
  tokens: number;
  cost: number;
  savings: number;
  avgLatency: number;
}

export function buildModelDetailSeries(events: DbUsageEvent[]): ModelDetail[] {
  const map = new Map<string, ModelDetail>();
  for (const e of events) {
    const m = e.model || 'unknown';
    if (!map.has(m)) {
      const p = e.provider || 'unknown';
      const info = PROVIDERS[p as keyof typeof PROVIDERS];
      map.set(m, {
        model: m,
        provider: p,
        providerLabel: info?.label || p,
        color: info?.color || '#888',
        requests: 0,
        tokens: 0,
        cost: 0,
        savings: 0,
        avgLatency: 0,
      });
    }
    const row = map.get(m)!;
    row.requests += 1;
    row.tokens += finiteNumber(e.total_tokens);
    row.cost += finiteNumber(e.cost);
    row.savings += finiteNumber(e.savings);
  }
  const rows = Array.from(map.values());
  for (const row of rows) {
    const modelEvents = events.filter((e) => e.model === row.model);
    row.avgLatency = modelEvents.length
      ? Math.round(modelEvents.reduce((s, e) => s + finiteNumber(e.latency_ms), 0) / modelEvents.length)
      : 0;
  }
  rows.sort((a, b) => b.requests - a.requests);
  return rows;
}
