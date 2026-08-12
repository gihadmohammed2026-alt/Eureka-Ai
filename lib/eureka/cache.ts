import type { CacheResult } from './types';
import { getOwnedStorageKey } from '../db-safe';

// Simple in-memory semantic-ish cache using normalized token shingles + Jaccard similarity.
// In production this would use Redis + a vector database; here we keep it client-side
// and durable via localStorage so it persists across reloads.

const STORAGE_KEY = 'eureka_cache_v1';
const SIMILARITY_THRESHOLD = 0.82;

interface CacheEntry {
  key: string;
  normalized: string;
  answer: string;
  tokensSaved: number;
  costSaved: number;
  createdAt: number;
  hits: number;
}

function loadCache(): CacheEntry[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = localStorage.getItem(getOwnedStorageKey(STORAGE_KEY));
    return raw ? (JSON.parse(raw) as CacheEntry[]) : [];
  } catch {
    return [];
  }
}

function saveCache(cache: CacheEntry[]): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(getOwnedStorageKey(STORAGE_KEY), JSON.stringify(cache.slice(0, 200)));
  } catch {
    // storage full — ignore
  }
}

function normalize(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function shingles(text: string, k = 2): Set<string> {
  const words = text.split(' ').filter(Boolean);
  if (words.length < k) return new Set(words);
  const set = new Set<string>();
  for (let i = 0; i <= words.length - k; i++) {
    set.add(words.slice(i, i + k).join(' '));
  }
  return set;
}

function jaccard(a: Set<string>, b: Set<string>): number {
  if (a.size === 0 && b.size === 0) return 0;
  let intersection = 0;
  a.forEach((item) => { if (b.has(item)) intersection++; });
  const union = a.size + b.size - intersection;
  return union === 0 ? 0 : intersection / union;
}

// Failure messages (current and legacy wording) must never be served from
// cache as if they were real answers — otherwise a single transient upstream
// error gets replayed forever for every similar prompt. This also purges
// entries poisoned before this check existed.
function looksLikeFailure(answer: string): boolean {
  return /^Reeka (couldn't|could not) (answer|generate)/i.test(answer.trim());
}

export function checkCache(
  prompt: string,
  estimatedCost: number
): CacheResult {
  const rawCache = loadCache();
  const cache = rawCache.filter((entry) => !looksLikeFailure(entry.answer));
  if (cache.length !== rawCache.length) saveCache(cache);
  const normalized = normalize(prompt);
  const queryShingles = shingles(normalized);

  let best: CacheEntry | undefined;
  let bestScore = 0;
  for (const entry of cache) {
    const score = jaccard(queryShingles, shingles(entry.normalized));
    if (score > bestScore) {
      bestScore = score;
      best = entry;
    }
  }

  if (best && bestScore >= SIMILARITY_THRESHOLD) {
    best.hits += 1;
    saveCache(cache);
    return {
      hit: true,
      key: best.key,
      answer: best.answer,
      tokensSaved: best.tokensSaved,
      costSaved: best.costSaved,
    };
  }

  return { hit: false, key: normalized };
}

export function storeInCache(
  prompt: string,
  answer: string,
  tokensSaved: number,
  costSaved: number
): void {
  if (looksLikeFailure(answer)) return;
  const cache = loadCache();
  const normalized = normalize(prompt);
  // Avoid duplicates
  if (cache.some((e) => e.normalized === normalized)) return;
  cache.unshift({
    key: normalized.slice(0, 60),
    normalized,
    answer,
    tokensSaved,
    costSaved,
    createdAt: Date.now(),
    hits: 0,
  });
  saveCache(cache);
}

export function clearCache(): void {
  if (typeof window === 'undefined') return;
  localStorage.removeItem(getOwnedStorageKey(STORAGE_KEY));
}

export function getCacheStats(): { entries: number; totalHits: number } {
  const cache = loadCache();
  return {
    entries: cache.length,
    totalHits: cache.reduce((sum, e) => sum + e.hits, 0),
  };
}
