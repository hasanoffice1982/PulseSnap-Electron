import { EventEmitter } from 'events';
import { DEFAULT_TEXTS } from '../shared-default-texts';

/** UI texts: bundled English defaults, overridden by the server's "Branding & texts" (cached for offline). */
const MAX = 4000;
let server: Record<string, string> = {};
let vars: Record<string, string | number> = { interval: 20, retention: 7 };
export const textEvents = new EventEmitter();

/** Accept only known keys with plain, bounded, tag-free strings; anything else falls back to the default. */
export function setServerTexts(o: unknown): void {
  const next: Record<string, string> = {};
  if (o && typeof o === 'object') {
    for (const [k, v] of Object.entries(o as Record<string, unknown>)) {
      if (k in DEFAULT_TEXTS && typeof v === 'string' && v.trim() && v.length <= MAX && !/<[^>]*>/.test(v)) next[k] = v;
    }
  }
  if (JSON.stringify(next) === JSON.stringify(server)) return;
  server = next;
  textEvents.emit('changed');
}

export function setTextVars(v: Record<string, string | number>): void {
  const merged = { ...vars, ...v };
  if (JSON.stringify(merged) === JSON.stringify(vars)) return;
  vars = merged;
  textEvents.emit('changed');
}

const fill = (s: string, v: Record<string, string | number>) => s.replace(/\{(\w+)\}/g, (m, n) => (n in v ? String(v[n]) : m));
const raw = (k: string) => server[k] ?? DEFAULT_TEXTS[k] ?? k;

export const t = (k: string, extra: Record<string, string | number> = {}): string =>
  fill(raw(k), { app: raw('app_name'), ...vars, ...extra });

/** Every text with {app}/{interval}/{retention} filled; per-use placeholders ({v}, {n}, {host}) stay for the caller. */
export const allTexts = (): Record<string, string> =>
  Object.fromEntries(Object.keys(DEFAULT_TEXTS).map((k) => [k, t(k, { v: '{v}', n: '{n}', host: '{host}', status: '{status}' })]));
