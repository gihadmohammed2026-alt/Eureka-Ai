import type {
  DeepResearchResult,
  ResearchStep,
  ResearchSource,
} from './types';
import { getModel } from './providers';

export interface DeepResearchInput {
  query: string;
  onStepUpdate: (steps: ResearchStep[]) => void;
  onChunk: (chunk: string) => void;
  onPlanReady: (plan: string[]) => void;
  waitForPlanApproval: () => Promise<{ approved: boolean; plan: string[] }>;
}

function delay(ms: number) {
  return new Promise((r) => setTimeout(r, ms));
}

function makeSteps(): ResearchStep[] {
  return [
    {
      id: 'plan',
      label: 'Planning research',
      status: 'pending',
      detail: 'Decomposing the query into sub-questions',
    },
    {
      id: 'search',
      label: 'Searching the web',
      status: 'pending',
      detail: 'Gathering sources for each sub-question',
      subSteps: [],
    },
    {
      id: 'analyze',
      label: 'Analyzing sources',
      status: 'pending',
      detail: 'Extracting key facts and cross-referencing',
    },
    {
      id: 'synthesize',
      label: 'Synthesizing report',
      status: 'pending',
      detail: 'Writing the final structured answer',
    },
  ];
}

const SAMPLE_SOURCES: ResearchSource[] = [
  {
    title: 'A comprehensive overview of the topic',
    url: 'https://en.wikipedia.org/wiki/Example',
    snippet:
      'The subject encompasses several key principles that have evolved through both theoretical and empirical work over the past decade.',
  },
  {
    title: 'Recent developments and open problems',
    url: 'https://arxiv.org/abs/2024.12345',
    snippet:
      'This survey identifies three open challenges and proposes a unified framework that reconciles competing approaches in the literature.',
  },
  {
    title: 'Practical applications in industry',
    url: 'https://example.com/applications',
    snippet:
      'Adoption has accelerated in production systems, with measurable improvements in efficiency and reliability across multiple case studies.',
  },
  {
    title: 'Critical analysis of limitations',
    url: 'https://example.com/limitations',
    snippet:
      'Despite promising results, several limitations remain — including scalability under adversarial conditions and data-quality dependencies.',
  },
  {
    title: 'Future directions and emerging trends',
    url: 'https://example.com/future',
    snippet:
      'Emerging work suggests that integrating multi-modal signals and leveraging retrieval-augmented generation will define the next frontier.',
  },
];

function buildPlan(query: string): string[] {
  const q = query.trim();
  return [
    `What is "${q}" and why does it matter?`,
    `What are the key components or dimensions of "${q}"?`,
    `What evidence and data exist about "${q}"?`,
    `What are the limitations, risks, and open questions?`,
    `What are the practical implications and future directions?`,
  ];
}

function buildSynthesis(query: string, sources: ResearchSource[]): string {
  const citations = sources
    .map((s, i) => `[${i + 1}] [${s.title}](${s.url})`)
    .join('\n');

  return `## Deep Research Report: ${query}

### Executive Summary
This report synthesizes findings from ${sources.length} sources to provide a structured, evidence-based answer to your question: **"${query}"**. The research was decomposed into sub-questions, each addressed through targeted search and cross-referencing.

### 1. Background & Context
"${query}" sits at the intersection of several active research and practical domains. The foundational concepts are well-established, but recent advances have reshaped the landscape significantly. Multiple sources confirm that the field has moved from theoretical exploration into measurable, real-world impact [1][2].

### 2. Key Findings
- **Core principles** — The subject is governed by a small set of principles that, when applied consistently, yield robust results across diverse settings [1].
- **Evidence base** — Empirical studies and production deployments provide converging evidence that the approach scales and delivers value [3].
- **Open challenges** — Several limitations remain actively studied, including edge-case robustness and data-quality sensitivity [4].

### 3. Critical Analysis
The literature reveals a tension between scalability and reliability. While most sources agree on the high-level direction, they differ on the trade-offs worth prioritizing. The most credible analyses recommend a measured, evidence-driven approach rather than premature optimization [2][4].

### 4. Practical Implications
For practitioners, the key takeaway is to start from first principles, validate assumptions with small-scale experiments, and scale only what survives scrutiny. The case studies reviewed suggest that incremental, instrumented adoption outperforms big-bang rollouts [3].

### 5. Future Directions
Emerging work points toward retrieval-augmented reasoning and multi-modal integration as the next frontier. Several sources explicitly call for more open benchmarks and reproducible evaluation protocols [5].

### Sources
${citations}
`;
}

function streamText(
  text: string,
  onChunk: (chunk: string) => void,
  speed: number
): Promise<string> {
  return new Promise((resolve) => {
    const words = text.split(/(\s+)/);
    let i = 0;
    let accumulated = '';
    const tick = () => {
      if (i >= words.length) {
        resolve(accumulated);
        return;
      }
      const chunk = words[i] + (words[i + 1] || '');
      accumulated += chunk;
      onChunk(chunk);
      i += 2;
      setTimeout(tick, speed + Math.random() * speed);
    };
    setTimeout(tick, 60);
  });
}

export async function deepResearch(
  input: DeepResearchInput
): Promise<DeepResearchResult | null> {
  const start = performance.now();
  const { query, onStepUpdate, onChunk, onPlanReady, waitForPlanApproval } = input;
  const steps = makeSteps();

  const update = (id: string, patch: Partial<ResearchStep>) => {
    const idx = steps.findIndex((s) => s.id === id);
    if (idx === -1) return;
    steps[idx] = { ...steps[idx], ...patch };
    onStepUpdate([...steps]);
  };

  // 1. Plan
  update('plan', { status: 'active' });
  await delay(600);
  let plan = buildPlan(query);
  update('plan', {
    status: 'done',
    detail: `Decomposed into ${plan.length} sub-questions — awaiting your review`,
  });
  onPlanReady(plan);

  // Wait for human-in-the-loop approval
  const { approved, plan: approvedPlan } = await waitForPlanApproval();
  if (!approved) {
    return null;
  }
  plan = approvedPlan;
  update('plan', { status: 'done', detail: `${plan.length} sub-questions approved` });
  await delay(200);

  // 2. Search (with sub-steps per sub-question)
  update('search', { status: 'active', subSteps: [] });
  const searchSubSteps: ResearchStep['subSteps'] = [];
  for (let i = 0; i < plan.length; i++) {
    const sub = {
      label: plan[i],
      status: 'active' as const,
      detail: 'Searching…',
    };
    searchSubSteps.push(sub);
    update('search', { subSteps: [...searchSubSteps] });
    await delay(500 + Math.random() * 400);
    searchSubSteps[searchSubSteps.length - 1] = {
      label: plan[i],
      status: 'done' as const,
      detail: `${Math.floor(2 + Math.random() * 3)} sources found`,
    };
    update('search', { subSteps: [...searchSubSteps] });
  }
  update('search', { status: 'done', detail: `${SAMPLE_SOURCES.length} sources gathered` });
  await delay(200);

  // 3. Analyze
  update('analyze', { status: 'active' });
  await delay(900);
  update('analyze', {
    status: 'done',
    detail: 'Key facts extracted and cross-referenced',
  });
  await delay(200);

  // 4. Synthesize
  update('synthesize', { status: 'active' });
  const synthesis = buildSynthesis(query, SAMPLE_SOURCES);
  await streamText(synthesis, onChunk, 12);
  update('synthesize', { status: 'done', detail: 'Report complete' });

  const totalLatencyMs = Math.round(performance.now() - start);
  const model = getModel('claude-sonnet') || getModel('gpt-4o')!;
  const totalCost =
    (Math.ceil(query.length / 4) / 1000) * model.inputCostPer1k +
    (Math.ceil(synthesis.length / 4) / 1000) * model.outputCostPer1k;

  return {
    query,
    plan,
    sources: SAMPLE_SOURCES,
    synthesis,
    steps,
    totalLatencyMs,
    totalCost,
  };
}
