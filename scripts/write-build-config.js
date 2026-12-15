// Writes dist/build-config.json with the backend URL baked in at build time (not a secret).
const fs = require('fs'), path = require('path');
const apiUrl = (process.env.PULSESNAP_API_URL || '').trim();
fs.mkdirSync(path.join(__dirname, '..', 'dist'), { recursive: true });
fs.writeFileSync(path.join(__dirname, '..', 'dist', 'build-config.json'), JSON.stringify({ apiUrl }));
console.log('build-config apiUrl =', apiUrl || '(default)');
