(async () => {
  const $ = (id: string) => document.getElementById(id)!;
  const s = await window.pulsesnap.getStatus();
  $('status').textContent = s.label;
  window.pulsesnap.onStatus((n) => ($('status').textContent = n.label));
  const set = await window.pulsesnap.getSettings();
  const auto = $('autostart') as HTMLInputElement, paused = $('paused') as HTMLInputElement;
  auto.checked = set.autostart; paused.checked = set.paused;
  auto.addEventListener('change', async () => (auto.checked = await window.pulsesnap.setAutostart(auto.checked)));
  paused.addEventListener('change', async () => (paused.checked = await window.pulsesnap.setPaused(paused.checked)));
  const mac = navigator.userAgent.includes('Mac');
  const renderUpdate = (u: any) => {
    $('ver').textContent = u.current || '';
    const btn = $('updbtn') as HTMLButtonElement;
    const v = u.version ? ' v' + u.version : '';
    const map: Record<string, [string, string, boolean]> = {
      idle: ['', 'Check for updates', false], none: ['You are up to date.', 'Check for updates', false],
      checking: ['Checking…', 'Check for updates', true], error: ['Update check failed.', 'Retry', false],
      available: ['Update' + v + ' available.', 'Download update', false], downloading: ['Downloading' + v + '…', 'Downloading…', true],
      downloaded: [mac ? 'Downloaded. Drag PulseSnap to Applications, then reopen it.' : 'Update' + v + ' ready.', mac ? 'Open installer' : 'Restart to update', false],
    };
    const [text, label, dis] = map[u.phase] || map.idle;
    $('upd').textContent = text; btn.textContent = label; btn.disabled = dis;
    btn.dataset.phase = u.phase;
  };
  renderUpdate(await window.pulsesnap.getUpdate());
  window.pulsesnap.onUpdate(renderUpdate);
  $('updbtn').addEventListener('click', () => {
    const p = ($('updbtn') as HTMLElement).dataset.phase;
    if (p === 'available' || p === 'downloaded') void window.pulsesnap.applyUpdate(); else void window.pulsesnap.checkUpdate();
  });
  $('signout').addEventListener('click', () => window.pulsesnap.logout());
  $('quit').addEventListener('click', () => window.pulsesnap.quit());
})();
