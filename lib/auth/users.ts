import { randomBytes, scryptSync, timingSafeEqual } from 'crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'fs';
import path from 'path';

// Local, file-based user store — an alternative to a hosted database for
// teams that don't want to set up Supabase (or similar) just for login.
// Fine for a small internal team; not built for high write concurrency.

const DATA_DIR = path.join(process.cwd(), 'data');
const USERS_FILE = path.join(DATA_DIR, 'users.json');

interface StoredUser {
  email: string;
  passwordHash: string;
  createdAt: number;
}

interface UsersFile {
  users: StoredUser[];
}

function readUsers(): UsersFile {
  if (!existsSync(USERS_FILE)) return { users: [] };
  try {
    return JSON.parse(readFileSync(USERS_FILE, 'utf-8')) as UsersFile;
  } catch {
    return { users: [] };
  }
}

function writeUsers(data: UsersFile) {
  if (!existsSync(DATA_DIR)) mkdirSync(DATA_DIR, { recursive: true });
  writeFileSync(USERS_FILE, JSON.stringify(data, null, 2), 'utf-8');
}

function hashPassword(password: string): string {
  const salt = randomBytes(16).toString('hex');
  const hash = scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${hash}`;
}

function matchesPasswordHash(password: string, stored: string): boolean {
  const [salt, hash] = stored.split(':');
  if (!salt || !hash) return false;
  const hashBuffer = Buffer.from(hash, 'hex');
  const testBuffer = scryptSync(password, salt, 64);
  return hashBuffer.length === testBuffer.length && timingSafeEqual(hashBuffer, testBuffer);
}

export function findUserByEmail(email: string): StoredUser | null {
  const normalized = email.toLowerCase();
  return readUsers().users.find((user) => user.email.toLowerCase() === normalized) ?? null;
}

export function createUser(email: string, password: string): StoredUser {
  const data = readUsers();
  if (data.users.some((user) => user.email.toLowerCase() === email.toLowerCase())) {
    throw new Error('An account with this email already exists.');
  }
  const user: StoredUser = { email, passwordHash: hashPassword(password), createdAt: Date.now() };
  data.users.push(user);
  writeUsers(data);
  return user;
}

export function verifyPassword(email: string, password: string): boolean {
  const user = findUserByEmail(email);
  return Boolean(user && matchesPasswordHash(password, user.passwordHash));
}
