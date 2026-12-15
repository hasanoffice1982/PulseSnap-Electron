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
  const render = () => {
    const s = state.snapshot();
    const last = s.lastCapture ? new Date(s.lastCapture).toLocaleTimeString() : '—';
    tray!.setToolTip(`PulseSnap – ${s.label}`);
    if (process.platform === 'darwin') tray!.setTitle('');
    tray!.setContextMenu(
      Menu.buildFromTemplate([
        { label: `Status: ${s.label}`, enabled: false },
        { label: `Last capture: ${last}`, enabled: false },
        { type: 'separator' },
        { label: s.paused ? 'Resume capturing' : 'Pause capturing', enabled: s.authed && s.consent, click: actions.togglePause },
        { label: 'Start at login', type: 'checkbox', checked: actions.isAutostart(), click: actions.toggleAutostart },
        { type: 'separator' },
        { label: 'Open PulseSnap…', click: actions.openSettings },
        { label: 'Sign out', enabled: s.authed, click: actions.signOut },
        { label: 'Quit PulseSnap', click: () => app.quit() },
      ]),
    );
  };
  state.on('changed', render);
  render();
  return tray;
}

export function trayBounds(): Electron.Rectangle | null {
  return tray ? tray.getBounds() : null;
}
