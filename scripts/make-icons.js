// One-off: generates tray icons into assets/. Run: node scripts/make-icons.js
const sharp = require('sharp'), path = require('path');
const pulse = (size, color) => Buffer.from(
  `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 22 22">
   <polyline points="1,11 6,11 8,5 12,17 14,11 21,11" fill="none" stroke="${color}" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>`);
const out = (n) => path.join(__dirname, '..', 'assets', n);
(async () => {
  await sharp(pulse(22, '#000')).resize(22, 22).png().toFile(out('trayTemplate.png'));
  await sharp(pulse(44, '#000')).resize(44, 44).png().toFile(out('trayTemplate@2x.png'));
  await sharp(pulse(32, '#2563eb')).resize(32, 32).png().toFile(out('tray.png'));
  await sharp(Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512"><rect width="512" height="512" rx="110" fill="#2563eb"/><polyline points="60,256 150,256 200,120 280,400 330,256 452,256" fill="none" stroke="#fff" stroke-width="30" stroke-linecap="round" stroke-linejoin="round"/></svg>`)).png().toFile(out('icon.png'));
})();
