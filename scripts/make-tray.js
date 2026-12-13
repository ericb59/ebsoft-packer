'use strict';
/**
 * Génère les icônes de la barre des menus (images « Template » noires sur fond
 * transparent, que macOS recolore en clair ou en sombre) : bouche fermée et ouverte.
 *   npx electron scripts/make-tray.js
 */
const path = require('path');
const fs = require('fs');
const { app, BrowserWindow } = require('electron');

const face = (open) => `
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 36 36" width="36" height="36">
  <defs><mask id="m">
    <rect width="36" height="36" fill="#fff"/>
    <circle cx="13" cy="15" r="4.2" fill="#000"/><circle cx="23" cy="15" r="4.2" fill="#000"/>
    <circle cx="13.6" cy="15.8" r="1.9" fill="#fff"/><circle cx="23.6" cy="15.8" r="1.9" fill="#fff"/>
    ${open
      ? '<rect x="11" y="21.5" width="14" height="8" rx="4" fill="#000"/><path d="M13 21.5 l1.6 3 l1.6 -3 Z M20 21.5 l1.6 3 l1.6 -3 Z" fill="#fff"/>'
      : '<rect x="11" y="24" width="14" height="2.6" rx="1.3" fill="#000"/><path d="M13 24 l1.4 3 l1.4 -3 Z M20.2 24 l1.4 3 l1.4 -3 Z" fill="#fff"/>'}
  </mask></defs>
  <g mask="url(#m)">
    <path d="M9 9 C 7 5, 8 2, 10.5 1 C 11 4, 12.5 6, 14 7 Z"/>
    <path d="M27 9 C 29 5, 28 2, 25.5 1 C 25 4, 23.5 6, 22 7 Z"/>
    <path d="M18 5 C 28 5, 33 12, 33 20 C 33 28, 27 34, 18 34 C 9 34, 3 28, 3 20 C 3 12, 8 5, 18 5 Z"/>
  </g>
</svg>`;

app.whenReady().then(async () => {
  const w = new BrowserWindow({ width: 36, height: 36, show: false, transparent: true, frame: false, webPreferences: { offscreen: true } });
  const out = path.join(__dirname, '..', 'assets', 'tray');
  fs.mkdirSync(out, { recursive: true });
  for (const [name, open] of [['trayTemplate', false], ['trayOpenTemplate', true]]) {
    const html = `<html><body style="margin:0;background:transparent">${face(open)}</body></html>`;
    await w.loadURL('data:text/html;charset=utf-8,' + encodeURIComponent(html));
    await new Promise((r) => setTimeout(r, 300));
    const img = await w.webContents.capturePage({ x: 0, y: 0, width: 36, height: 36 });
    fs.writeFileSync(path.join(out, `${name}@2x.png`), img.resize({ width: 36, height: 36 }).toPNG());
    fs.writeFileSync(path.join(out, `${name}.png`), img.resize({ width: 18, height: 18, quality: 'best' }).toPNG());
  }
  console.log('Icônes barre des menus :', fs.readdirSync(out).join(', '));
  app.quit();
});
