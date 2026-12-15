import { app } from 'electron';
import * as fs from 'fs';
import * as path from 'path';

function loadDotEnv(): Record<string, string> {
  const file = path.join(__dirname, '..', '..', '.env');
  const out: Record<string, string> = {};
  if (!fs.existsSync(file)) return out;
  for (const line of fs.readFileSync(file, 'utf8').split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
    if (m) out[m[1]] = m[2];
  }
  return out;
}

const env = { ...loadDotEnv(), ...process.env } as Record<string, string | undefined>;

function readJson(file: string): { apiUrl?: string } {
  try { return JSON.parse(fs.readFileSync(file, 'utf8')); } catch { return {}; }
}
// Priority: env var > user override (userData/config.json) > baked build-time URL > localhost.
const buildUrl = readJson(path.join(__dirname, '..', 'build-config.json')).apiUrl;
const userUrl = readJson(path.join(app.getPath('userData'), 'config.json')).apiUrl;
export const API_URL = (env.PULSESNAP_API_URL || userUrl || buildUrl || 'http://127.0.0.1:8000').replace(/\/+$/, '');
export const CONFIG_REFRESH_MS = 5 * 60 * 1000;
export const BATCH_FLUSH_MS = 30 * 1000;
export const BATCH_MAX = 100;
export const IS_DEV = !!env.PULSESNAP_DEV;
/** Debug hook: when set, a Chrome DevTools port is opened so the real app can be inspected. */
export const DEBUG_PORT = env.PULSESNAP_DEBUG_PORT;
