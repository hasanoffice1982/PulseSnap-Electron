import { BrowserWindow, shell } from 'electron';
import * as path from 'path';
import { t } from './texts';

const preload = path.join(__dirname, '..', 'preload', 'preload.js');
const renderer = (f: string) => path.join(__dirname, '..', 'renderer', f);

/** Secure defaults for every window: isolated, sandboxed, no node, no navigation. */
export function createSecureWindow(file: string, opts: Electron.BrowserWindowConstructorOptions = {}): BrowserWindow {
  const win = new BrowserWindow({
    width: 460,
    height: 520,
    show: false,
    resizable: false,
    minimizable: false,
    maximizable: false,
    autoHideMenuBar: true,
    title: t('app_name'),
    webPreferences: {
      preload,
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      webSecurity: true,
      allowRunningInsecureContent: false,
    },
    ...opts,
  });
  win.on('page-title-updated', (e) => e.preventDefault()); // title comes from the server-editable app name
  win.webContents.on('will-navigate', (e) => e.preventDefault());
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https:\/\//.test(url)) void shell.openExternal(url);
    return { action: 'deny' };
  });
  win.webContents.session.setPermissionRequestHandler((_wc, _perm, cb) => cb(false));
  void win.loadFile(renderer(file));
  win.once('ready-to-show', () => win.show());
  return win;
}
