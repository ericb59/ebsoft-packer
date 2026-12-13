'use strict';
/**
 * Outil de développement : lance l'app avec des réglages isolés, la promène
 * dans ses différents états et enregistre des captures PNG.
 *   npx electron scripts/snapshot.js <dossierTest> <zipTest> <dossierSortie>
 */
const path = require('path');
const fs = require('fs');
const { app, BrowserWindow } = require('electron');

const [testDir, testZip, outDir] = process.argv.slice(-3);
app.setPath('userData', path.join(outDir, 'userdata'));
fs.mkdirSync(path.join(outDir, 'userdata'), { recursive: true });
fs.writeFileSync(path.join(outDir, 'userdata', 'settings.json'), JSON.stringify({
  destDir: path.join(outDir, 'zips'),
  lang: 'fr',
  sound: false,
  tray: false,
  usbPrompt: false,
  winJunk: true,
  stats: { crumbs: 1180, bytes: 812340, zips: 4, cleans: 3, dsStore: 140 },
  achievements: { first_meal: '2026-12-01T10:00:00Z', ds100: '2026-12-02T10:00:00Z', tickle: '2026-12-03T10:00:00Z' },
}));
fs.mkdirSync(path.join(outDir, 'zips'), { recursive: true });

// Pas de vraie Corbeille pendant les captures : on garde une copie à côté.
const electron = require('electron');
try {
  electron.shell.trashItem = async (f) => fs.renameSync(f, path.join(outDir, 'corbeille-' + path.basename(f)));
} catch (e) { console.log('stub corbeille impossible', e.message); }

require('../main.js');

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

app.whenReady().then(async () => {
  await sleep(1800);
  const w = BrowserWindow.getAllWindows()[0];
  w.webContents.setBackgroundThrottling(false);
  w.show();
  const js = (code) => w.webContents.executeJavaScript(code);
  const click = (sel) => js(`document.querySelector(${JSON.stringify(sel)}).click()`);
  const shot = async (name) => {
    const img = await w.webContents.capturePage();
    fs.writeFileSync(path.join(outDir, name + '.png'), img.toPNG());
  };
  w.webContents.on('console-message', (e) => {
    const lvl = e.level;
    if (lvl === 'error' || lvl === 'warning' || lvl === 3 || lvl === 2) console.log('[renderer]', e.message);
  });

  await shot('01-accueil-fr');
  w.webContents.send('open-path', testDir);
  w.webContents.send('open-path', testZip);
  await sleep(2400);
  await js(`document.querySelector('#junkDetails').open = true`);
  await shot('02-liste');
  await js(`document.querySelector('#junkDetails').open = false`);
  await click('#btnZip');
  await sleep(1500);
  await shot('03-mange');
  await sleep(2900);
  await shot('04-manivelle');
  await sleep(11000);
  await shot('05-paquets');
  await click('#statsBadge');
  await sleep(900);
  await shot('06-ventre');
  await click('#btnSettings');
  await sleep(700);
  await shot('07-reglages');
  await click('#btnHelp');
  await sleep(700);
  await shot('08-aide');
  await click('#btnHistory');
  await sleep(900);
  await shot('09-historique');
  await click('[data-view="history"] .btn-back');
  await sleep(500);

  // Anglais
  await click('#langMini [data-lang="en"]');
  await sleep(900);
  await click('#btnAgain');
  await sleep(1400);
  await shot('10-accueil-en');
  w.webContents.send('open-path', testDir);
  await sleep(2000);
  await shot('11-liste-en');
  await click('#btnHelp');
  await sleep(700);
  await shot('12-aide-en');
  await click('[data-view="help"] .btn-back');

  // Clé USB (vue seulement : le dossier de test joue la clé)
  w.webContents.send('usb:show', { path: testDir, name: 'KEY_16GB', fs: 'MS-DOS (FAT32)', size: 16e9 });
  await sleep(1800);
  await shot('13-usb-en');
  await click('#btnUsbLater');
  await sleep(500);

  // Mal de mer, sieste, tenue de légende
  w.webContents.send('monster:shaken');
  await sleep(1200);
  await shot('14-mal-de-mer');
  await sleep(3000);
  await js(`document.querySelector('#monster').dataset.state = 'sleep'`);
  await sleep(600);
  await shot('15-sieste');
  await js(`document.querySelector('#monster').dataset.state = 'idle'; document.querySelector('#monster').dataset.rank = '5'`);
  await sleep(500);
  await shot('16-legende');

  // Mini-jeu
  for (const k of 'yum') await js(`document.dispatchEvent(new KeyboardEvent('keydown', { key: '${k}' }))`);
  await sleep(4200);
  await shot('17-jeu');
  await js(`document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))`);
  await sleep(1200);
  await shot('18-fin-jeu');

  const s = JSON.parse(fs.readFileSync(path.join(outDir, 'userdata', 'settings.json'), 'utf8'));
  console.log('OK zips:', fs.readdirSync(path.join(outDir, 'zips')).join(', '));
  console.log('Historique:', s.history.map((h) => h.name).join(', '));
  console.log('Succès:', Object.keys(s.achievements).join(', '));
  console.log('Stats:', JSON.stringify(s.stats));
  app.quit();
});
