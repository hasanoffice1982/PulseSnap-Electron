(async () => {
  await loadTexts();
  let host = '';
  const showHost = () => { document.getElementById('srv')!.textContent = tx('login_server', { host }); };
  document.addEventListener('texts', showHost);
  document.getElementById('f')!.addEventListener('submit', async (e) => {
    e.preventDefault();
    const err = document.getElementById('err')!;
    err.textContent = '';
    const r = await window.pulsesnap.login(
      (document.getElementById('u') as HTMLInputElement).value,
      (document.getElementById('p') as HTMLInputElement).value,
    );
    if (!r.ok) err.textContent = r.error || 'Sign-in failed';
  });
  host = await window.pulsesnap.serverHost();
  showHost();
})();
