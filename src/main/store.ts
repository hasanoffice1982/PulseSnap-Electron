import { app, safeStorage } from 'electron';
import * as fs from 'fs';
import * as path from 'path';

export interface Persisted {
  tokenEnc?: string;            // safeStorage-encrypted, base64
  username?: string;
  userId?: number;
  consentAcceptedAt?: string;
  consentVersion?: string;
  paused?: boolean;
  queue?: QueueItem[];
  texts?: Record<string, string>; // last server texts, for offline start
}

export interface QueueItem {
  captured_at: string;
  cloudinary_public_id: string;
  image_url: string;
  file_size_kb: number;
  consent_version: string;
  tz_offset_min: number;
}

const file = () => path.join(app.getPath('userData'), 'pulsesnap-store.json');
let cache: Persisted | null = null;

export function read(): Persisted {
  if (cache) return cache;
  try { cache = JSON.parse(fs.readFileSync(file(), 'utf8')); } catch { cache = {}; }
  return cache!;
}

export function write(patch: Partial<Persisted>): void {
  cache = { ...read(), ...patch };
  fs.mkdirSync(path.dirname(file()), { recursive: true });
  const tmp = file() + '.tmp';
  fs.writeFileSync(tmp, JSON.stringify(cache), { mode: 0o600 });
  fs.renameSync(tmp, file());
}

export function setToken(token: string | null): void {
  if (!token) return write({ tokenEnc: undefined });
  if (!safeStorage.isEncryptionAvailable()) throw new Error('OS secure storage unavailable');
  write({ tokenEnc: safeStorage.encryptString(token).toString('base64') });
}

export function getToken(): string | null {
  const enc = read().tokenEnc;
  if (!enc) return null;
  try { return safeStorage.decryptString(Buffer.from(enc, 'base64')); } catch { return null; }
}
