const st = document.getElementById('st')!;
const restart = document.getElementById('restart') as HTMLButtonElement;
const MSG: Record<string, string> = {
  denied: 'Not enabled yet. Switch PulseSnap on in System Settings, then come back here.',
  'not-determined': 'Not enabled yet. Switch PulseSnap on in System Settings, then come back here.',
  'restart-needed': 'Enabled, but macOS only applies it after PulseSnap restarts. Click Restart PulseSnap.',
  granted: 'Permission granted. Starting capture…',
};
const check = async () => {
  const s = await window.pulsesnap.recheckPermission();
  st.textContent = MSG[s] || 'Status: ' + s;
  restart.hidden = s !== 'restart-needed';
};
document.getElementById('open')!.addEventListener('click', () => window.pulsesnap.openScreenSettings());
document.getElementById('check')!.addEventListener('click', check);
restart.addEventListener('click', () => window.pulsesnap.relaunch());
window.addEventListener('focus', check); // re-check automatically when you come back from System Settings
setInterval(check, 3000);
void check();
