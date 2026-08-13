import { randomBytes, scryptSync, timingSafeEqual } from 'crypto';
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'fs';
import path from 'path';
import { isUserRole, type UserRole } from './roles';

// Local, file-based user store — an alternative to a hosted database for
// teams that don't want to set up Supabase (or similar) just for login.
// Fine for a small internal team; not built for high write concurrency.

const DATA_DIR = path.join(process.cwd(), 'data');
const USERS_FILE = path.join(DATA_DIR, 'users.json');

export type UserStatus = 'active' | 'suspended';

interface StoredUser {
  email: string;
  passwordHash?: string;
  role?: UserRole;
  team?: string | null;
  status?: UserStatus;
  monthlyBudget?: number | null;
  createdAt: number;
  lastSignedInAt?: number;
}

export interface ManagedUser {
  email: string;
  role: UserRole;
  team: string | null;
  status: UserStatus;
  monthlyBudget: number | null;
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

function isConfiguredOwner(email: string): boolean {
  const normalized = email.toLowerCase();
  return (process.env.EUREKA_OWNER_EMAILS ?? '').split(',').some((item) => item.trim().toLowerCase() === normalized);
}

function defaultRole(email: string): UserRole {
  return isConfiguredOwner(email) ? 'owner' : 'member';
}

function managed(user: StoredUser): ManagedUser {
  return {
    email: user.email,
    role: isConfiguredOwner(user.email) ? 'owner' : isUserRole(user.role) ? user.role : defaultRole(user.email),
    team: user.team?.trim() || null,
    status: user.status === 'suspended' ? 'suspended' : 'active',
    monthlyBudget: typeof user.monthlyBudget === 'number' && user.monthlyBudget > 0 ? user.monthlyBudget : null,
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
  const user: StoredUser = { email, passwordHash: hashPassword(password), role: defaultRole(email), team: null, createdAt: Date.now() };
  data.users.push(user);
  writeUsers(data);
  return user;
}

export function verifyPassword(email: string, password: string): boolean {
  const user = findUserByEmail(email);
  return Boolean(user?.passwordHash && matchesPasswordHash(password, user.passwordHash));
}

export function ensureUser(email: string): ManagedUser {
  const data = readUsers();
  let user = data.users.find((item) => item.email.toLowerCase() === email.toLowerCase());
  if (!user) {
    user = { email: email.toLowerCase(), role: defaultRole(email), team: null, createdAt: Date.now() };
    data.users.push(user);
  }
  user.role = isConfiguredOwner(email) ? 'owner' : isUserRole(user.role) ? user.role : defaultRole(email);
  user.lastSignedInAt = Date.now();
  writeUsers(data);
  return managed(user);
}

export function getManagedUser(email: string): ManagedUser | null {
  const user = findUserByEmail(email);
  return user ? managed(user) : null;
}

export function listManagedUsers(): ManagedUser[] {
  const data = readUsers();
  for (const email of (process.env.EUREKA_OWNER_EMAILS ?? '').split(',').map((item) => item.trim().toLowerCase()).filter(Boolean)) {
    const configuredOwner = data.users.find((user) => user.email.toLowerCase() === email);
    if (configuredOwner) configuredOwner.role = 'owner';
    else data.users.push({ email, role: 'owner', team: null, createdAt: Date.now() });
  }
  writeUsers(data);
  return data.users.map(managed).sort((a, b) => a.email.localeCompare(b.email));
}

export function updateManagedUser(email: string, role: UserRole, team: string | null, status: UserStatus = 'active', monthlyBudget: number | null = null): ManagedUser {
  if (isConfiguredOwner(email) && role !== 'owner') throw new Error('Configured Owner accounts cannot be demoted.');
  if (isConfiguredOwner(email) && status === 'suspended') throw new Error('Configured Owner accounts cannot be suspended.');
  if ((role === 'admin' || role === 'manager') && !team?.trim()) throw new Error(`${role === 'admin' ? 'An Admin' : 'A Team Lead'} must be assigned to a team.`);
  const data = readUsers();
  const user = data.users.find((item) => item.email.toLowerCase() === email.toLowerCase());
  if (!user) throw new Error('User not found.');
  user.role = role;
  user.team = team?.trim() || null;
  user.status = status;
  user.monthlyBudget = monthlyBudget && monthlyBudget > 0 ? monthlyBudget : null;
  writeUsers(data);
  return managed(user);
}

export function deleteManagedUser(email: string): void {
  if (isConfiguredOwner(email)) throw new Error('Configured Owner accounts cannot be deleted.');
  const data = readUsers();
  const remaining = data.users.filter((user) => user.email.toLowerCase() !== email.toLowerCase());
  if (remaining.length === data.users.length) throw new Error('User not found.');
  data.users = remaining;
  writeUsers(data);
}
