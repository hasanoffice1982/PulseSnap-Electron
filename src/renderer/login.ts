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

window.pulsesnap.serverHost().then((h) => { document.getElementById('srv')!.textContent = 'Server: ' + h; });
