import 'server-only';

import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'fs';
import path from 'path';

const DATA_DIR = path.join(process.cwd(), 'data');
const EVENTS_FILE = path.join(DATA_DIR, 'usage-events.json');

export interface StoredUsageEvent extends Record<string, unknown> {
  id: string;
  actor_email: string;
  team_id: string | null;
  organization_id: string;
  created_at: string;
}

interface NewUsageEvent extends Record<string, unknown> {
  actor_email: string;
  team_id: string | null;
  organization_id: string;
}

export function readUsageEvents(): StoredUsageEvent[] {
  if (!existsSync(EVENTS_FILE)) return [];
  try {
    const parsed = JSON.parse(readFileSync(EVENTS_FILE, 'utf-8')) as unknown;
    return Array.isArray(parsed) ? parsed as StoredUsageEvent[] : [];
  } catch {
    return [];
  }
}

export function appendUsageEvent(event: NewUsageEvent): StoredUsageEvent {
  const events = readUsageEvents();
  const stored = { ...event, id: crypto.randomUUID(), created_at: new Date().toISOString() };
  events.push(stored);
  if (!existsSync(DATA_DIR)) mkdirSync(DATA_DIR, { recursive: true });
  const temporaryFile = `${EVENTS_FILE}.tmp`;
  writeFileSync(temporaryFile, JSON.stringify(events.slice(-50000)), 'utf-8');
  renameSync(temporaryFile, EVENTS_FILE);
  return stored;
}
