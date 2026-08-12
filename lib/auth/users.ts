import { randomBytes, scryptSync, timingSafeEqual } from 'crypto';
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'fs';
import path from 'path';
import { isUserRole, type UserRole } from './access';

// Local, file-based user store — an alternative to a hosted database for
// teams that don't want to set up Supabase (or similar) just for login.
// Fine for a small internal team; not built for high write concurrency.

const DATA_DIR = path.join(process.cwd(), 'data');
const USERS_FILE = path.join(DATA_DIR, 'users.json');

interface StoredUser {
  email: string;
  passwordHash?: string;
  role?: UserRole;
  team?: string | null;
  active?: boolean;
  createdAt: number;
  lastSignedInAt?: number;
}

export interface ManagedUser {
  email: string;
  role: UserRole;
  team: string | null;
  active: boolean;
  createdAt: number;
  lastSignedInAt: number | null;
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
  const temporaryFile = `${USERS_FILE}.tmp`;
  writeFileSync(temporaryFile, JSON.stringify(data, null, 2), 'utf-8');
  renameSync(temporaryFile, USERS_FILE);
}

function roleFromEnvironment(email: string): UserRole {
  const normalized = email.toLowerCase();
  const hasEmail = (name: string) => (process.env[name] ?? '').split(',').some((item) => item.trim().toLowerCase() === normalized);
  if (hasEmail('EUREKA_OWNER_EMAILS')) return 'owner';
  if (hasEmail('EUREKA_ADMIN_EMAILS')) return 'admin';
  if (hasEmail('EUREKA_MANAGER_EMAILS')) return 'manager';
  return 'member';
}

function publicUser(user: StoredUser): ManagedUser {
  return {
    email: user.email,
    role: isUserRole(user.role) ? user.role : roleFromEnvironment(user.email),
    team: user.team?.trim() || null,
    active: user.active !== false,
    createdAt: user.createdAt,
    lastSignedInAt: user.lastSignedInAt ?? null,
  };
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
  const user: StoredUser = { email, passwordHash: hashPassword(password), role: roleFromEnvironment(email), team: null, active: true, createdAt: Date.now() };
  data.users.push(user);
  writeUsers(data);
  return user;
}

export function verifyPassword(email: string, password: string): boolean {
  const user = findUserByEmail(email);
  return Boolean(user?.passwordHash && user.active !== false && matchesPasswordHash(password, user.passwordHash));
}

export function ensureSignedInUser(email: string): ManagedUser {
  const data = readUsers();
  const existing = data.users.find((user) => user.email.toLowerCase() === email.toLowerCase());
  if (existing) {
    existing.role = isUserRole(existing.role) ? existing.role : roleFromEnvironment(email);
    existing.active = existing.active !== false;
    existing.lastSignedInAt = Date.now();
    writeUsers(data);
    return publicUser(existing);
  }
  const user: StoredUser = {
    email: email.toLowerCase(),
    role: roleFromEnvironment(email),
    team: null,
    active: true,
    createdAt: Date.now(),
    lastSignedInAt: Date.now(),
  };
  data.users.push(user);
  writeUsers(data);
  return publicUser(user);
}

export function getManagedUser(email: string): ManagedUser | null {
  const user = findUserByEmail(email);
  return user ? publicUser(user) : null;
}

export function listManagedUsers(): ManagedUser[] {
  const data = readUsers();
  for (const name of ['EUREKA_OWNER_EMAILS', 'EUREKA_ADMIN_EMAILS', 'EUREKA_MANAGER_EMAILS']) {
    for (const email of (process.env[name] ?? '').split(',').map((item) => item.trim().toLowerCase()).filter(Boolean)) {
      if (!data.users.some((user) => user.email.toLowerCase() === email)) {
        data.users.push({ email, role: roleFromEnvironment(email), team: null, active: true, createdAt: Date.now() });
      }
    }
  }
  writeUsers(data);
  return data.users.map(publicUser).sort((a, b) => a.email.localeCompare(b.email));
}

export function updateManagedUser(email: string, role: UserRole, team: string | null): ManagedUser {
  const data = readUsers();
  const user = data.users.find((item) => item.email.toLowerCase() === email.toLowerCase());
  if (!user) throw new Error('User not found.');
  user.role = role;
  user.team = team?.trim() || null;
  writeUsers(data);
  return publicUser(user);
}
