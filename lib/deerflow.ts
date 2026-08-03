export type AgentRunEventKind = 'connection' | 'planning' | 'tool' | 'artifact' | 'message' | 'complete' | 'error';

export interface AgentRunEvent {
  id: string;
  kind: AgentRunEventKind;
  label: string;
  detail?: string;
  status: 'active' | 'done' | 'error';
}

export interface DeerFlowRunOptions {
  prompt: string;
  threadId?: string | null;
  onEvent: (event: AgentRunEvent) => void;
  onChunk: (chunk: string) => void;
}

function textFromContent(content: unknown): string {
  if (typeof content === 'string') return content;
  if (!Array.isArray(content)) return '';
  return content.map((item) => {
    if (typeof item === 'string') return item;
    if (item && typeof item === 'object' && 'text' in item && typeof item.text === 'string') return item.text;
    return '';
  }).join('');
}

function parseMessagePayload(payload: unknown): string {
  const value = Array.isArray(payload) ? payload[0] : payload;
  if (!value || typeof value !== 'object') return '';
  const record = value as Record<string, unknown>;
  if (record.role && record.role !== 'assistant' && record.type !== 'ai') return '';
  return textFromContent(record.content);
}

export async function checkDeerFlow(): Promise<boolean> {
  const response = await fetch('/api/deerflow/status', { cache: 'no-store' });
  if (!response.ok) return false;
  const data = await response.json() as { connected?: boolean };
  return Boolean(data.connected);
}

export async function runDeerFlowAgent(options: DeerFlowRunOptions) {
  const connected = await checkDeerFlow();
  if (!connected) throw new Error('DeerFlow Gateway is offline. Start Docker Desktop and DeerFlow on port 2026.');
  options.onEvent({ id: crypto.randomUUID(), kind: 'connection', label: 'Connected to DeerFlow', status: 'done' });
  const response = await fetch('/api/deerflow/run', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ prompt: options.prompt, threadId: options.threadId || undefined }),
  });
  if (!response.ok || !response.body) {
    const data = await response.json().catch(() => null) as { error?: string } | null;
    throw new Error(data?.error || 'Could not start DeerFlow agent');
  }

  const threadId = response.headers.get('X-DeerFlow-Thread-Id');
  options.onEvent({ id: crypto.randomUUID(), kind: 'planning', label: 'Agent run started', detail: threadId || undefined, status: 'active' });
  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  let content = '';
  let currentEvent = 'message';

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split('\n');
    buffer = lines.pop() || '';
    for (const rawLine of lines) {
      const line = rawLine.trimEnd();
      if (line.startsWith('event:')) {
        currentEvent = line.slice(6).trim();
        continue;
      }
      if (!line.startsWith('data:')) continue;
      const raw = line.slice(5).trim();
      if (!raw || raw === '[DONE]') continue;
      let payload: unknown;
      try { payload = JSON.parse(raw); } catch { continue; }

      if (currentEvent.includes('message')) {
        const chunk = parseMessagePayload(payload);
        if (chunk) { content += chunk; options.onChunk(chunk); }
      } else if (currentEvent === 'custom' || currentEvent === 'updates') {
        const preview = JSON.stringify(payload).slice(0, 180);
        options.onEvent({ id: crypto.randomUUID(), kind: 'tool', label: 'Agent activity', detail: preview, status: 'done' });
      } else if (currentEvent === 'end') {
        options.onEvent({ id: crypto.randomUUID(), kind: 'complete', label: 'Agent task complete', status: 'done' });
      }
    }
  }

  if (!content) content = 'DeerFlow completed the task. Open the run timeline to review its activity and artifacts.';
  options.onEvent({ id: crypto.randomUUID(), kind: 'complete', label: 'Agent task complete', status: 'done' });
  return { content, threadId };
}
