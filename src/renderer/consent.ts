(async () => {
  // Body: line 1 = intro, last line = closing note, lines between = bullets ("Label: text" -> bold label). DOM nodes only.
  const render = () => {
    const root = document.getElementById('body')!;
    root.replaceChildren();
    const lines = tx('consent_body').split('\n').map((l) => l.trim()).filter(Boolean);
    const para = (txt: string) => { const p = document.createElement('p'); p.textContent = txt; return p; };
    if (lines.length < 3) { lines.forEach((l) => root.appendChild(para(l))); return; }
    root.appendChild(para(lines[0]));
    const ul = document.createElement('ul');
    for (const l of lines.slice(1, -1)) {
      const li = document.createElement('li');
      const i = l.indexOf(':');
      if (i > 0 && i < 40) { const b = document.createElement('b'); b.textContent = l.slice(0, i + 1); li.append(b, l.slice(i + 1)); } else li.textContent = l;
      ul.appendChild(li);
    }
    root.appendChild(ul);
    root.appendChild(para(lines[lines.length - 1]));
  };
  document.addEventListener('texts', render);
  await loadTexts();
  document.getElementById('agree')!.addEventListener('click', () => window.pulsesnap.acceptConsent());
  document.getElementById('decline')!.addEventListener('click', () => window.pulsesnap.declineConsent());
})();
