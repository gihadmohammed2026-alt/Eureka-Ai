import { existsSync, mkdirSync, readFileSync, readdirSync, statSync, unlinkSync, writeFileSync } from 'fs';
import path from 'path';

const DATA_DIR = path.join(process.cwd(), 'data');
const BACKUP_DIR = path.join(DATA_DIR, 'backups');
const DATA_FILES = ['users.json', 'conversations.json', 'messages.json', 'usage.json', 'audit.json', 'generated-images.json'] as const;

export interface DataFileStatus {
  name: string;
  exists: boolean;
  bytes: number;
  records: number | null;
  updatedAt: string | null;
}

function readJsonFile(file: string): unknown {
  if (!existsSync(file)) return null;
  try { return JSON.parse(readFileSync(file, 'utf8')) as unknown; }
  catch { return null; }
}

function recordCount(value: unknown): number | null {
  if (Array.isArray(value)) return value.length;
  if (value && typeof value === 'object' && 'users' in value) {
    const users = (value as { users?: unknown }).users;
    return Array.isArray(users) ? users.length : null;
  }
  return null;
}

export function getDataFileStatus(): DataFileStatus[] {
  return DATA_FILES.map((name) => {
    const file = path.join(DATA_DIR, name);
    if (!existsSync(file)) return { name, exists: false, bytes: 0, records: 0, updatedAt: null };
    const stats = statSync(file);
    return { name, exists: true, bytes: stats.size, records: recordCount(readJsonFile(file)), updatedAt: stats.mtime.toISOString() };
  });
}

export function canWriteDataDirectory(): boolean {
  try {
    if (!existsSync(DATA_DIR)) mkdirSync(DATA_DIR, { recursive: true });
    const probe = path.join(DATA_DIR, `.health-${process.pid}.tmp`);
    writeFileSync(probe, 'ok', 'utf8');
    unlinkSync(probe);
    return true;
  } catch { return false; }
}

export function createBackupPayload() {
  const files: Record<string, unknown> = {};
  for (const name of DATA_FILES) files[name] = readJsonFile(path.join(DATA_DIR, name));
  return { version: 1, createdAt: new Date().toISOString(), files };
}

export function saveServerBackup() {
  if (!existsSync(BACKUP_DIR)) mkdirSync(BACKUP_DIR, { recursive: true });
  const stamp = new Date().toISOString().replace(/[:.]/g, '-');
  const name = `reeka-backup-${stamp}.json`;
  const file = path.join(BACKUP_DIR, name);
  writeFileSync(file, JSON.stringify(createBackupPayload()), 'utf8');

  const backups = readdirSync(BACKUP_DIR)
    .filter((item) => item.startsWith('reeka-backup-') && item.endsWith('.json'))
    .sort()
    .reverse();
  for (const oldName of backups.slice(10)) {
    try { unlinkSync(path.join(BACKUP_DIR, oldName)); }
    catch { /* Keep the current backup even if cleanup fails. */ }
  }
  return { name, bytes: statSync(file).size, createdAt: new Date().toISOString() };
}

export function listServerBackups() {
  if (!existsSync(BACKUP_DIR)) return [];
  return readdirSync(BACKUP_DIR)
    .filter((name) => name.startsWith('reeka-backup-') && name.endsWith('.json'))
    .map((name) => {
      const stats = statSync(path.join(BACKUP_DIR, name));
      return { name, bytes: stats.size, createdAt: stats.mtime.toISOString() };
    })
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}
