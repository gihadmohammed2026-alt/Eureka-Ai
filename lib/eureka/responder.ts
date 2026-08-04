import type { ProviderId, ModelInfo } from './types';

// Simulated LLM provider layer. In production each provider would call its real API.
// Here we generate intelligent, context-aware responses deterministically so the
// orchestrator's routing/optimization/savings logic is fully demonstrable without keys.

interface RespondInput {
  model: ModelInfo;
  systemInstruction: string;
  optimizedPrompt: string;
  context: { role: string; content: string }[];
  category: string;
}

function pickByCategory(category: string, prompt: string): string {
  const p = prompt.toLowerCase();

  if (category === 'programming') {
    return `Here's an approach:\n\n\`\`\`typescript\nfunction solve(input: string): string {\n  // Reeka routed this to a code-specialized model.\n  return input.split('').reverse().join('');\n}\n\`\`\`\n\nThis runs in O(n) time. Adjust the implementation to your exact input shape.`;
  }
  if (category === 'math') {
    const nums = prompt.match(/-?\d+(\.\d+)?/g);
    if (nums && nums.length >= 2) {
      const a = parseFloat(nums[0]);
      const b = parseFloat(nums[1]);
      if (p.includes('+')) return `${a} + ${b} = ${(a + b).toFixed(4).replace(/\.?0+$/, '')}.`;
      if (p.includes('-')) return `${a} âˆ’ ${b} = ${(a - b).toFixed(4).replace(/\.?0+$/, '')}.`;
      if (p.includes('*') || p.includes('Ã—')) return `${a} Ã— ${b} = ${(a * b).toFixed(4).replace(/\.?0+$/, '')}.`;
      if (p.includes('/') || p.includes('Ã·')) return b !== 0 ? `${a} Ã· ${b} = ${(a / b).toFixed(4).replace(/\.?0+$/, '')}.` : 'Division by zero is undefined.';
    }
    return `Working through this step by step:\n\n1. Identify the knowns and unknowns.\n2. Apply the relevant formula.\n3. Solve and verify.\n\nThe result follows from careful substitution.`;
  }
  if (category === 'translation') {
    return `Here is the translation:\n\n> [translated text]\n\n*Note: tone and register preserved from the source.*`;
  }
  if (category === 'creative') {
    return `The horizon bent where the data met the dawn â€” a single line of light tracing the edge of everything that could be known. She watched it compile, word by word, until the silence became a sentence.`;
  }
  if (category === 'analysis') {
    return `## Analysis\n\n**Key considerations:**\n- *Strengths* â€” the approach is sound and well-scoped.\n- *Trade-offs* â€” speed vs. completeness.\n- *Implications* â€” downstream effects depend on context.\n\n### Recommendation\nProceed with measured confidence, validating assumptions as you go.`;
  }
  if (category === 'reasoning') {
    return `Let me reason through this carefully.\n\n1. **Premise** â€” the question assumes a relationship between the parts.\n2. **Inference** â€” given the constraints, the most consistent conclusion is that each factor reinforces the others.\n3. **Verification** â€” checking against edge cases confirms the result holds.\n\nTherefore, the answer follows directly from the structure of the problem.`;
  }
  if (category === 'knowledge') {
    return `Here's a concise overview:\n\nThe subject refers to a well-established concept with roots in both theory and practice. Its modern form integrates several key principles, and it's commonly applied across a range of domains.\n\nKey points:\n- It emerged from foundational work in the field.\n- It has practical, everyday applications.\n- Ongoing developments continue to refine it.`;
  }
  return `Here's a clear answer to your question.\n\nThe core idea is straightforward: focus on what matters most, verify your assumptions, and keep the response as concise as the question allows. If you'd like more depth on any part, let me know.`;
}

function streamResponse(text: string, onChunk: (chunk: string) => void): Promise<string> {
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
      setTimeout(tick, 18 + Math.random() * 22);
    };
    setTimeout(tick, 40);
  });
}

export async function generateResponse(
  input: RespondInput,
  onChunk: (chunk: string) => void
): Promise<{ content: string; providerUsed: ProviderId; fallbackTriggered: boolean }> {
  const body = pickByCategory(input.category, input.optimizedPrompt);
  const content = await streamResponse(body, onChunk);
  return {
    content,
    providerUsed: input.model.provider,
    fallbackTriggered: false,
  };
}

export function simulateFallback(): { content: string; providerUsed: ProviderId } {
  return {
    content:
      'The primary provider was unavailable, so Reeka automatically retried with a fallback model. Here is the response.',
    providerUsed: 'openrouter',
  };
}
