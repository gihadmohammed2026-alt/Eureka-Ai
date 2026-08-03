import { z } from 'zod';

export const runtime = 'nodejs';

const requestSchema = z.object({
  query: z.string().min(3).max(20_000),
  plan: z.array(z.string().min(3).max(2_000)).min(1).max(10),
});

interface UrlCitation {
  type: 'url_citation';
  url_citation: {
    url: string;
    title?: string;
    content?: string;
  };
}

export async function POST(request: Request) {
  const apiKey = process.env.OPENROUTER_API_KEY;
  if (!apiKey) {
    return Response.json({ error: 'OpenRouter is not configured' }, { status: 503 });
  }

  const parsed = requestSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return Response.json({ error: 'Invalid research request' }, { status: 400 });
  }

  const { query, plan } = parsed.data;
  const upstream = await fetch('https://openrouter.ai/api/v1/chat/completions', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
      'HTTP-Referer': process.env.NEXT_PUBLIC_APP_URL ?? 'http://localhost:3000',
      'X-OpenRouter-Title': 'Eureka AI',
    },
    body: JSON.stringify({
      model: 'openrouter/auto',
      messages: [
        {
          role: 'system',
          content: 'You are Eureka Research. Produce a rigorous Markdown report using current web evidence. Distinguish facts from inference, include limitations, and cite every time-sensitive claim with a descriptive Markdown link. Do not invent sources.',
        },
        {
          role: 'user',
          content: `Research question: ${query}\n\nApproved research plan:\n${plan.map((item, index) => `${index + 1}. ${item}`).join('\n')}\n\nWrite an executive summary, findings organized around the plan, critical analysis, practical implications, limitations, and a concise conclusion.`,
        },
      ],
      tools: [{
        type: 'openrouter:web_search',
        parameters: {
          engine: 'auto',
          max_results: 5,
          max_total_results: 15,
          search_context_size: 'medium',
        },
      }],
    }),
  });

  const data = await upstream.json().catch(() => null) as {
    error?: { message?: string };
    choices?: Array<{
      message?: { content?: string; annotations?: UrlCitation[] };
    }>;
    usage?: { prompt_tokens?: number; completion_tokens?: number; cost?: number };
  } | null;

  if (!upstream.ok || !data?.choices?.[0]?.message?.content) {
    return Response.json(
      { error: data?.error?.message ?? `OpenRouter research failed (${upstream.status})` },
      { status: upstream.status || 502 }
    );
  }

  const message = data.choices[0].message;
  const sources = (message.annotations ?? [])
    .filter((annotation) => annotation.type === 'url_citation' && annotation.url_citation?.url)
    .map((annotation) => ({
      title: annotation.url_citation.title || new URL(annotation.url_citation.url).hostname,
      url: annotation.url_citation.url,
      snippet: annotation.url_citation.content?.slice(0, 320) || 'Source cited in the research report.',
    }))
    .filter((source, index, all) => all.findIndex((item) => item.url === source.url) === index);

  return Response.json({
    synthesis: message.content,
    sources,
    usage: data.usage ?? null,
  });
}
