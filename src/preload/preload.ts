import { contextBridge, ipcRenderer } from 'electron';

// Whitelist only: the renderer never sees tokens, Node, or raw ipcRenderer.
contextBridge.exposeInMainWorld('pulsesnap', {
  getStatus: () => ipcRenderer.invoke('status:get'),
  onStatus: (cb: (s: unknown) => void) => {
    const h = (_e: unknown, s: unknown) => cb(s);
    ipcRenderer.on('status:changed', h);
    return () => ipcRenderer.removeListener('status:changed', h);
  },
  getTexts: () => ipcRenderer.invoke('texts:get'),
  onTextsChanged: (cb: () => void) => { ipcRenderer.on('texts:changed', () => cb()); },
  serverHost: () => ipcRenderer.invoke('server:get'),
  login: (username: string, password: string) => ipcRenderer.invoke('auth:login', { username, password }),
  logout: () => ipcRenderer.invoke('auth:logout'),
  getConsent: () => ipcRenderer.invoke('consent:get'),
  acceptConsent: () => ipcRenderer.invoke('consent:accept'),
  declineConsent: () => ipcRenderer.invoke('consent:decline'),
  openScreenSettings: () => ipcRenderer.invoke('permission:open-settings'),
  recheckPermission: () => ipcRenderer.invoke('permission:recheck'),
  getSettings: () => ipcRenderer.invoke('settings:get'),
  setAutostart: (v: boolean) => ipcRenderer.invoke('settings:set-autostart', v),
  setPaused: (v: boolean) => ipcRenderer.invoke('settings:set-paused', v),
  getUpdate: () => ipcRenderer.invoke('update:get'),
  checkUpdate: () => ipcRenderer.invoke('update:check'),
  applyUpdate: () => ipcRenderer.invoke('update:apply'),
  onUpdate: (cb: (u: unknown) => void) => {
    const h = (_e: unknown, u: unknown) => cb(u);
    ipcRenderer.on('update:changed', h);
    return () => ipcRenderer.removeListener('update:changed', h);
  },
  openLogs: () => ipcRenderer.invoke('app:open-logs'),
  relaunch: () => ipcRenderer.invoke('app:relaunch'),
  quit: () => ipcRenderer.invoke('app:quit'),
});
