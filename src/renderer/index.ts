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
  $('signout').addEventListener('click', () => window.pulsesnap.logout());
  $('quit').addEventListener('click', () => window.pulsesnap.quit());
})();
