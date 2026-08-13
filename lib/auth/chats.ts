import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'fs';
import path from 'path';
import type { ChatMessage } from '@/lib/eureka/types';

const DATA_DIR = path.join(process.cwd(), 'data');
const CONVERSATIONS_FILE = path.join(DATA_DIR, 'conversations.json');
const MESSAGES_FILE = path.join(DATA_DIR, 'messages.json');

export interface StoredConversation {
  id: string;
  ownerEmail: string;
  title: string;
  pinned: boolean;
  folder: string | null;
  created_at: string;
  updated_at: string;
}

interface StoredMessage extends ChatMessage { conversationId: string; }

function read<T>(file: string): T[] {
  if (!existsSync(file)) return [];
  try { return JSON.parse(readFileSync(file, 'utf8')) as T[]; }
  catch { return []; }
}

function write<T>(file: string, items: T[]) {
  if (!existsSync(DATA_DIR)) mkdirSync(DATA_DIR, { recursive: true });
  const temporary = `${file}.tmp`;
  writeFileSync(temporary, JSON.stringify(items, null, 2), 'utf8');
  renameSync(temporary, file);
}

function normalizeEmail(email: string) { return email.trim().toLowerCase(); }

export function listUserConversations(email: string) {
  const owner = normalizeEmail(email);
  return read<StoredConversation>(CONVERSATIONS_FILE)
    .filter((conversation) => conversation.ownerEmail === owner)
    .sort((a, b) => b.updated_at.localeCompare(a.updated_at))
    .map(({ ownerEmail: _ownerEmail, ...conversation }) => conversation);
}

export function createUserConversation(email: string, title = 'New chat') {
  const now = new Date().toISOString();
  const conversation: StoredConversation = { id: crypto.randomUUID(), ownerEmail: normalizeEmail(email), title, pinned: false, folder: null, created_at: now, updated_at: now };
  write(CONVERSATIONS_FILE, [conversation, ...read<StoredConversation>(CONVERSATIONS_FILE)]);
  const { ownerEmail: _ownerEmail, ...publicConversation } = conversation;
  return publicConversation;
}

export function updateUserConversation(email: string, id: string, patch: { title?: string; pinned?: boolean; folder?: string | null }) {
  const owner = normalizeEmail(email);
  const conversations = read<StoredConversation>(CONVERSATIONS_FILE);
  const index = conversations.findIndex((conversation) => conversation.id === id && conversation.ownerEmail === owner);
  if (index < 0) throw new Error('Conversation not found.');
  conversations[index] = { ...conversations[index], ...patch, updated_at: new Date().toISOString() };
  write(CONVERSATIONS_FILE, conversations);
}

export function deleteUserConversation(email: string, id: string) {
  const owner = normalizeEmail(email);
  const conversations = read<StoredConversation>(CONVERSATIONS_FILE);
  const owned = conversations.some((conversation) => conversation.id === id && conversation.ownerEmail === owner);
  if (!owned) throw new Error('Conversation not found.');
  write(CONVERSATIONS_FILE, conversations.filter((conversation) => conversation.id !== id));
  write(MESSAGES_FILE, read<StoredMessage>(MESSAGES_FILE).filter((message) => message.conversationId !== id));
}

function assertConversationOwner(email: string, conversationId: string) {
  const owner = normalizeEmail(email);
  if (!read<StoredConversation>(CONVERSATIONS_FILE).some((conversation) => conversation.id === conversationId && conversation.ownerEmail === owner)) {
    throw new Error('Conversation not found.');
  }
}

export function listUserMessages(email: string, conversationId: string) {
  assertConversationOwner(email, conversationId);
  return read<StoredMessage>(MESSAGES_FILE)
    .filter((message) => message.conversationId === conversationId)
    .sort((a, b) => a.createdAt - b.createdAt)
    .map(({ conversationId: _conversationId, ...message }) => message);
}

export function addUserMessage(email: string, conversationId: string, input: Omit<ChatMessage, 'id'> & { createdAt?: number }) {
  assertConversationOwner(email, conversationId);
  const message: StoredMessage = { ...input, id: crypto.randomUUID(), conversationId, createdAt: input.createdAt ?? Date.now() };
  write(MESSAGES_FILE, [...read<StoredMessage>(MESSAGES_FILE), message]);
  updateUserConversation(email, conversationId, {});
  const { conversationId: _conversationId, ...publicMessage } = message;
  return publicMessage;
}

export function importUserChats(email: string, conversations: Array<Omit<StoredConversation, 'ownerEmail'>>, messages: StoredMessage[]) {
  const ownerEmail = normalizeEmail(email);
  const storedConversations = read<StoredConversation>(CONVERSATIONS_FILE);
  const acceptedIds = new Set<string>();
  for (const conversation of conversations) {
    const existing = storedConversations.find((item) => item.id === conversation.id);
    if (existing && existing.ownerEmail !== ownerEmail) continue;
    acceptedIds.add(conversation.id);
    if (!existing) storedConversations.push({ ...conversation, ownerEmail });
  }
  write(CONVERSATIONS_FILE, storedConversations);

  const storedMessages = read<StoredMessage>(MESSAGES_FILE);
  const existingIds = new Set(storedMessages.map((message) => message.id));
  for (const message of messages) {
    if (acceptedIds.has(message.conversationId) && !existingIds.has(message.id)) storedMessages.push(message);
  }
  write(MESSAGES_FILE, storedMessages);
  return { conversations: acceptedIds.size, messages: messages.filter((message) => acceptedIds.has(message.conversationId)).length };
}
