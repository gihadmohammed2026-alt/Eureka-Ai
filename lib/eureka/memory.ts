import type { ChatMessage } from './types';

// Conversation memory + compression. Summarizes older messages when a conversation
// grows long, keeping only recent messages + a running summary.

const MAX_RECENT_MESSAGES = 8;
const COMPRESS_AFTER = 14;

// Generated/attached images live in message content as huge base64 data
// URLs. They're meaningless to a model as text and, left in, silently
// balloon every later request in the conversation (compounding until a
// host WAF or the request body cap rejects it outright). Strip them from
// anything we replay back as context.
function stripEmbeddedImages(content: string): string {
  return content.replace(/data:image\/[a-z0-9.+-]+;base64,[a-z0-9+/=]+/gi, '[image omitted]');
}

export interface CompressedHistory {
  summary: string;
  recentMessages: ChatMessage[];
  compressed: boolean;
  messagesBeforeCompression: number;
}

function summarizeMessages(messages: ChatMessage[]): string {
  const parts = messages.map((m) => {
    const role = m.role === 'user' ? 'User' : m.role === 'assistant' ? 'Assistant' : 'System';
    const clean = stripEmbeddedImages(m.content);
    const content = clean.length > 200 ? clean.slice(0, 200) + '…' : clean;
    return `${role}: ${content}`;
  });
  return `Prior conversation summary: ${parts.join(' | ')}`;
}

export function compressHistory(
  messages: ChatMessage[]
): CompressedHistory {
  if (messages.length <= COMPRESS_AFTER) {
    return {
      summary: '',
      recentMessages: messages,
      compressed: false,
      messagesBeforeCompression: messages.length,
    };
  }

  const toCompress = messages.slice(0, messages.length - MAX_RECENT_MESSAGES);
  const recent = messages.slice(messages.length - MAX_RECENT_MESSAGES);
  const summary = summarizeMessages(toCompress);

  return {
    summary,
    recentMessages: recent,
    compressed: true,
    messagesBeforeCompression: messages.length,
  };
}

export function buildContextMessages(
  summary: string,
  recent: ChatMessage[]
): { role: 'system' | 'user' | 'assistant'; content: string }[] {
  const context: { role: 'system' | 'user' | 'assistant'; content: string }[] = [];
  if (summary) {
    context.push({ role: 'system', content: summary });
  }
  for (const m of recent) {
    if (m.role === 'system' && summary) continue; // skip raw system if summarized
    context.push({ role: m.role, content: stripEmbeddedImages(m.content) });
  }
  return context;
}
