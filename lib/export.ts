'use client';

import type { DbUsageEvent } from './analytics';
import {
  buildProviderDetailSeries,
  buildModelDetailSeries,
} from './analytics';

function escapeCsv(value: string | number | boolean | null | undefined): string {
  const s = String(value ?? '');
  if (/[",\n]/.test(s)) return `"${s.replace(/"/g, '""')}"`;
  return s;
}

function downloadCsv(filename: string, rows: (string | number | boolean | null | undefined)[][]) {
  const csv = rows.map((r) => r.map(escapeCsv).join(',')).join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function exportUsageCsv(events: DbUsageEvent[]) {
  const providers = buildProviderDetailSeries(events);
  const models = buildModelDetailSeries(events);

  const rows: (string | number | boolean | null | undefined)[][] = [];

  rows.push(['Reeka AI â€” Usage Report']);
  rows.push(['Generated', new Date().toISOString()]);
  rows.push([]);
  rows.push(['--- Per-Provider Breakdown ---']);
  rows.push([
    'Provider',
    'Requests',
    'Tokens',
    'Cost (USD)',
    'Savings (USD)',
    'Cache Hits',
    'Skill Hits',
    'Avg Latency (ms)',
  ]);
  for (const p of providers) {
    rows.push([
      p.label,
      p.requests,
      p.tokens,
      p.cost.toFixed(6),
      p.savings.toFixed(6),
      p.cacheHits,
      p.skillHits,
      p.avgLatency,
    ]);
  }
  rows.push([]);

  rows.push(['--- Per-Model Breakdown ---']);
  rows.push([
    'Model',
    'Provider',
    'Requests',
    'Tokens',
    'Cost (USD)',
    'Savings (USD)',
    'Avg Latency (ms)',
  ]);
  for (const m of models) {
    rows.push([
      m.model,
      m.providerLabel,
      m.requests,
      m.tokens,
      m.cost.toFixed(6),
      m.savings.toFixed(6),
      m.avgLatency,
    ]);
  }
  rows.push([]);

  rows.push(['--- Raw Usage Events ---']);
  rows.push([
    'Date',
    'Provider',
    'Model',
    'Category',
    'Complexity',
    'Input Tokens',
    'Output Tokens',
    'Total Tokens',
    'Cost (USD)',
    'Baseline Cost (USD)',
    'Savings (USD)',
    'Cache Hit',
    'Skill Hit',
    'Fallback',
    'Latency (ms)',
  ]);
  for (const e of events) {
    rows.push([
      e.created_at,
      e.provider,
      e.model,
      e.category,
      e.complexity,
      e.input_tokens,
      e.output_tokens,
      e.total_tokens,
      Number(e.cost).toFixed(6),
      Number(e.baseline_cost).toFixed(6),
      Number(e.savings).toFixed(6),
      e.cache_hit,
      e.skill_hit,
      e.fallback_triggered,
      e.latency_ms,
    ]);
  }

  const date = new Date().toISOString().slice(0, 10);
  downloadCsv(`eureka-usage-report-${date}.csv`, rows);
}
