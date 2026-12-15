import { shell, systemPreferences } from 'electron';
import { state } from './state';

export function checkScreenPermission(): AppPermission {
  if (process.platform !== 'darwin') return 'granted';
  return systemPreferences.getMediaAccessStatus('screen') as AppPermission;
}
type AppPermission = 'granted' | 'denied' | 'not-determined' | 'restricted' | 'unknown';

export function refreshPermission(): AppPermission {
  const p = checkScreenPermission();
  state.set({ permission: p });
  return p;
}

export function openScreenSettings(): void {
  if (process.platform === 'darwin') {
    void shell.openExternal('x-apple.systempreferences:com.apple.preference.security?Privacy_ScreenCapture');
  }
}
