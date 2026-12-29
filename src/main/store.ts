import { app, safeStorage } from 'electron';
import * as fs from 'fs';
import * as path from 'path';

export interface Persisted {
  tokenEnc?: string;            // safeStorage-encrypted, base64 (Windows/Linux)
  token?: string;               // macOS: plain, in the 0600 store file (no Keychain prompts)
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
  object_key?: string;            // R2
  cloudinary_public_id?: string;  // legacy items queued by older versions
  image_url?: string;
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

/** Token storage.
 *  Windows/Linux: OS-encrypted via safeStorage (DPAPI etc., never prompts).
 *  macOS: the app is ad-hoc signed, so the Keychain ACL is tied to this exact build and macOS asks for the login
 *  password again after every update/rebuild. We therefore keep the (revocable, low-privilege) device token in the
 *  user-only (0600) store file instead and never touch the Keychain. */
const useKeychain = process.platform !== 'darwin';

export function setToken(token: string | null): void {
  if (!token) return write({ tokenEnc: undefined, token: undefined });
  if (!useKeychain) return write({ token, tokenEnc: undefined });
  if (!safeStorage.isEncryptionAvailable()) throw new Error('OS secure storage unavailable');
  write({ tokenEnc: safeStorage.encryptString(token).toString('base64'), token: undefined });
}

export function getToken(): string | null {
  const p = read();
  if (!useKeychain) return p.token || null;
  if (!p.tokenEnc) return null;
  try { return safeStorage.decryptString(Buffer.from(p.tokenEnc, 'base64')); } catch { return null; }
}
