import { app, Menu, nativeImage, Tray } from 'electron';
import * as path from 'path';
import { state } from './state';

let tray: Tray | null = null;

export interface TrayActions {
  togglePause(): void;
  toggleAutostart(): void;
  isAutostart(): boolean;
  openSettings(): void;
  signOut(): void;
}

function icon(): Electron.NativeImage {
  const dir = path.join(__dirname, '..', '..', 'assets');
  if (process.platform === 'darwin') {
    const img = nativeImage.createFromPath(path.join(dir, 'trayTemplate.png'));
    img.setTemplateImage(true);
    return img;
  }
  return nativeImage.createFromPath(path.join(dir, 'tray.png'));
}

export function initTray(actions: TrayActions): Tray {
  tray = new Tray(icon());
  tray.setToolTip('PulseSnap');
  // Single click -> small menu only (after a short wait to rule out a double-click);
  // double-click -> open the window. No setContextMenu: it would swallow click/double-click events on macOS.
  let menu: Electron.Menu | null = null;
  let clickTimer: NodeJS.Timeout | null = null;
  const popUp = () => { if (menu) tray!.popUpContextMenu(menu); };
  tray.on('click', () => {
    if (clickTimer) clearTimeout(clickTimer);
    clickTimer = setTimeout(() => { clickTimer = null; popUp(); }, 300);
  });
  tray.on('double-click', () => {
    if (clickTimer) { clearTimeout(clickTimer); clickTimer = null; }
    actions.openSettings();
  });
  tray.on('right-click', popUp);
  const render = () => {
    const s = state.snapshot();
    tray!.setToolTip(`PulseSnap – ${s.label}`);
    if (process.platform === 'darwin') tray!.setTitle('');
    menu = Menu.buildFromTemplate([
      { label: `Status: ${s.label}`, enabled: false },
      { type: 'separator' },
      { label: 'Open PulseSnap…', click: actions.openSettings },
      { label: s.paused ? 'Resume capturing' : 'Pause capturing', enabled: s.authed && s.consent, click: actions.togglePause },
      { label: 'Start at login', type: 'checkbox', checked: actions.isAutostart(), click: actions.toggleAutostart },
      { type: 'separator' },
      { label: 'Quit PulseSnap', click: () => app.quit() },
    ]);
  };
  state.on('changed', render);
  render();
  return tray;
}

export function trayBounds(): Electron.Rectangle | null {
  return tray ? tray.getBounds() : null;
}
