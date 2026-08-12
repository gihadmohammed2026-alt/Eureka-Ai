import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'fs';
import path from 'path';

const DATA_DIR = path.join(process.cwd(), 'data');
const AUDIT_FILE = path.join(DATA_DIR, 'audit.json');

export interface AuditEvent {
  id: string;
  actor: string;
  action: string;
  target: string | null;
  details: string;
  createdAt: number;
}

function readEvents(): AuditEvent[] {
  if (!existsSync(AUDIT_FILE)) return [];
  try { return JSON.parse(readFileSync(AUDIT_FILE, 'utf8')) as AuditEvent[]; }
  catch { return []; }
}

function writeEvents(events: AuditEvent[]) {
  if (!existsSync(DATA_DIR)) mkdirSync(DATA_DIR, { recursive: true });
  const temporaryFile = `${AUDIT_FILE}.tmp`;
  writeFileSync(temporaryFile, JSON.stringify(events.slice(-1000), null, 2), 'utf8');
  renameSync(temporaryFile, AUDIT_FILE);
}

export function recordAuditEvent(actor: string, action: string, target: string | null, details: string) {
  writeEvents([...readEvents(), { id: crypto.randomUUID(), actor, action, target, details, createdAt: Date.now() }]);
}

export function listAuditEvents(limit = 200): AuditEvent[] {
  return readEvents().slice(-Math.max(1, Math.min(limit, 500))).reverse();
}
