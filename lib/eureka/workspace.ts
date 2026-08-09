import type { DeepResearchResult, ResearchStep } from './types';
import { getOwnedStorageKey } from '../db-safe';

export interface WorkspaceArtifact { id: string; title: string; kind: 'report' | 'code' | 'table' | 'text'; content: string; createdAt: number; }
export interface MemoryItem { id: string; content: string; category: 'preference' | 'context' | 'instruction'; createdAt: number; }
export interface SavedResearchRun { id: string; query: string; plan: string[]; steps: ResearchStep[]; status: 'paused' | 'complete'; result?: DeepResearchResult; updatedAt: number; }
export interface ResearchSettings { depth: 'quick' | 'balanced' | 'deep'; language: string; country: string; timeframe: string; maxSources: number; maxCost: number; requireApproval: boolean; }
export interface KnowledgeItem { id: string; name: string; content: string; type: string; createdAt: number; }
export interface ScheduledTask { id: string; title: string; prompt: string; frequency: 'daily' | 'weekly' | 'monthly'; enabled: boolean; nextRun: number; createdAt: number; }
export interface CustomSkill { id: string; name: string; description: string; instructions: string; enabled: boolean; createdAt: number; }

const RUN_KEY = 'eureka-research-run';
const MEMORY_KEY = 'eureka-user-memory';
const SETTINGS_KEY = 'eureka-research-settings-v1';
const KNOWLEDGE_KEY = 'eureka-knowledge-v1';
const SCHEDULE_KEY = 'eureka-schedules-v1';
const CUSTOM_SKILLS_KEY = 'eureka-custom-skills-v1';

export const DEFAULT_RESEARCH_SETTINGS: ResearchSettings = { depth: 'balanced', language: 'Auto', country: 'Global', timeframe: 'Any time', maxSources: 12, maxCost: 0, requireApproval: true };

function read<T>(key: string, fallback: T): T { if (typeof window === 'undefined') return fallback; try { const value = window.localStorage.getItem(getOwnedStorageKey(key)); return value ? JSON.parse(value) as T : fallback; } catch { return fallback; } }
function write<T>(key: string, value: T) { if (typeof window !== 'undefined') window.localStorage.setItem(getOwnedStorageKey(key), JSON.stringify(value)); }
export function saveResearchRun(run: SavedResearchRun) { write(RUN_KEY, run); }
export function getSavedResearchRun(): SavedResearchRun | null { return read<SavedResearchRun | null>(RUN_KEY, null); }
export function clearSavedResearchRun() { window.localStorage.removeItem(getOwnedStorageKey(RUN_KEY)); }
export function listMemoryItems(): MemoryItem[] { return read<MemoryItem[]>(MEMORY_KEY, []); }
export function addMemoryItem(content: string, category: MemoryItem['category']): MemoryItem { const item = { id: crypto.randomUUID(), content, category, createdAt: Date.now() }; write(MEMORY_KEY, [item, ...listMemoryItems()]); return item; }
export function deleteMemoryItem(id: string) { write(MEMORY_KEY, listMemoryItems().filter((item) => item.id !== id)); }
export function clearMemoryItems() { window.localStorage.removeItem(getOwnedStorageKey(MEMORY_KEY)); }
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
export function listCustomSkills(): CustomSkill[] { return read(CUSTOM_SKILLS_KEY, []); }
export function saveCustomSkill(input: { name: string; description: string; instructions: string }): CustomSkill { const value: CustomSkill = { ...input, enabled: true, id: crypto.randomUUID(), createdAt: Date.now() }; write(CUSTOM_SKILLS_KEY, [value, ...listCustomSkills()]); return value; }
export function deleteCustomSkill(id: string) { write(CUSTOM_SKILLS_KEY, listCustomSkills().filter((item) => item.id !== id)); }
export function setCustomSkillEnabled(id: string, enabled: boolean) { write(CUSTOM_SKILLS_KEY, listCustomSkills().map((item) => item.id === id ? { ...item, enabled } : item)); }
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
