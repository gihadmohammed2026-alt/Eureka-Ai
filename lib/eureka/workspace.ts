import type { DeepResearchResult, ResearchStep } from './types';

export interface WorkspaceArtifact { id: string; title: string; kind: 'report' | 'code' | 'table' | 'text'; content: string; createdAt: number; }
export interface MemoryItem { id: string; content: string; category: 'preference' | 'context' | 'instruction'; createdAt: number; }
export interface SavedResearchRun { id: string; query: string; plan: string[]; steps: ResearchStep[]; status: 'paused' | 'complete'; result?: DeepResearchResult; updatedAt: number; }
export interface WorkspaceSkill { id: string; title: string; description: string; category: string; prompt: string; }
export interface ResearchSettings { depth: 'quick' | 'balanced' | 'deep'; language: string; country: string; timeframe: string; maxSources: number; maxCost: number; requireApproval: boolean; }
export interface KnowledgeItem { id: string; name: string; content: string; type: string; createdAt: number; }
export interface ScheduledTask { id: string; title: string; prompt: string; frequency: 'daily' | 'weekly' | 'monthly'; enabled: boolean; nextRun: number; createdAt: number; }

const RUN_KEY = 'eureka-research-run';
const MEMORY_KEY = 'eureka-user-memory';
const SETTINGS_KEY = 'eureka-research-settings-v1';
const KNOWLEDGE_KEY = 'eureka-knowledge-v1';
const SCHEDULE_KEY = 'eureka-schedules-v1';

export const DEFAULT_RESEARCH_SETTINGS: ResearchSettings = { depth: 'balanced', language: 'Auto', country: 'Global', timeframe: 'Any time', maxSources: 12, maxCost: 0, requireApproval: true };
export const WORKSPACE_SKILLS: WorkspaceSkill[] = [
  { id: 'research-brief', title: 'Research brief', description: 'Build an evidence-backed brief with risks and recommendations.', category: 'Research', prompt: 'Research this topic and create an executive brief with current evidence, key findings, risks, limitations, and recommended next steps:\n\n' },
  { id: 'product-comparison', title: 'Product comparison', description: 'Compare alternatives using consistent decision criteria.', category: 'Strategy', prompt: 'Compare these products using capabilities, pricing, implementation effort, risks, and best-fit use cases. End with a recommendation:\n\n' },
  { id: 'code-review', title: 'Code review', description: 'Find defects, security risks, and missing tests.', category: 'Engineering', prompt: 'Review the following code. Prioritize correctness bugs, security risks, regressions, performance issues, and missing tests. Include concrete fixes:\n\n' },
  { id: 'data-analysis', title: 'Data analysis', description: 'Analyze attached CSV or JSON data and surface decisions.', category: 'Analysis', prompt: 'Analyze the attached data. Explain data quality, important patterns, anomalies, metrics, and actionable conclusions. Use tables where useful.\n\n' },
  { id: 'write-report', title: 'Professional report', description: 'Turn notes into a structured, decision-ready report.', category: 'Writing', prompt: 'Turn the following material into a professional report with an executive summary, findings, analysis, recommendations, and next steps:\n\n' },
  { id: 'summarize', title: 'Smart summary', description: 'Extract decisions, evidence, risks, and action items.', category: 'Productivity', prompt: 'Summarize the following content. Separate key points, decisions, supporting evidence, risks, open questions, and action items:\n\n' },
];

function read<T>(key: string, fallback: T): T { if (typeof window === 'undefined') return fallback; try { const value = window.localStorage.getItem(key); return value ? JSON.parse(value) as T : fallback; } catch { return fallback; } }
function write<T>(key: string, value: T) { if (typeof window !== 'undefined') window.localStorage.setItem(key, JSON.stringify(value)); }
export function saveResearchRun(run: SavedResearchRun) { write(RUN_KEY, run); }
export function getSavedResearchRun(): SavedResearchRun | null { return read<SavedResearchRun | null>(RUN_KEY, null); }
export function clearSavedResearchRun() { window.localStorage.removeItem(RUN_KEY); }
export function listMemoryItems(): MemoryItem[] { return read<MemoryItem[]>(MEMORY_KEY, []); }
export function addMemoryItem(content: string, category: MemoryItem['category']): MemoryItem { const item = { id: crypto.randomUUID(), content, category, createdAt: Date.now() }; write(MEMORY_KEY, [item, ...listMemoryItems()]); return item; }
export function deleteMemoryItem(id: string) { write(MEMORY_KEY, listMemoryItems().filter((item) => item.id !== id)); }
export function clearMemoryItems() { window.localStorage.removeItem(MEMORY_KEY); }
export function memoryContext(): string { const items = listMemoryItems(); if (!items.length) return ''; return `\n\nUser-approved memory:\n${items.map((item) => `- [${item.category}] ${item.content}`).join('\n')}`; }
export function getResearchSettings(): ResearchSettings { return read(SETTINGS_KEY, DEFAULT_RESEARCH_SETTINGS); }
export function saveResearchSettings(settings: ResearchSettings) { write(SETTINGS_KEY, settings); }
export function listKnowledgeItems(): KnowledgeItem[] { return read(KNOWLEDGE_KEY, []); }
export function saveKnowledgeItem(item: Omit<KnowledgeItem, 'id' | 'createdAt'>): KnowledgeItem { const value = { ...item, id: crypto.randomUUID(), createdAt: Date.now() }; write(KNOWLEDGE_KEY, [value, ...listKnowledgeItems()].slice(0, 30)); return value; }
export function deleteKnowledgeItem(id: string) { write(KNOWLEDGE_KEY, listKnowledgeItems().filter((item) => item.id !== id)); }
export function knowledgeContext(): string { const items = listKnowledgeItems(); if (!items.length) return ''; return `\n\nApproved knowledge library:\n${items.map((item) => `--- ${item.name} ---\n${item.content.slice(0, 12000)}`).join('\n')}`; }
export function listScheduledTasks(): ScheduledTask[] { return read(SCHEDULE_KEY, []); }
export function saveScheduledTask(task: Omit<ScheduledTask, 'id' | 'createdAt' | 'nextRun'>): ScheduledTask { const day = 86400000; const nextRun = Date.now() + (task.frequency === 'daily' ? day : task.frequency === 'weekly' ? day * 7 : day * 30); const value = { ...task, id: crypto.randomUUID(), createdAt: Date.now(), nextRun }; write(SCHEDULE_KEY, [value, ...listScheduledTasks()]); return value; }
export function deleteScheduledTask(id: string) { write(SCHEDULE_KEY, listScheduledTasks().filter((item) => item.id !== id)); }
export function resultToArtifact(result: DeepResearchResult): WorkspaceArtifact { return { id: crypto.randomUUID(), title: `Research: ${result.query.slice(0, 64)}`, kind: 'report', content: result.synthesis, createdAt: Date.now() }; }
export function advanceScheduledTask(id: string): ScheduledTask | null {
  const items = listScheduledTasks();
  const current = items.find((item) => item.id === id);
  if (!current) return null;
  const day = 86400000;
  const nextRun = Date.now() + (current.frequency === 'daily' ? day : current.frequency === 'weekly' ? day * 7 : day * 30);
  const updated = { ...current, nextRun };
  write(SCHEDULE_KEY, items.map((item) => item.id === id ? updated : item));
  return updated;
}
