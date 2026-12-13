'use strict';
/**
 * Hook electron-builder (afterPack) : signature « ad-hoc » de l'app.
 * Sans compte développeur Apple, c'est ce qui permet à macOS (Apple Silicon)
 * de lancer l'app une fois l'Info.plist modifié.
 *
 * Le projet vit sur un Bureau synchronisé par iCloud, qui recolle des
 * attributs Finder (« detritus » pour codesign). On signe donc une copie
 * hors iCloud, puis on la remet en place.
 */
const fs = require('fs');
const os = require('os');
const path = require('path');
const { execFileSync } = require('child_process');

const run = (cmd, args) => execFileSync(cmd, args, { stdio: 'inherit' });

exports.default = async function adhocSign(context) {
  if (context.electronPlatformName !== 'darwin') return;
  const name = `${context.packager.appInfo.productFilename}.app`;
  const appPath = path.join(context.appOutDir, name);
  const stage = fs.mkdtempSync(path.join(os.tmpdir(), 'ebpacker-sign-'));
  const staged = path.join(stage, name);
  try {
    run('ditto', ['--norsrc', '--noextattr', appPath, staged]);
    run('xattr', ['-cr', staged]);
    run('codesign', ['--force', '--deep', '--sign', '-', staged]);
    run('codesign', ['--verify', '--deep', '--strict', staged]);
    fs.rmSync(appPath, { recursive: true, force: true });
    run('ditto', ['--norsrc', '--noextattr', staged, appPath]);
    console.log('  • signature ad-hoc OK');
  } finally {
    fs.rmSync(stage, { recursive: true, force: true });
  }
};
