import { z } from 'zod';
import { authorize } from '@/lib/auth/authorize';

export const runtime = 'nodejs';
const settingsSchema = z.object({ depth: z.enum(['quick','balanced','deep']).default('balanced'), language: z.string().max(80).default('Auto'), country: z.string().max(120).default('Global'), timeframe: z.string().max(120).default('Any time'), maxSources: z.number().int().min(3).max(30).default(12), maxCost: z.number().min(0).max(100).default(0), requireApproval: z.boolean().default(true) });
const requestSchema = z.object({ query: z.string().min(3).max(40_000), plan: z.array(z.string().min(3).max(2_000)).min(1).max(12), settings: settingsSchema.optional() });
interface UrlCitation { type: 'url_citation'; url_citation: { url: string; title?: string; content?: string; }; }

export async function POST(request: Request) {
  const authorization = await authorize('research.use');
  if (authorization.response) return authorization.response;
  const apiKey = process.env.OPENROUTER_API_KEY;
  if (!apiKey) return Response.json({ error: 'OpenRouter is not configured' }, { status: 503 });
  const parsed = requestSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: 'Invalid research request' }, { status: 400 });
  const { query, plan } = parsed.data;
  const settings = parsed.data.settings ?? settingsSchema.parse({});
  let model = settings.maxCost === 0 ? 'openrouter/free' : 'openrouter/auto';
  const contextSize = settings.depth === 'quick' ? 'low' : settings.depth === 'deep' ? 'high' : 'medium';
  const messages = [{ role: 'system', content: `You are Reeka Research. Produce a rigorous Markdown report using current web evidence. Distinguish facts from inference, include limitations, and cite every time-sensitive claim. Write in ${settings.language}. Prioritize evidence relevant to ${settings.country} and ${settings.timeframe}. Do not invent sources.` }, { role: 'user', content: `Research question: ${query}\n\nApproved research plan:\n${plan.map((item,index)=>`${index+1}. ${item}`).join('\n')}\n\nWrite an executive summary, findings organized around the plan, critical analysis, practical implications, limitations, and a concise conclusion.` }];
  const call = (requestedModel: string) => fetch('https://openrouter.ai/api/v1/chat/completions', { method: 'POST', headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json', 'HTTP-Referer': process.env.NEXT_PUBLIC_APP_URL ?? 'http://localhost:3000', 'X-OpenRouter-Title': 'Reeka AI' }, body: JSON.stringify({ model: requestedModel, messages, tools: [{ type: 'openrouter:web_search', parameters: { engine: 'auto', max_results: Math.min(settings.maxSources, 10), max_total_results: settings.maxSources, search_context_size: contextSize } }] }) });
  let upstream: Response;
  try { upstream = await call(model); if (upstream.status === 402 && model !== 'openrouter/free') { model = 'openrouter/free'; upstream = await call(model); } } catch { return Response.json({ error: 'Unable to connect to OpenRouter.' }, { status: 502 }); }
  const data = await upstream.json().catch(() => null) as { id?: string; model?: string; error?: { message?: string }; choices?: Array<{ message?: { content?: string; annotations?: UrlCitation[] } }>; usage?: { prompt_tokens?: number; completion_tokens?: number; total_tokens?: number; cost?: number } } | null;
  if (!upstream.ok || !data?.choices?.[0]?.message?.content) return Response.json({ error: data?.error?.message ?? `OpenRouter research failed (${upstream.status})` }, { status: upstream.status || 502 });
  const message = data.choices[0].message;
  const sources = (message.annotations ?? []).filter((a)=>a.type==='url_citation' && a.url_citation?.url).map((a)=>({ title:a.url_citation.title || new URL(a.url_citation.url).hostname, url:a.url_citation.url, snippet:a.url_citation.content?.slice(0,320) || 'Source cited in the research report.' })).filter((source,index,all)=>all.findIndex((item)=>item.url===source.url)===index).slice(0,settings.maxSources);
  return Response.json({ synthesis: message.content, sources, model: data.model ?? model, usage: data.usage ?? null });
}
