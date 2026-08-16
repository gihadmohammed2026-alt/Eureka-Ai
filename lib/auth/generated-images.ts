import { existsSync, mkdirSync, readFileSync, renameSync, unlinkSync, writeFileSync } from 'fs';
import path from 'path';

const DATA_DIR = path.join(process.cwd(), 'data');
const IMAGE_DIR = path.join(DATA_DIR, 'generated-images');
const INDEX_FILE = path.join(DATA_DIR, 'generated-images.json');
const MAX_IMAGES_PER_USER = 100;
const MAX_IMAGE_BYTES = 20 * 1024 * 1024;

interface StoredImage {
  id: string;
  ownerEmail: string;
  mimeType: 'image/png' | 'image/jpeg';
  extension: 'png' | 'jpg';
  createdAt: string;
  bytes: number;
}

function normalizeEmail(email: string) { return email.trim().toLowerCase(); }

function readIndex(): StoredImage[] {
  if (!existsSync(INDEX_FILE)) return [];
  try { return JSON.parse(readFileSync(INDEX_FILE, 'utf8')) as StoredImage[]; }
  catch { return []; }
}

function writeIndex(images: StoredImage[]) {
  if (!existsSync(DATA_DIR)) mkdirSync(DATA_DIR, { recursive: true });
  const temporary = `${INDEX_FILE}.tmp`;
  writeFileSync(temporary, JSON.stringify(images, null, 2), 'utf8');
  renameSync(temporary, INDEX_FILE);
}

function removeFile(image: StoredImage) {
  try { unlinkSync(path.join(IMAGE_DIR, `${image.id}.${image.extension}`)); }
  catch { /* Missing files are removed from the index on the next write. */ }
}

export function saveGeneratedImage(email: string, base64: string, mimeType: string) {
  const normalizedMime = mimeType === 'image/jpeg' ? 'image/jpeg' : 'image/png';
  const extension = normalizedMime === 'image/jpeg' ? 'jpg' : 'png';
  const bytes = Buffer.from(base64, 'base64');
  if (!bytes.length || bytes.length > MAX_IMAGE_BYTES) throw new Error('Generated image has an invalid size.');
  if (!existsSync(IMAGE_DIR)) mkdirSync(IMAGE_DIR, { recursive: true });

  const image: StoredImage = { id: crypto.randomUUID(), ownerEmail: normalizeEmail(email), mimeType: normalizedMime, extension, createdAt: new Date().toISOString(), bytes: bytes.length };
  writeFileSync(path.join(IMAGE_DIR, `${image.id}.${extension}`), bytes);

  const images = readIndex();
  images.push(image);
  const owned = images.filter((item) => item.ownerEmail === image.ownerEmail).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  const expiredIds = new Set(owned.slice(MAX_IMAGES_PER_USER).map((item) => item.id));
  for (const expired of images.filter((item) => expiredIds.has(item.id))) removeFile(expired);
  writeIndex(images.filter((item) => !expiredIds.has(item.id)));
  return image;
}

export function getGeneratedImage(email: string, id: string) {
  const image = readIndex().find((item) => item.id === id && item.ownerEmail === normalizeEmail(email));
  if (!image) return null;
  const file = path.join(IMAGE_DIR, `${image.id}.${image.extension}`);
  if (!existsSync(file)) return null;
  return { ...image, data: readFileSync(file) };
}
