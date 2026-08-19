import { createHash, randomBytes, timingSafeEqual } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import path from 'node:path';

const CODE_TTL_MS = 5 * 60 * 1000;
const DATA_DIR = path.join(process.cwd(), 'data');
const FILE = path.join(DATA_DIR, 'mobile-auth-codes.json');

interface MobileExchangeRecord {
  codeHash: string;
  email: string;
  codeChallenge: string;
  expiresAt: number;
}

function readRecords(): MobileExchangeRecord[] {
  if (!existsSync(FILE)) return [];
  try {
    return JSON.parse(readFileSync(FILE, 'utf8')) as MobileExchangeRecord[];
  } catch {
    return [];
  }
}

function writeRecords(records: MobileExchangeRecord[]) {
  if (!existsSync(DATA_DIR)) mkdirSync(DATA_DIR, { recursive: true });
  const temporary = `${FILE}.tmp`;
  writeFileSync(temporary, JSON.stringify(records, null, 2), 'utf8');
  renameSync(temporary, FILE);
}

function digest(value: string) {
  return createHash('sha256').update(value).digest('base64url');
}

function equal(left: string, right: string) {
  const a = Buffer.from(left);
  const b = Buffer.from(right);
  return a.length === b.length && timingSafeEqual(a, b);
}

export function createMobileExchangeCode(email: string, codeChallenge: string) {
  const code = randomBytes(32).toString('base64url');
  const now = Date.now();
  const records = readRecords().filter((record) => record.expiresAt > now);
  records.push({
    codeHash: digest(code),
    email,
    codeChallenge,
    expiresAt: now + CODE_TTL_MS,
  });
  writeRecords(records);
  return code;
}

export function consumeMobileExchangeCode(code: string, codeVerifier: string) {
  const now = Date.now();
  const codeHash = digest(code);
  const records = readRecords();
  const index = records.findIndex(
    (record) => record.expiresAt > now && equal(record.codeHash, codeHash),
  );
  if (index < 0) {
    writeRecords(records.filter((record) => record.expiresAt > now));
    return null;
  }

  const [record] = records.splice(index, 1);
  writeRecords(records.filter((item) => item.expiresAt > now));
  const verifierChallenge = digest(codeVerifier);
  if (!equal(record.codeChallenge, verifierChallenge)) return null;
  return { email: record.email };
}
