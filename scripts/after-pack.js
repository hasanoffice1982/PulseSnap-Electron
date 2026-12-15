// electron-builder afterPack: give the macOS app a STABLE code identity (designated requirement = bundle id only).
// Without it each build is a "new app" to macOS, so Screen Recording / keychain grants are lost on every update.
const { execFileSync } = require('child_process');
const path = require('path');
exports.default = async function (ctx) {
  if (ctx.electronPlatformName !== 'darwin') return;
  const app = path.join(ctx.appOutDir, `${ctx.packager.appInfo.productFilename}.app`);
  execFileSync('codesign', ['--force', '--deep', '--sign', '-', app], { stdio: 'inherit' });
  execFileSync('codesign', ['--force', '--sign', '-', '-r=designated => identifier "com.pulsesnap.desktop"', app], { stdio: 'inherit' });
};
