import type { DeepResearchResult, ResearchStep } from './types';

export interface WorkspaceArtifact {
  id: string;
  title: string;
  kind: 'report' | 'code' | 'table' | 'text';
  content: string;
  createdAt: number;
}

export interface MemoryItem {
  id: string;
  content: string;
  category: 'preference' | 'context' | 'instruction';
  createdAt: number;
}

export interface SavedResearchRun {
  id: string;
  query: string;
  plan: string[];
  steps: ResearchStep[];
  status: 'paused' | 'complete';
  result?: DeepResearchResult;
  updatedAt: number;
}

export interface WorkspaceSkill {
  id: string;
  title: string;
  description: string;
  category: string;
  prompt: string;
}

const RUN_KEY = 'eureka-research-run';
const MEMORY_KEY = 'eureka-user-memory';

export const WORKSPACE_SKILLS: WorkspaceSkill[] = [
  { id: 'research-brief', title: 'Research brief', description: 'Build an evidence-backed brief with risks and recommendations.', category: 'Research', prompt: 'Research this topic and create an executive brief with current evidence, key findings, risks, limitations, and recommended next steps:\n\n' },
  { id: 'product-comparison', title: 'Product comparison', description: 'Compare alternatives using consistent decision criteria.', category: 'Strategy', prompt: 'Compare these products using capabilities, pricing, implementation effort, risks, and best-fit use cases. End with a recommendation:\n\n' },
  { id: 'code-review', title: 'Code review', description: 'Find defects, security risks, and missing tests.', category: 'Engineering', prompt: 'Review the following code. Prioritize correctness bugs, security risks, regressions, performance issues, and missing tests. Include concrete fixes:\n\n' },
  { id: 'data-analysis', title: 'Data analysis', description: 'Analyze attached CSV or JSON data and surface decisions.', category: 'Analysis', prompt: 'Analyze the attached data. Explain data quality, important patterns, anomalies, metrics, and actionable conclusions. Use tables where useful.\n\n' },
  { id: 'write-report', title: 'Professional report', description: 'Turn notes into a structured, decision-ready report.', category: 'Writing', prompt: 'Turn the following material into a professional report with an executive summary, findings, analysis, recommendations, and next steps:\n\n' },
  { id: 'summarize', title: 'Smart summary', description: 'Extract decisions, evidence, risks, and action items.', category: 'Productivity', prompt: 'Summarize the following content. Separate key points, decisions, supporting evidence, risks, open questions, and action items:\n\n' },
];

function read<T>(key: string, fallback: T): T {
  if (typeof window === 'undefined') return fallback;
  try {
    const value = window.localStorage.getItem(key);
    return value ? JSON.parse(value) as T : fallback;
  } catch {
    return fallback;
  }
}

export function saveResearchRun(run: SavedResearchRun) {
  window.localStorage.setItem(RUN_KEY, JSON.stringify(run));
}

export function getSavedResearchRun(): SavedResearchRun | null {
  return read<SavedResearchRun | null>(RUN_KEY, null);
}

export function clearSavedResearchRun() {
  window.localStorage.removeItem(RUN_KEY);
}

export function listMemoryItems(): MemoryItem[] {
  return read<MemoryItem[]>(MEMORY_KEY, []);
}

export function addMemoryItem(content: string, category: MemoryItem['category']): MemoryItem {
  const item = { id: crypto.randomUUID(), content, category, createdAt: Date.now() };
  window.localStorage.setItem(MEMORY_KEY, JSON.stringify([item, ...listMemoryItems()]));
  return item;
}

export function deleteMemoryItem(id: string) {
  window.localStorage.setItem(MEMORY_KEY, JSON.stringify(listMemoryItems().filter((item) => item.id !== id)));
}

export function clearMemoryItems() {
  window.localStorage.removeItem(MEMORY_KEY);
}

export function memoryContext(): string {
  const items = listMemoryItems();
  if (items.length === 0) return '';
  return `\n\nUser-approved memory:\n${items.map((item) => `- [${item.category}] ${item.content}`).join('\n')}`;
}

export function resultToArtifact(result: DeepResearchResult): WorkspaceArtifact {
  return { id: crypto.randomUUID(), title: `Research: ${result.query.slice(0, 64)}`, kind: 'report', content: result.synthesis, createdAt: Date.now() };
}