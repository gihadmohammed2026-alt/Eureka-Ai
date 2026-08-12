import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'fs';
import path from 'path';

const DATA_DIR = path.join(process.cwd(), 'data');
const FILE = path.join(DATA_DIR, 'templates.json');
export interface SharedTemplate { id: string; title: string; body: string; category: string; created_at: string; updated_at: string; }

function defaults(): SharedTemplate[] {
  const created_at = new Date('2026-01-01T00:00:00.000Z').toISOString();
  return [
    ['research', 'Research brief', 'Research this topic and create an executive brief with current evidence, findings, risks, limitations, and next steps:\n\n'],
    ['engineering', 'Code review', 'Review this code for correctness, security, performance, regressions, and missing tests. Provide concrete fixes:\n\n'],
    ['analysis', 'Data analysis', 'Analyze the attached data, including quality, patterns, anomalies, metrics, and actionable conclusions:\n\n'],
    ['writing', 'Professional report', 'Create a professional report with an executive summary, findings, recommendations, and next steps:\n\n'],
  ].map(([category, title, body], index) => ({ id: `default-${index + 1}`, category, title, body, created_at, updated_at: created_at }));
}
function read(): SharedTemplate[] { if (!existsSync(FILE)) return defaults(); try { return JSON.parse(readFileSync(FILE, 'utf8')) as SharedTemplate[]; } catch { return defaults(); } }
function write(items: SharedTemplate[]) { if (!existsSync(DATA_DIR)) mkdirSync(DATA_DIR, { recursive: true }); const temp = `${FILE}.tmp`; writeFileSync(temp, JSON.stringify(items, null, 2), 'utf8'); renameSync(temp, FILE); }
export function listSharedTemplates() { return read(); }
export function createSharedTemplate(title: string, body: string, category: string) { const now = new Date().toISOString(); const item = { id: crypto.randomUUID(), title, body, category, created_at: now, updated_at: now }; write([item, ...read()]); return item; }
export function deleteSharedTemplate(id: string) { const items = read(); const remaining = items.filter((item) => item.id !== id); if (items.length === remaining.length) throw new Error('Template not found.'); write(remaining); }
