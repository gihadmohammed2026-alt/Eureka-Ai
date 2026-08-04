import type { DeepResearchResult, ResearchStep, ResearchSource } from './types';
import { getResearchSettings, knowledgeContext } from './workspace';

export interface DeepResearchInput {
  query: string;
  onStepUpdate: (steps: ResearchStep[]) => void;
  onChunk: (chunk: string) => void;
  onPlanReady: (plan: string[]) => void;
  waitForPlanApproval: () => Promise<{ approved: boolean; plan: string[] }>;
  signal?: AbortSignal;
  resumePlan?: string[];
  context?: string;
}

const makeSteps = (): ResearchStep[] => [
  { id: 'plan', label: 'Planning research', status: 'pending', detail: 'Decomposing the query into sub-questions' },
  { id: 'search', label: 'Searching the web', status: 'pending', detail: 'Gathering current sources' },
  { id: 'analyze', label: 'Analyzing sources', status: 'pending', detail: 'Cross-referencing evidence' },
  { id: 'synthesize', label: 'Synthesizing report', status: 'pending', detail: 'Writing the final structured answer' },
];

function buildPlan(query: string): string[] {
  const subject = query.trim();
  return [
    `Define the scope and current context of "${subject}".`,
    `Identify the strongest available evidence and key findings about "${subject}".`,
    'Compare major perspectives, trade-offs, or alternatives.',
    'Assess limitations, risks, and unresolved questions.',
    'Summarize practical implications and recommended next steps.',
  ];
}

function demoReport(query: string): string {
  return `## Demo research preview: ${query}\n\nLive web research is not configured in this environment. Add an \`OPENROUTER_API_KEY\` to run evidence-backed research with real citations.\n\n### What Reeka will do\n\n- Search current web sources against the approved plan.\n- Cross-reference evidence and distinguish facts from inference.\n- Produce a structured report with clickable citations and limitations.\n\nNo sample sources are shown because they could be mistaken for verified research.`;
}

async function emit(text: string, onChunk: (chunk: string) => void, signal?: AbortSignal) {
  const chunks = text.match(/.{1,32}(?:\s|$)/g) ?? [text];
  for (const chunk of chunks) {
    if (signal?.aborted) throw new DOMException('Research paused', 'AbortError');
    onChunk(chunk);
    await new Promise((resolve) => setTimeout(resolve, 8));
  }
}

export async function deepResearch(input: DeepResearchInput): Promise<DeepResearchResult | null> {
  const startedAt = performance.now();
  const { query, onStepUpdate, onChunk, onPlanReady, waitForPlanApproval, signal, resumePlan, context } = input;
  const settings = getResearchSettings();
  const steps = makeSteps();
  const update = (id: string, patch: Partial<ResearchStep>) => {
    const index = steps.findIndex((step) => step.id === id);
    if (index < 0) return;
    steps[index] = { ...steps[index], ...patch };
    onStepUpdate([...steps]);
  };

  update('plan', { status: 'active' });
  let plan = resumePlan?.length ? resumePlan : buildPlan(query);
  update('plan', { status: 'done', detail: `${plan.length} sub-questions ready for review` });
  onPlanReady(plan);
  const approval = await waitForPlanApproval();
  if (!approval.approved) return null;
  plan = approval.plan;
  update('plan', { status: 'done', detail: `${plan.length} sub-questions approved` });
  update('search', { status: 'active', detail: 'Running grounded web searches', subSteps: plan.map((label) => ({ label, status: 'active' })) });

  let synthesis: string;
  let sources: ResearchSource[] = [];
  let totalCost = 0;
  let liveModel = 'demo';
  let tokensUsed = 0;
  try {
    const response = await fetch('/api/research', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ query: `${query}${context ?? ''}${knowledgeContext()}`, plan, settings }),
      signal,
    });
    const data = await response.json().catch(() => null) as {
      error?: string;
      synthesis?: string;
      sources?: ResearchSource[];
      model?: string;
      usage?: { cost?: number; prompt_tokens?: number; completion_tokens?: number; total_tokens?: number };
    } | null;
    if (!response.ok || !data?.synthesis) throw new Error(data?.error ?? 'Research request failed');
    synthesis = data.synthesis;
    sources = data.sources ?? [];
    totalCost = data.usage?.cost ?? 0;
    liveModel = data.model ?? 'openrouter/free';
    tokensUsed = data.usage?.total_tokens ?? ((data.usage?.prompt_tokens ?? 0) + (data.usage?.completion_tokens ?? 0));
    update('search', { status: 'done', detail: `${sources.length} cited sources gathered`, subSteps: plan.map((label) => ({ label, status: 'done' })) });
    update('analyze', { status: 'done', detail: 'Evidence cross-referenced by the research model' });
  } catch (error) {
    if (error instanceof DOMException && error.name === 'AbortError') throw error;
    console.error('Live research unavailable; showing demo preview.', error);
    synthesis = demoReport(query);
    update('search', { status: 'skipped', detail: 'Live search needs an OpenRouter API key' });
    update('analyze', { status: 'skipped', detail: 'No unverified sources were generated' });
  }

  update('synthesize', { status: 'active' });
  await emit(synthesis, onChunk, signal);
  update('synthesize', { status: 'done', detail: 'Report complete' });
  return { query, plan, sources, synthesis, steps, totalLatencyMs: Math.round(performance.now() - startedAt), totalCost, model: liveModel, tokensUsed };
}
