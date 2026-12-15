(async () => {
  const st = document.getElementById('st')!;
  const restart = document.getElementById('restart') as HTMLButtonElement;
  let last = '';
  const show = () => {
    const key = last === 'restart-needed' ? 'permission_msg_restart' : last === 'granted' ? 'permission_msg_granted' : 'permission_msg_denied';
    st.textContent = last ? tx(key) : '';
    restart.hidden = last !== 'restart-needed';
  };
  const check = async () => { last = await window.pulsesnap.recheckPermission(); show(); };
  document.addEventListener('texts', show);
  await loadTexts();
  document.getElementById('open')!.addEventListener('click', () => window.pulsesnap.openScreenSettings());
  document.getElementById('check')!.addEventListener('click', check);
  restart.addEventListener('click', () => window.pulsesnap.relaunch());
  window.addEventListener('focus', check); // re-check automatically when you come back from System Settings
  setInterval(check, 3000);
  void check();
})();
