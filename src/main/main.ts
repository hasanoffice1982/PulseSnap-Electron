import { app, BrowserWindow, ipcMain } from 'electron';
import { ApiError, getConfig as fetchConfig, getPublicTexts, login } from './api';
import { API_URL, CONFIG_REFRESH_MS, DEBUG_PORT } from './config';
import { startIdleWatch } from './idle';
import { flush, startQueue } from './queue';
import { openScreenSettings, refreshPermission } from './permission';
import { captureNow, setConfig, startScheduler } from './scheduler';
import { getToken, read, setToken, write } from './store';
import { state } from './state';
import { initTray } from './tray';
import { createSecureWindow } from './windows';
import { allTexts, setServerTexts, setTextVars, t, textEvents } from './texts';
import type { RemoteConfig } from './api';
import { grabPrimaryScreen } from './capture';
import { initLog, openLogFolder, write as logWrite } from './log';
import { applyUpdate, checkForUpdates, getUpdate, onUpdate, startUpdateChecks } from './updater';

if (DEBUG_PORT) app.commandLine.appendSwitch('remote-debugging-port', DEBUG_PORT);
if (!app.requestSingleInstanceLock()) app.quit();

const launchedHidden = process.argv.includes('--hidden') || (app.getLoginItemSettings({ args: ['--hidden'] }).wasOpenedAtLogin ?? false);
let win: BrowserWindow | null = null;
let winFile = '';
let engineStarted = false;

/** Apply a fetched config: scheduler settings + server-editable texts (cached for offline starts). */
let lastConsentVersion = '1';
function applyConfig(cfg: RemoteConfig): void {
  lastConsentVersion = cfg.consent_version;
  setConfig(cfg);
  setTextVars({
    interval: cfg.capture_mode === 'random' ? `${cfg.random_min_sec}–${cfg.random_max_sec}` : cfg.fixed_interval_sec,
    retention: cfg.retention_days,
  });
  if (cfg.texts) { setServerTexts(cfg.texts); write({ texts: cfg.texts }); }
}

/** Show a window once per screen: re-requesting the same screen just focuses it (no destroy/recreate flicker). */
function show(file: string, opts: Electron.BrowserWindowConstructorOptions = {}) {
  if (win && !win.isDestroyed()) {
    if (winFile === file) { if (!win.isVisible()) win.show(); win.focus(); return; }
    win.destroy();
  }
  winFile = file;
  win = createSecureWindow(file, opts);
}

/** Close only the one-time flow windows (login/consent/permission); never the settings window. */
function closeFlowWindow() {
  if (win && !win.isDestroyed() && winFile !== 'index.html') { win.destroy(); win = null; winFile = ''; }
}

// Windows stores the command line in the Run key and only reports openAtLogin=true when asked with the SAME args.
const autostartOn = () => app.getLoginItemSettings({ args: ['--hidden'] }).openAtLogin;
function setAutostart(v: boolean): boolean {
  app.setLoginItemSettings({ openAtLogin: v, openAsHidden: true, args: ['--hidden'] });
  const on = autostartOn();
  logWrite('INFO', `autostart set=${v} now=${on}`);
  return on;
}

/** Decide which screen the user needs next; start capture engine only when everything is satisfied. */
async function route(silent = false, openMain = false): Promise<void> {
  logWrite('INFO', `route silent=${silent} openMain=${openMain} hasToken=${!!getToken()}`);
  state.set({ authed: !!getToken() });
  // Login-launch (hidden): never pop a window; the tray status shows what is missing instead.
  const quiet = silent && launchedHidden;
  if (!getToken()) return quiet ? undefined : show('login.html', { height: 380 });
  try {
    const cfg = await fetchConfig();
    applyConfig(cfg);
    const p = read();
    const consentOk = !!p.consentAcceptedAt && p.consentVersion === cfg.consent_version;
    state.set({ consent: consentOk, online: true });
    if (!consentOk) return quiet ? undefined : show('consent.html', { height: 560 });
  } catch (e) {
    if (e instanceof ApiError && e.status === 401) { setToken(null); state.set({ authed: false }); return quiet ? undefined : show('login.html', { height: 380 }); }
    state.set({ online: false });
    console.warn('[config] unreachable, using cached values', (e as Error).message);
    state.set({ consent: !!read().consentAcceptedAt });
    if (!read().consentAcceptedAt) return;
  }
  if (process.platform === 'darwin' && refreshPermission() !== 'granted') {
    return quiet ? undefined : show('permission.html', { height: 420 });
  }
  closeFlowWindow();
  if (openMain) show('index.html');
  startEngine();
}

function startEngine() {
  if (engineStarted) return;
  engineStarted = true;
  state.set({ paused: !!read().paused });
  startScheduler(); startIdleWatch(); startQueue();
  setInterval(async () => {
    try { applyConfig(await fetchConfig()); } catch { /* keep last config */ }
  }, CONFIG_REFRESH_MS);
  captureNow();
}

app.whenReady().then(async () => {
  initLog();
  setServerTexts(read().texts); // offline-first: last known server texts
  // Branding for the sign-in screen (before any token exists); best-effort.
  void getPublicTexts().then((r) => { setServerTexts(r.texts); write({ texts: r.texts }); }).catch(() => undefined);
  textEvents.on('changed', () => BrowserWindow.getAllWindows().forEach((w) => { w.setTitle(t('app_name')); w.webContents.send('texts:changed'); }));
  ipcMain.handle('texts:get', () => allTexts());
  initTray({
    openLogs: openLogFolder,
    togglePause: () => { const v = !state.s.paused; write({ paused: v }); state.set({ paused: v }); if (!v) captureNow(); },
    toggleAutostart: () => { setAutostart(!autostartOn()); },
    isAutostart: autostartOn,
    openSettings: () => { void route(false, true); },
    checkUpdates: () => { void checkForUpdates(); },
    applyUpdate: () => { void applyUpdate(); },
    signOut: signOut,
  });

  ipcMain.handle('status:get', () => state.snapshot());
  state.on('changed', (s) => BrowserWindow.getAllWindows().forEach((w) => w.webContents.send('status:changed', s)));

  ipcMain.handle('auth:login', async (_e, a: { username: string; password: string }) => {
    if (typeof a?.username !== 'string' || typeof a?.password !== 'string') return { ok: false, error: 'Invalid input' };
    try {
      const r = await login(a.username, a.password);
      setToken(r.token); write({ username: r.username, userId: r.user_id });
      void route(false, true); // setup flow: end on the settings window so the user sees it worked
      return { ok: true };
    } catch (e) {
      const host = new URL(API_URL).host;
      if (e instanceof ApiError) return { ok: false, error: e.status === 429 ? 'Too many attempts. Try again later.' : e.status >= 500 ? `Server error (${e.status}) at ${host}.` : `${e.message} (server: ${host})` };
      return { ok: false, error: `Cannot reach ${host}. Check your internet connection or server URL.` };
    }
  });
  ipcMain.handle('server:get', () => new URL(API_URL).host);
  ipcMain.handle('auth:logout', () => signOut());
  ipcMain.handle('consent:get', () => ({ version: read().consentVersion, accepted: !!read().consentAcceptedAt }));
  ipcMain.handle('consent:accept', async () => {
    let version = lastConsentVersion;
    try { version = (await fetchConfig()).consent_version; } catch (e) { logWrite('WARN', 'consent: config fetch failed, using last known version', (e as Error).message); }
    write({ consentAcceptedAt: new Date().toISOString(), consentVersion: version });
    state.set({ consent: true });
    void route(false, true);
  });
  ipcMain.handle('consent:decline', () => { app.quit(); });
  ipcMain.handle('permission:open-settings', () => openScreenSettings());
  ipcMain.handle('permission:recheck', async () => {
    const p = refreshPermission();
    if (p !== 'granted') return p;
    // macOS can report "granted" while this running process still cannot capture until it restarts.
    try { await grabPrimaryScreen(); } catch { return 'restart-needed'; }
    void route();
    return p;
  });
  ipcMain.handle('app:relaunch', () => { app.relaunch(); app.exit(0); });
  ipcMain.handle('settings:get', () => ({ autostart: autostartOn(), paused: !!read().paused }));
  ipcMain.handle('settings:set-autostart', (_e, v: unknown) => setAutostart(v === true));
  ipcMain.handle('settings:set-paused', (_e, v: unknown) => { write({ paused: v === true }); state.set({ paused: v === true }); return v === true; });
  ipcMain.handle('update:get', () => ({ ...getUpdate(), version: getUpdate().version, current: app.getVersion() }));
  ipcMain.handle('update:check', () => checkForUpdates());
  ipcMain.handle('update:apply', () => applyUpdate());
  onUpdate((u) => BrowserWindow.getAllWindows().forEach((w) => w.webContents.send('update:changed', { ...u, current: app.getVersion() })));
  startUpdateChecks();
  ipcMain.handle('app:quit', () => app.quit());
  ipcMain.handle('app:open-logs', () => openLogFolder());

  await route(true);
});

function signOut() {
  setToken(null);
  state.set({ authed: false });
  show('login.html', { height: 380 });
}

app.on('before-quit', () => { void flush(); });
app.on('second-instance', () => { void route(false, true); });
// Keep running in the tray when all windows close.
app.on('window-all-closed', () => {});
