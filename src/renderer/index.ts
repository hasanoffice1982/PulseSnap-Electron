(async () => {
  await loadTexts();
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
      idle: ['', tx('update_check_btn'), false], none: [u.message === 'no-release' ? tx('update_no_release') : tx('update_up_to_date'), tx('update_check_btn'), false],
      checking: [tx('update_checking'), tx('update_check_btn'), true], error: [u.message ? `${tx('update_failed')} (${u.message})` : tx('update_failed'), tx('update_retry'), false],
      available: [tx('update_available', { v }), tx('update_download'), false], downloading: [tx('update_downloading', { v }), tx('update_downloading_btn'), true],
      downloaded: [mac ? tx('update_downloaded_mac') : tx('update_ready', { v }), mac ? tx('update_open_installer') : tx('update_restart_btn'), false],
    };
    const [text, label, dis] = map[u.phase] || map.idle;
    $('upd').textContent = text; btn.textContent = label; btn.disabled = dis;
    btn.dataset.phase = u.phase;
  };
  let lastUpd: any = await window.pulsesnap.getUpdate();
  const rerender = () => renderUpdate(lastUpd);
  rerender();
  document.addEventListener('texts', rerender);
  window.pulsesnap.onUpdate((u) => { lastUpd = u; rerender(); });
  $('updbtn').addEventListener('click', () => {
    const p = ($('updbtn') as HTMLElement).dataset.phase;
    if (p === 'available' || p === 'downloaded') void window.pulsesnap.applyUpdate(); else void window.pulsesnap.checkUpdate();
  });
  $('logs').addEventListener('click', () => window.pulsesnap.openLogs());
  $('signout').addEventListener('click', () => window.pulsesnap.logout());
  $('quit').addEventListener('click', () => window.pulsesnap.quit());
})();
