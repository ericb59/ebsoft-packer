'use strict';
/**
 * Génère build/icon.png (1024×1024) à partir du dessin de Grignotin.
 *   npm run icon
 */
const path = require('path');
const fs = require('fs');
const { app, BrowserWindow } = require('electron');

const html = `<!DOCTYPE html><html><head><style>
html,body{margin:0;width:1024px;height:1024px;background:transparent;overflow:hidden}
.tile{position:absolute;left:100px;top:100px;width:824px;height:824px;border-radius:185px;
  background:radial-gradient(circle at 30% 20%,#fff3c4 0%,transparent 55%),linear-gradient(160deg,#ffe08a 0%,#ffc29e 55%,#ffb3cf 100%);
  overflow:hidden}
.tile::after{content:'';position:absolute;inset:0;border-radius:185px;box-shadow:inset 0 0 0 14px #2a1745}
svg{position:absolute;left:32px;top:118px;width:760px;height:760px}
</style></head><body><div class="tile">
<svg viewBox="0 0 300 300">
<defs><radialGradient id="g" cx="38%" cy="28%" r="80%"><stop offset="0" stop-color="#b9a0ff"/><stop offset=".6" stop-color="#8a5cff"/><stop offset="1" stop-color="#6b3cf0"/></radialGradient>
<linearGradient id="h" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffe08a"/><stop offset="1" stop-color="#ffb347"/></linearGradient></defs>
<g stroke="#2a1745" stroke-linejoin="round">
<path d="M94 72 C 80 44, 84 22, 100 10 C 103 32, 113 50, 126 58 Z" fill="url(#h)" stroke-width="6"/>
<path d="M206 72 C 220 44, 216 22, 200 10 C 197 32, 187 50, 174 58 Z" fill="url(#h)" stroke-width="6"/>
<path d="M150 44 C 232 44, 270 104, 268 172 C 266 240, 222 282, 150 282 C 78 282, 34 240, 32 172 C 30 104, 68 44, 150 44 Z" fill="url(#g)" stroke-width="7"/>
</g>
<ellipse cx="74" cy="182" rx="15" ry="9" fill="#ff7eb6" opacity=".55"/><ellipse cx="226" cy="182" rx="15" ry="9" fill="#ff7eb6" opacity=".55"/>
<circle cx="112" cy="122" r="30" fill="#fff" stroke="#2a1745" stroke-width="6"/><circle cx="188" cy="122" r="30" fill="#fff" stroke="#2a1745" stroke-width="6"/>
<circle cx="116" cy="128" r="13" fill="#2a1745"/><circle cx="184" cy="128" r="13" fill="#2a1745"/>
<circle cx="121" cy="122" r="4.5" fill="#fff"/><circle cx="189" cy="122" r="4.5" fill="#fff"/>
<path d="M86 78 Q 110 66 134 76" fill="none" stroke="#2a1745" stroke-width="7" stroke-linecap="round"/>
<path d="M166 76 Q 190 66 214 78" fill="none" stroke="#2a1745" stroke-width="7" stroke-linecap="round"/>
<rect x="88" y="165" width="124" height="60" rx="30" fill="#3b0f2f" stroke="#2a1745" stroke-width="6"/>
<ellipse cx="150" cy="212" rx="32" ry="11" fill="#ff5d8f"/>
<g fill="#fff" stroke="#2a1745" stroke-width="3" stroke-linejoin="round">
<path d="M110 168 L 119 189 L 128 168 Z"/><path d="M172 168 L 181 189 L 190 168 Z"/>
<path d="M134 222 L 141 208 L 148 222 Z"/><path d="M152 222 L 159 208 L 166 222 Z"/></g>
</svg></div></body></html>`;

app.whenReady().then(async () => {
  const w = new BrowserWindow({
    width: 1024, height: 1024, show: false, transparent: true, frame: false,
    webPreferences: { offscreen: true },
  });
  w.webContents.setFrameRate(1);
  await w.loadURL('data:text/html;charset=utf-8,' + encodeURIComponent(html));
  await new Promise((r) => setTimeout(r, 600));
  const img = await w.webContents.capturePage();
  const out = path.join(__dirname, '..', 'build', 'icon.png');
  fs.writeFileSync(out, img.resize({ width: 1024, height: 1024 }).toPNG());
  console.log('Icône écrite :', out, img.getSize());
  app.quit();
});
