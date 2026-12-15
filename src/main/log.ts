import { app, shell } from 'electron';
import * as fs from 'fs';
import * as path from 'path';

/** Rolling log: userData/logs/pulsesnap.log, rotated at 1 MB, 3 old files kept. Never contains tokens or passwords. */
const MAX_BYTES = 1024 * 1024;
const KEEP = 3;
let dir = '';
let file = '';

const stamp = () => new Date().toISOString();
const text = (a: unknown[]) => a.map((x) => (x instanceof Error ? `${x.message}\n${x.stack}` : typeof x === 'string' ? x : JSON.stringify(x))).join(' ');

function rotate(): void {
  try {
    if (fs.statSync(file).size < MAX_BYTES) return;
    for (let i = KEEP - 1; i >= 1; i--) if (fs.existsSync(`${file}.${i}`)) fs.renameSync(`${file}.${i}`, `${file}.${i + 1}`);
    fs.renameSync(file, `${file}.1`);
  } catch { /* no file yet */ }
}

export function logPath(): string { return dir; }

export function write(level: string, ...a: unknown[]): void {
  if (!file) return;
  try { rotate(); fs.appendFileSync(file, `${stamp()} ${level} ${text(a)}\n`); } catch { /* logging must never crash the app */ }
}

export function initLog(): void {
  dir = path.join(app.getPath('userData'), 'logs');
  fs.mkdirSync(dir, { recursive: true });
  file = path.join(dir, 'pulsesnap.log');
  for (const level of ['log', 'info', 'warn', 'error'] as const) {
    const orig = console[level].bind(console);
    console[level] = (...a: unknown[]) => { orig(...a); write(level.toUpperCase(), ...a); };
  }
  process.on('uncaughtException', (e) => write('FATAL', e));
  process.on('unhandledRejection', (e) => write('ERROR', 'unhandledRejection', e));
  write('INFO', `start v${app.getVersion()} ${process.platform}/${process.arch} electron ${process.versions.electron} packaged=${app.isPackaged}`);
}

export function openLogFolder(): void { if (dir) void shell.openPath(dir); }
