// Server-editable texts. Elements with data-t="key" get textContent (never innerHTML: no markup injection).
let TEXTS: Record<string, string> = {};
const tx = (k: string, v: Record<string, string | number> = {}): string =>
  (TEXTS[k] ?? k).replace(/\{(\w+)\}/g, (m, n) => (n in v ? String(v[n]) : m));
async function loadTexts(): Promise<void> {
  TEXTS = await window.pulsesnap.getTexts();
  document.querySelectorAll<HTMLElement>('[data-t]').forEach((el) => { el.textContent = tx(el.dataset.t!); });
  document.title = tx('app_name');
  document.dispatchEvent(new CustomEvent('texts'));
}
window.pulsesnap.onTextsChanged(() => void loadTexts());
