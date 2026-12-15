import { app, Menu, nativeImage, Tray } from 'electron';
import * as path from 'path';
import { state } from './state';
import { t, textEvents } from './texts';

let tray: Tray | null = null;

export interface TrayActions {
  togglePause(): void;
  toggleAutostart(): void;
  isAutostart(): boolean;
  openSettings(): void;
  signOut(): void;
  checkUpdates(): void;
  applyUpdate(): void;
  openLogs(): void;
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

function updateItems(u: string | null, a: TrayActions): Electron.MenuItemConstructorOptions[] {
  const mac = process.platform === 'darwin';
  if (u === 'available') return [{ label: t('menu_update_available'), click: a.applyUpdate }];
  if (u === 'downloading') return [{ label: t('menu_update_downloading'), enabled: false }];
  if (u === 'downloaded') return [{ label: mac ? t('menu_update_downloaded_mac') : t('menu_update_restart'), click: a.applyUpdate }];
  if (u === 'checking') return [{ label: t('menu_update_checking'), enabled: false }];
  return [{ label: u === 'error' ? t('menu_update_failed') : t('menu_check_updates'), click: a.checkUpdates }];
}

export function initTray(actions: TrayActions): Tray {
  tray = new Tray(icon());
  tray.setToolTip(t('app_name'));
  const win = process.platform === 'win32' || !!process.env.PULSESNAP_SIM_WIN;
  // Single click -> small menu only (after a short wait to rule out a double-click);
  // double-click -> open the window. No setContextMenu: it would swallow click/double-click events on macOS.
  let menu: Electron.Menu | null = null;
  let clickTimer: NodeJS.Timeout | null = null;
  const popUp = () => { if (menu) tray!.popUpContextMenu(menu); };
  if (win) {
    // Windows convention: left click (or double click) opens the window, right click opens the menu.
    // The macOS "click waits for a possible double-click" timer is too slow for the Windows double-click interval.
    tray.on('click', () => actions.openSettings());
    tray.on('double-click', () => actions.openSettings());
    tray.on('right-click', popUp);
  } else {
    tray.on('click', () => {
      if (clickTimer) clearTimeout(clickTimer);
      clickTimer = setTimeout(() => { clickTimer = null; popUp(); }, 300);
    });
    tray.on('double-click', () => {
      if (clickTimer) { clearTimeout(clickTimer); clickTimer = null; }
      actions.openSettings();
    });
    tray.on('right-click', popUp);
  }
  const render = () => {
    const s = state.snapshot();
    tray!.setToolTip(`${t('app_name')} – ${s.label}`);
    if (process.platform === 'darwin') tray!.setTitle('');
    menu = Menu.buildFromTemplate([
      { label: t('menu_status', { status: s.label }), enabled: false },
      { type: 'separator' },
      { label: t('menu_open'), click: actions.openSettings },
      { label: s.paused ? t('menu_resume') : t('menu_pause'), enabled: s.authed && s.consent, click: actions.togglePause },
      ...updateItems(s.update, actions),
      { label: t('menu_start_at_login'), type: 'checkbox', checked: actions.isAutostart(), click: actions.toggleAutostart },
      { type: 'separator' },
      { label: t('menu_open_logs'), click: actions.openLogs },
      { label: t('menu_quit'), click: () => app.quit() },
    ]);
  };
  state.on('changed', render);
  textEvents.on('changed', () => { state.emit('changed', state.snapshot()); });
  render();
  return tray;
}

export function trayBounds(): Electron.Rectangle | null {
  return tray ? tray.getBounds() : null;
}
