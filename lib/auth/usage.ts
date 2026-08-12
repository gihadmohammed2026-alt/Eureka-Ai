import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'fs';
import path from 'path';

const DATA_DIR = path.join(process.cwd(), 'data');
const FILE = path.join(DATA_DIR, 'usage.json');
export interface StoredUsageEvent { id: string; email: string; team: string | null; conversation_id: string | null; category: string | null; complexity: string | null; provider: string | null; model: string | null; input_tokens: number; output_tokens: number; total_tokens: number; cost: number; baseline_cost: number; savings: number; cache_hit: boolean; skill_hit: boolean; fallback_triggered: boolean; latency_ms: number; created_at: string; }
function read(): StoredUsageEvent[] { if (!existsSync(FILE)) return []; try { return JSON.parse(readFileSync(FILE, 'utf8')) as StoredUsageEvent[]; } catch { return []; } }
function write(items: StoredUsageEvent[]) { if (!existsSync(DATA_DIR)) mkdirSync(DATA_DIR, { recursive: true }); const temp = `${FILE}.tmp`; writeFileSync(temp, JSON.stringify(items.slice(-20000), null, 2), 'utf8'); renameSync(temp, FILE); }
export function addUsageEvent(event: Omit<StoredUsageEvent, 'id' | 'created_at'>) { const stored = { ...event, id: crypto.randomUUID(), created_at: new Date().toISOString() }; write([...read(), stored]); return stored; }
export function listUsageEvents() { return read(); }
export function monthlySpend(email: string) { const start = new Date(); start.setUTCDate(1); start.setUTCHours(0, 0, 0, 0); return read().filter((event) => event.email === email.toLowerCase() && new Date(event.created_at) >= start).reduce((sum, event) => sum + Number(event.cost), 0); }
