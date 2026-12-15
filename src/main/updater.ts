import { app, net, shell } from 'electron';
import * as fs from 'fs';
import * as path from 'path';
import { pipeline } from 'stream/promises';
import { Readable } from 'stream';
import { state } from './state';
import { write as logWrite } from './log';

const OWNER = 'hasanoffice1982';
const REPO = 'PulseSnap-Electron';
const CHECK_EVERY_MS = 24 * 60 * 60 * 1000;

export type UpdatePhase = 'idle' | 'checking' | 'none' | 'available' | 'downloading' | 'downloaded' | 'error';
export interface UpdateState { phase: UpdatePhase; version?: string; message?: string }

let cur: UpdateState = { phase: 'idle' };
let downloadedFile: string | null = null;
let macAsset: { name: string; url: string } | null = null;
const listeners = new Set<(u: UpdateState) => void>();

const set = (u: UpdateState) => { cur = u; logWrite('INFO', `update ${u.phase} ${u.version || ''} ${u.message || ''}`); state.set({ update: u.phase === 'idle' || u.phase === 'none' ? null : u.phase }); listeners.forEach((l) => l(u)); };
export const onUpdate = (l: (u: UpdateState) => void) => { listeners.add(l); };
export const getUpdate = () => cur;

/** Numeric semver compare; a pre-release (x.y.z-rc.1) is lower than x.y.z. Returns >0 if a is newer. */
export function compareVersions(a: string, b: string): number {
  const parse = (v: string) => {
    const [core, pre] = v.replace(/^v/, '').split('-', 2);
    return { n: core.split('.').map((x) => parseInt(x, 10) || 0), pre };
  };
  const A = parse(a), B = parse(b);
  for (let i = 0; i < 3; i++) if ((A.n[i] || 0) !== (B.n[i] || 0)) return (A.n[i] || 0) - (B.n[i] || 0);
  if (A.pre === B.pre) return 0;
  if (!A.pre) return 1;
  if (!B.pre) return -1;
  return A.pre < B.pre ? -1 : 1;
}

const includePre = () => !!process.env.PULSESNAP_UPDATE_PRERELEASE || app.getVersion().includes('-');

/** macOS: our builds are ad-hoc signed (no Developer ID), so Squirrel.Mac cannot auto-install. We find the newest
 *  GitHub Release, and the user downloads/opens its dmg. Windows uses electron-updater (see below). */
async function checkMac(): Promise<void> {
  const res = await net.fetch(`https://api.github.com/repos/${OWNER}/${REPO}/releases?per_page=10`, { headers: { Accept: 'application/vnd.github+json', 'User-Agent': 'PulseSnap-updater' } });
  if (!res.ok) throw new Error(`GitHub ${res.status}`);
  const releases = (await res.json()) as Array<{ tag_name: string; draft: boolean; prerelease: boolean; assets: Array<{ name: string; browser_download_url: string }> }>;
  const candidates = releases.filter((r) => !r.draft && (includePre() || !r.prerelease)).sort((x, y) => compareVersions(y.tag_name, x.tag_name));
  const latest = candidates[0];
  if (!latest || compareVersions(latest.tag_name, app.getVersion()) <= 0) return set({ phase: 'none' });
  const arch = process.arch === 'arm64' ? 'arm64' : 'x64';
  const a = latest.assets.find((x) => x.name.endsWith('.dmg') && x.name.includes(`-${arch}`));
  if (!a) return set({ phase: 'error', message: `No ${arch} installer in ${latest.tag_name}` });
  macAsset = { name: a.name, url: a.browser_download_url };
  set({ phase: 'available', version: latest.tag_name.replace(/^v/, '') });
}

async function downloadMac(): Promise<void> {
  if (!macAsset) return;
  set({ phase: 'downloading', version: cur.version });
  const dest = path.join(app.getPath('downloads'), macAsset.name);
  const res = await net.fetch(macAsset.url);
  if (!res.ok || !res.body) throw new Error(`Download failed (${res.status})`);
  await pipeline(Readable.fromWeb(res.body as never), fs.createWriteStream(dest));
  downloadedFile = dest;
  set({ phase: 'downloaded', version: cur.version });
  shell.showItemInFolder(dest);
  void shell.openPath(dest); // mounts the dmg: drag PulseSnap to Applications, then reopen
}

type Au = typeof import('electron-updater').autoUpdater;
let au: Au | null = null;
function winUpdater(): Au {
  if (au) return au;
  // eslint-disable-next-line @typescript-eslint/no-var-requires
  au = (require('electron-updater') as typeof import('electron-updater')).autoUpdater;
  au.autoDownload = true;
  au.autoInstallOnAppQuit = true;
  au.allowPrerelease = includePre();
  au.on('checking-for-update', () => set({ phase: 'checking' }));
  au.on('update-not-available', () => set({ phase: 'none' }));
  au.on('update-available', (i) => set({ phase: 'downloading', version: i.version }));
  au.on('update-downloaded', (i) => set({ phase: 'downloaded', version: i.version }));
  au.on('error', (e) => set(failure(e)));
  return au;
}

/** A missing release/latest.yml is not a failure for the user: nothing has been published yet. */
function failure(e: unknown): UpdateState {
  const m = (e as Error)?.message || String(e);
  if (/404|Cannot find latest|Unable to find latest|No published versions/i.test(m)) return { phase: 'none', message: 'no-release' };
  return { phase: 'error', message: m.split('\n')[0].slice(0, 160) };
}

export async function checkForUpdates(): Promise<UpdateState> {
  if (!app.isPackaged && !process.env.PULSESNAP_UPDATE_DEV) return cur; // never in dev
  if (cur.phase === 'checking' || cur.phase === 'downloading') return cur;
  try {
    set({ phase: 'checking' });
    if (process.platform === 'darwin') await checkMac();
    else await winUpdater().checkForUpdates();
  } catch (e) {
    set(failure(e));
  }
  return cur;
}

/** One action for the UI: download (mac) / restart to install (win) / re-open the downloaded dmg. */
export async function applyUpdate(): Promise<void> {
  try {
    if (process.platform === 'darwin') {
      if (cur.phase === 'available') await downloadMac();
      else if (cur.phase === 'downloaded' && downloadedFile) void shell.openPath(downloadedFile);
    } else if (cur.phase === 'downloaded') {
      winUpdater().quitAndInstall(true, true); // silent: the installer is per-user, no wizard; relaunch after
    }
  } catch (e) {
    set(failure(e));
  }
}

/** Quiet background checks: shortly after start, then daily. Never opens a window; only tray/status change. */
export function startUpdateChecks(): void {
  setTimeout(() => void checkForUpdates(), 60 * 1000);
  setInterval(() => void checkForUpdates(), CHECK_EVERY_MS);
}
