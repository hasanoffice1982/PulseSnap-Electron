const st = document.getElementById('st')!;
const check = async () => { st.textContent = 'Current status: ' + (await window.pulsesnap.recheckPermission()); };
document.getElementById('open')!.addEventListener('click', () => window.pulsesnap.openScreenSettings());
document.getElementById('check')!.addEventListener('click', check);
window.addEventListener('focus', check);
void check();
