'use strict';
const {
  app, BrowserWindow, ipcMain, dialog, shell, Menu, Notification, ShareMenu, clipboard,
} = require('electron');
const path = require('path');
const fs = require('fs');
const os = require('os');
const crypto = require('crypto');
const engine = require('./src/engine');
const zipclean = require('./src/zipclean');
const finderAction = require('./src/finder-action');
const settings = require('./src/settings');
const usb = require('./src/usb');
const trayUi = require('./src/tray');
const s3 = require('./src/s3');
const secret = require('./src/secret');
const update = require('./src/update');
const { resolveLang, translator, rankIndex } = require('./src/i18n-main');

const SITE = 'https://ebsoft.studio/packer/'; // page de l'app : présentation, téléchargement, nouveautés

app.setName('EBSoft Packer');

let win = null;
let pendingPaths = []; // éléments ouverts (Finder, Dock, barre des menus) avant que la fenêtre soit prête
let pendingUsb = null;
let busy = false;
let quitting = false;

const lang = () => resolveLang(settings.load().lang, app.getPreferredSystemLanguages());
// Numéro affiché en bas de la fenêtre : celui de package.json (aussi juste en développement).
const APP_VERSION = require('./package.json').version;
const t = (key, ...args) => translator(lang(), settings.load().character)(key, ...args);

// ---------- Fenêtre ----------

function createWindow() {
  win = new BrowserWindow({
    width: 620,
    height: 860,
    minWidth: 560,
    minHeight: 780,
    show: false,
    titleBarStyle: 'hiddenInset',
    trafficLightPosition: { x: 18, y: 18 },
    backgroundColor: '#FFE08A',
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });
  win.loadFile(path.join(__dirname, 'renderer', 'index.html'));
  win.once('ready-to-show', () => win.show());
  win.webContents.on('will-navigate', (e) => e.preventDefault());
  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  trackShake(win);
  win.on('closed', () => { win = null; trayUi.setWorking(false); });
}

function showWindow() {
  if (!win) createWindow();
  else { if (win.isMinimized()) win.restore(); win.show(); win.focus(); }
}

function send(channel, payload) {
  if (win && !win.isDestroyed()) win.webContents.send(channel, payload);
}

function ready() {
  return win && !win.isDestroyed() && !win.webContents.isLoading();
}

function openPaths(paths) {
  if (ready()) {
    for (const p of paths) send('open-path', p);
    showWindow();
  } else {
    pendingPaths.push(...paths);
    if (app.isReady()) showWindow();
  }
}

/** Fenêtre secouée vite → Grignotin a le mal de mer. */
function trackShake(w) {
  let last = null;
  let travel = 0;
  let since = Date.now();
  w.on('move', () => {
    const [x, y] = w.getPosition();
    const now = Date.now();
    if (now - since > 700) { travel = 0; since = now; }
    if (last) travel += Math.abs(x - last[0]) + Math.abs(y - last[1]);
    last = [x, y];
    if (travel > 1400) { travel = 0; since = now; send('monster:shaken'); }
  });
}

function notify(title, body) {
  if (win && win.isFocused()) return;
  if (!Notification.isSupported()) return;
  const n = new Notification({ title, body, silent: false });
  n.on('click', showWindow);
  n.show();
}

// ---------- Réglages ----------

function homeLabel(p) {
  if (!p) return null;
  const home = os.homedir();
  return p.startsWith(home) ? '~' + p.slice(home.length) : p;
}

function publicSettings() {
  // La clé secrète chiffrée et la liste des envois ne vont pas à l'interface.
  const { uploads, s3: c, ...s } = settings.load();
  return {
    ...s,
    s3: {
      provider: c.provider, endpoint: c.endpoint, region: c.region, bucket: c.bucket, prefix: c.prefix,
      accessKeyId: c.accessKeyId, hasSecret: !!c.secretEnc,
    },
    s3Ready: s3Ready(),
    destLabel: homeLabel(s.destDir),
    langEffective: lang(),
    finder: finderStatus(),
    version: APP_VERSION,
  };
}

function cleanOpts(o) {
  const s = settings.load();
  return {
    hiddenAll: !!(o ? o.hiddenAll : s.hiddenAll),
    winSafe: !(o ? o.winSafe === false : s.winSafe === false),
    winJunk: !!(o ? o.winJunk : s.winJunk),
  };
}

// ---------- Vérifications et erreurs ----------

const isZipName = (p) => /\.zip$/i.test(p);

async function inspect(p) {
  if (typeof p !== 'string' || !p) return { ok: false, error: t('errEmpty') };
  const abs = path.resolve(p);
  const name = path.basename(abs);
  let st;
  try { st = await fs.promises.stat(abs); } catch { return { ok: false, error: t('errGone', name) }; }
  if (st.isFile()) return { ok: true, path: abs, name, kind: isZipName(abs) ? 'zip' : 'file', size: st.size };
  if (!st.isDirectory()) return { ok: false, error: t('errNotDir', name) };
  if (engine.isForbiddenRoot(abs)) return { ok: false, error: t('errTooBig', name) };
  return { ok: true, path: abs, name, kind: 'dir' };
}

function isDir(p) {
  try { return fs.statSync(p).isDirectory(); } catch { return false; }
}

function friendly(err) {
  const code = err && err.code;
  if (code === 'ZIP_ENCRYPTED') return t('errZipLocked');
  if (code === 'ZIP_INVALID') return t('errZipBad');
  if (code === 'EACCES' || code === 'EPERM') return t('errAccess');
  if (code === 'ENOSPC') return t('errSpace');
  if (code === 'ENOENT') return t('errMissing');
  return t('errOther', err && err.message ? err.message : String(err));
}

/** Un fichier seul n'a rien à croquer : il ne peut qu'être envoyé par lien. */
function fileSummary(info) {
  return {
    kind: 'file', root: info.path, name: info.name, zipName: null, junkCount: 0, junkSize: 0, groups: [], sample: [],
    keptSample: [info.name], keptFiles: 1, keptDirs: 0, keptSize: info.size, renamed: 0, longPaths: 0, symlinks: 0,
    errors: 0, repaired: 0,
  };
}

const { crumbCounts } = require('./src/progress');

async function pickDest() {
  const cur = settings.load().destDir;
  const r = await dialog.showOpenDialog(win, {
    title: t('destTitle'),
    message: t('destMessage'),
    buttonLabel: t('destButton'),
    defaultPath: cur && isDir(cur) ? cur : app.getPath('desktop'),
    properties: ['openDirectory', 'createDirectory'],
  });
  if (r.canceled || !r.filePaths[0]) return null;
  settings.saveDest(r.filePaths[0]);
  return r.filePaths[0];
}

// ---------- Clic droit du Finder ----------

function appBundlePath() {
  return app.isPackaged ? path.resolve(process.execPath, '..', '..', '..') : null;
}

function finderStatus() {
  return { available: app.isPackaged, installed: finderAction.isInstalled() };
}

async function installFinderAction() {
  if (!app.isPackaged) return { ok: false, error: t('errFinderDev') };
  try {
    await finderAction.install({ appPath: appBundlePath(), lang: lang() });
    buildMenu();
    return { ok: true, ...finderStatus() };
  } catch (err) {
    return { ok: false, error: friendly(err) };
  }
}

async function uninstallFinderAction() {
  try {
    await finderAction.uninstall();
    buildMenu();
    return { ok: true, ...finderStatus() };
  } catch (err) {
    return { ok: false, error: friendly(err) };
  }
}

// ---------- Barre des menus ----------

const trayCtx = {
  t: (...a) => t(...a),
  stats: () => settings.load().stats,
  rankName: () => t('ranks')[rankIndex(settings.load().stats.crumbs)],
  history: () => settings.load().history.filter((h) => fs.existsSync(h.path)),
  usbList: () => usb.listExternal(),
  onOpen: showWindow,
  onPick: () => { showWindow(); setTimeout(() => send('menu:open'), ready() ? 0 : 900); },
  onReveal: (p) => shell.showItemInFolder(p),
  onUsb: (vol) => showUsb(vol),
  onDrop: (paths) => openPaths(paths),
  onQuit: () => { quitting = true; app.quit(); },
};

function syncTray() {
  if (settings.load().tray) trayUi.create(trayCtx);
  else trayUi.destroy();
}

// ---------- Clés USB ----------

function showUsb(vol) {
  if (ready()) { send('usb:show', vol); showWindow(); } else { pendingUsb = vol; showWindow(); }
}

function onUsbMounted(vol) {
  if (!settings.load().usbPrompt) return;
  notify(t('usbNotifTitle'), t('usbNotifBody', vol.name));
  if (ready()) send('usb:show', vol);
  else pendingUsb = vol;
}

// ---------- IPC ----------

ipcMain.handle('settings:get', () => publicSettings());
ipcMain.handle('settings:set', async (_e, patch) => {
  const before = { lang: lang(), tray: settings.load().tray, who: settings.load().character };
  settings.saveUser(patch);
  if (lang() !== before.lang || settings.load().character !== before.who) {
    buildMenu();
    trayUi.retitle(trayCtx);
  }
  if (lang() !== before.lang && app.isPackaged && finderAction.isInstalled()) await installFinderAction();
  if (settings.load().tray !== before.tray) syncTray();
  return publicSettings();
});
ipcMain.handle('app:takePending', () => {
  const out = { paths: pendingPaths, usb: pendingUsb };
  pendingPaths = [];
  pendingUsb = null;
  return out;
});
ipcMain.handle('app:working', (_e, on) => trayUi.setWorking(!!on));
ipcMain.handle('app:openSite', () => shell.openExternal(SITE));
// Mises à jour (comme EBSoftFTP) : maj.php donne la dernière version ; le paquet s'ouvre dans le navigateur.
ipcMain.handle('update:check', async () => {
  try {
    return { ok: true, ...(await update.check({ current: APP_VERSION, url: update.endpoint(app.isPackaged) })) };
  } catch (err) {
    return { ok: false, error: err.key ? t(err.key, ...err.args) : friendly(err) };
  }
});
ipcMain.handle('update:open', async (_e, link) => {
  if (!update.allowed(link, update.endpoint(app.isPackaged))) return { ok: false, error: t('updBadUrl') };
  await shell.openExternal(new URL(link).href);
  return { ok: true };
});
ipcMain.handle('path:inspect', (_e, p) => inspect(p));

ipcMain.handle('dialog:source', async () => {
  const r = await dialog.showOpenDialog(win, {
    title: t('pickTitle'),
    message: t('pickMessage'),
    buttonLabel: t('pickButton'),
    defaultPath: app.getPath('desktop'),
    properties: ['openDirectory', 'openFile', 'multiSelections'],
  });
  return r.canceled ? [] : r.filePaths;
});

ipcMain.handle('dialog:dest', async () => {
  await pickDest();
  return publicSettings();
});

ipcMain.handle('engine:scan', async (_e, p, opts) => {
  const info = await inspect(p);
  if (!info.ok) return info;
  if (info.kind === 'file') return { ok: true, summary: fileSummary(info) };
  try {
    const res = info.kind === 'zip'
      ? await zipclean.scanZip(info.path, cleanOpts(opts))
      : await engine.scan(info.path, cleanOpts(opts));
    return { ok: true, summary: engine.summarize(res) };
  } catch (err) {
    return { ok: false, error: friendly(err) };
  }
});

ipcMain.handle('engine:clean', async (_e, p, opts) => {
  if (busy) return { ok: false, error: t('errBusy') };
  const info = await inspect(p);
  if (!info.ok) return info;
  if (info.kind === 'file') return { ok: false, error: t('errFileOnly', info.name) };
  busy = true;
  const progress = (prog) => send('engine:progress', prog);
  try {
    const res = info.kind === 'zip'
      ? await zipclean.cleanZip(info.path, cleanOpts(opts), progress, (f) => shell.trashItem(f))
      : await engine.clean(info.path, cleanOpts(opts), progress);
    const stats = settings.addStats({ crumbs: res.removed, bytes: res.removedSize, cleans: 1, ...crumbCounts(res) });
    notify(t('cleanNotifTitle'), info.name);
    return { ok: true, result: res, stats };
  } catch (err) {
    return { ok: false, error: friendly(err) };
  } finally {
    busy = false;
  }
});

let zipAbort = null; // emballage en cours, annulable

ipcMain.handle('engine:zipCancel', () => {
  if (!zipAbort) return false;
  zipAbort.abort();
  return true;
});

ipcMain.handle('engine:zip', async (_e, p, opts) => {
  if (busy) return { ok: false, error: t('errBusy') };
  const info = await inspect(p);
  if (!info.ok) return info;
  if (info.kind === 'file') return { ok: false, error: t('errFileOnly', info.name) };
  let dest = settings.load().destDir;
  if (!dest || !isDir(dest)) {
    dest = await pickDest();
    if (!dest) return { ok: false, cancelled: true };
  }
  busy = true;
  zipAbort = new AbortController();
  const progress = (prog) => send('engine:progress', prog);
  try {
    const o = { ...cleanOpts(opts), signal: zipAbort.signal };
    const res = info.kind === 'zip'
      ? await zipclean.packZip(info.path, dest, o, progress)
      : await engine.makeZip(info.path, dest, o, progress);
    const stats = settings.addStats({ crumbs: res.junkCount, bytes: res.junkSize, zips: 1, ...crumbCounts(res) });
    const history = settings.addHistory({ path: res.zipPath, name: res.zipFile, size: res.zipSize, date: new Date().toISOString() });
    notify(t('doneNotifTitle'), res.zipFile);
    return { ok: true, result: res, stats, history, settings: publicSettings() };
  } catch (err) {
    if (err && err.code === 'ABORTED') return { ok: false, aborted: true };
    return { ok: false, error: friendly(err) };
  } finally {
    busy = false;
    zipAbort = null;
  }
});

ipcMain.handle('usb:prepare', async (_e, p, choice) => {
  if (busy) return { ok: false, error: t('errBusy') };
  const abs = path.resolve(String(p || ''));
  if (path.dirname(abs) !== '/Volumes' || !usb.isUsbLike(await usb.info(abs))) {
    return { ok: false, error: t('errGone', path.basename(abs)) };
  }
  busy = true;
  const progress = (prog) => send('engine:progress', prog);
  try {
    const res = await engine.clean(abs, cleanOpts(), progress);
    if (choice && choice.blockSpotlight) { try { await usb.blockSpotlight(abs); } catch { /* clé en lecture seule */ } }
    const stats = settings.addStats({ crumbs: res.removed, bytes: res.removedSize, cleans: 1, usb: 1, ...crumbCounts(res) });
    let ejected = false;
    let ejectError = null;
    if (choice && choice.eject) {
      try { ejected = await usb.eject(abs); } catch { ejectError = t('errEject'); }
    }
    return { ok: true, result: res, stats, ejected, ejectError };
  } catch (err) {
    return { ok: false, error: friendly(err) };
  } finally {
    busy = false;
  }
});

const historyEntries = () => settings.load().history.map((h) => ({ ...h, exists: fs.existsSync(h.path) }));
ipcMain.handle('history:get', () => historyEntries());
// Supprimer un paquet récent : le zip part à la Corbeille (s'il est encore là) et la ligne disparaît.
// Seuls les chemins déjà dans l'historique sont acceptés.
ipcMain.handle('history:remove', async (_e, p) => {
  const h = settings.load().history.find((x) => x.path === p);
  if (!h) return { ok: false, history: historyEntries() };
  let trashed = false;
  try {
    if (fs.statSync(h.path).isFile()) {
      await shell.trashItem(h.path);
      trashed = true;
    }
  } catch (err) {
    if (err.code !== 'ENOENT') return { ok: false, error: friendly(err), history: historyEntries() };
  }
  settings.removeHistory(h.path);
  return { ok: true, trashed, history: historyEntries() };
});
ipcMain.handle('achievement:unlock', (_e, id) => settings.unlockAchievement(id));
// Partages et envois par lien : comptés pour les succès « Facteur » et « Tête dans les nuages ».
ipcMain.handle('stats:bump', (_e, key, n) => {
  if (!['shares', 'uploads'].includes(key)) return settings.load().stats;
  return settings.addStats({ [key]: Math.max(0, Math.min(1000, Math.floor(Number(n) || 0))) });
});
ipcMain.handle('game:best', (_e, score) => settings.saveBestGame(score));

ipcMain.handle('shell:reveal', (_e, p) => {
  if (typeof p === 'string' && fs.existsSync(p)) shell.showItemInFolder(p);
});

ipcMain.handle('shell:share', (_e, p) => {
  const list = (Array.isArray(p) ? p : [p]).filter((x) => typeof x === 'string' && fs.existsSync(x)).slice(0, 20);
  if (!list.length || !win) return false;
  new ShareMenu({ filePaths: list }).popup({ window: win });
  return true;
});

ipcMain.handle('finder:status', () => finderStatus());
ipcMain.handle('finder:install', () => installFinderAction());
ipcMain.handle('finder:uninstall', () => uninstallFinderAction());

// ---------- Envoi S3 et liens de partage ----------

function s3Ready() {
  const c = settings.load().s3;
  return !!(c.bucket && c.accessKeyId && c.secretEnc && (c.endpoint || c.region));
}

/** Réglage complet pour le SDK ; rec (un envoi passé) impose son adresse, sa région et son bucket. */
function s3Config(rec) {
  const c = settings.load().s3;
  return {
    endpoint: rec ? rec.endpoint : c.endpoint,
    region: rec ? rec.region : c.region,
    bucket: rec ? rec.bucket : c.bucket,
    prefix: c.prefix,
    accessKeyId: c.accessKeyId,
    secretAccessKey: secret.decrypt(c.secretEnc),
  };
}

/** Adresse acceptée : https://… (ou http:// sur cet ordinateur, pour un MinIO local). '' = AWS. null = refusée. */
function checkEndpoint(raw) {
  const v = String(raw || '').trim().replace(/\/+$/, '');
  if (!v) return '';
  let u;
  try { u = new URL(v.replace(/\{region\}/g, 'region')); } catch { return null; }
  const local = ['localhost', '127.0.0.1', '[::1]'].includes(u.hostname);
  if (u.protocol !== 'https:' && !(u.protocol === 'http:' && local)) return null;
  if (u.username || u.password || u.search || u.hash) return null;
  return v;
}

function friendlyS3(err) {
  const name = (err && (err.name || err.Code)) || '';
  const code = err && err.code;
  const status = err && err.$metadata && err.$metadata.httpStatusCode;
  if (code === 'S3_CONFIG') return t('s3ErrConfig');
  if (code === 'VAULT') return t('s3ErrVault');
  if (code === 'S3_LINK') return t('s3ErrLink', err.message);
  if (name === 'AbortError' || name === 'RequestAbortedError') return t('s3ErrCancelled');
  if (name === 'NoSuchBucket') return t('s3ErrBucket');
  if (name === 'InvalidAccessKeyId') return t('s3ErrKey');
  if (name === 'SignatureDoesNotMatch') return t('s3ErrSecret');
  if (['PermanentRedirect', 'AuthorizationHeaderMalformed', 'IllegalLocationConstraintException'].includes(name) || status === 301) return t('s3ErrRegion');
  if (name === 'AccessDenied' || status === 403) return t('s3ErrDenied');
  const net = ['ENOTFOUND', 'ECONNREFUSED', 'ECONNRESET', 'ETIMEDOUT', 'EAI_AGAIN', 'EHOSTUNREACH', 'TimeoutError', 'NetworkingError'];
  const cause = err && err.cause;
  if (net.includes(name) || net.includes(code) || (cause && net.includes(cause.code))
    || /fetch failed|getaddrinfo|socket hang up|ECONNREFUSED|ENOTFOUND/i.test((err && err.message) || '')) return t('s3ErrNetwork');
  return friendly(err);
}

const publicUpload = (u) => ({
  id: u.id, name: u.name, size: u.size, url: u.url, expires: u.expires, created: u.created, duration: u.duration,
  bucket: u.bucket, deleted: !!u.deleted, deletedAt: u.deletedAt || null, deleteError: u.deleteError || null,
  gaveUp: !u.deleted && (u.tries || 0) >= 6,
});
const listUploads = () => settings.load().uploads.map(publicUpload);

// Suppression à l'échéance : minuterie tant que l'app tourne, sinon au lancement suivant.
let sweepTimer = null;
let sweeping = false;
const MAX_TRIES = 6;

function scheduleSweep() {
  clearTimeout(sweepTimer);
  sweepTimer = null;
  if (!s3Ready()) return;
  const times = settings.load().uploads
    .filter((u) => !u.deleted && (u.tries || 0) < MAX_TRIES)
    .map((u) => Math.max(Date.parse(u.expires) || 0, u.retryAt ? Date.parse(u.retryAt) : 0));
  if (!times.length) return;
  const wait = Math.max(1000, Math.min(...times) - Date.now() + 2000);
  sweepTimer = setTimeout(sweepUploads, Math.min(wait, 2 ** 31 - 1));
}

async function deleteUpload(u) {
  try {
    await s3.remove(s3Config(u), u.bucket, u.key);
    settings.patchUpload(u.id, { deleted: true, deletedAt: new Date().toISOString(), deleteError: null, retryAt: null });
    return null;
  } catch (err) {
    const msg = friendlyS3(err);
    settings.patchUpload(u.id, {
      tries: (u.tries || 0) + 1, deleteError: msg, retryAt: new Date(Date.now() + 3600e3).toISOString(),
    });
    return msg;
  }
}

async function sweepUploads() {
  if (sweeping) return;
  sweeping = true;
  try {
    if (!s3Ready()) return;
    const now = Date.now();
    const due = settings.load().uploads.filter((u) => !u.deleted && (u.tries || 0) < MAX_TRIES
      && Date.parse(u.expires) <= now && (!u.retryAt || Date.parse(u.retryAt) <= now));
    for (const u of due) await deleteUpload(u);
    if (due.length) send('s3:uploadsChanged', listUploads());
  } finally {
    sweeping = false;
    scheduleSweep();
  }
}

let uploadAbort = null;

ipcMain.handle('s3:save', (_e, patch) => {
  const p = patch && typeof patch === 'object' ? patch : {};
  const c = p.s3 && typeof p.s3 === 'object' ? { ...p.s3 } : null;
  if (c && Object.prototype.hasOwnProperty.call(c, 'endpoint')) {
    const ep = checkEndpoint(c.endpoint);
    if (ep === null) return { ok: false, field: 'endpoint', error: t('s3ErrEndpoint') };
    c.endpoint = ep;
  }
  if (c && c.bucket && !/^[A-Za-z0-9][A-Za-z0-9._-]{1,62}$/.test(String(c.bucket).trim())) {
    return { ok: false, field: 'bucket', error: t('s3ErrBucketName') };
  }
  const sh = p.share && typeof p.share === 'object' ? p.share : null;
  if (sh && sh.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(sh.email).trim())) {
    return { ok: false, field: 'email', error: t('s3ErrEmail') };
  }
  try {
    settings.saveS3({ s3: c, share: sh, linkDuration: p.linkDuration }, secret.encrypt);
  } catch (err) {
    return { ok: false, error: friendlyS3(err) };
  }
  sweepUploads();
  return { ok: true, settings: publicSettings() };
});

ipcMain.handle('s3:test', async () => {
  if (!s3Ready()) return { ok: false, error: t('s3ErrConfig') };
  try {
    await s3.testConnection(s3Config(), (url) => fetch(url, { signal: AbortSignal.timeout(20000) }));
    return { ok: true };
  } catch (err) {
    return { ok: false, error: friendlyS3(err) };
  }
});

ipcMain.handle('s3:upload', async (_e, paths, options) => {
  if (busy) return { ok: false, error: t('errBusy') };
  if (!s3Ready()) return { ok: false, code: 'S3_CONFIG', error: t('s3ErrConfig') };
  const list = (Array.isArray(paths) ? paths : [paths]).filter((x) => typeof x === 'string' && x).slice(0, 20);
  const files = [];
  for (const raw of list) {
    const p = path.resolve(raw);
    let st;
    try { st = await fs.promises.stat(p); } catch { return { ok: false, error: t('errGone', path.basename(p)) }; }
    if (st.isDirectory()) return { ok: false, error: t('s3ErrFolder', path.basename(p)) };
    if (!st.isFile()) return { ok: false, error: t('errNotDir', path.basename(p)) };
    files.push({ path: p, size: st.size });
  }
  if (!files.length) return { ok: false, error: t('errEmpty') };
  const asked = options && options.expiresIn;
  const expiresIn = s3.DURATIONS.includes(asked) ? asked : settings.load().linkDuration;

  busy = true;
  uploadAbort = new AbortController();
  const { signal } = uploadAbort;
  const total = files.reduce((a, f) => a + f.size, 0);
  const cfg = s3Config();
  const done = [];
  const errors = [];
  let before = 0;
  try {
    for (let i = 0; i < files.length && !signal.aborted; i++) {
      const f = files[i];
      const name = path.basename(f.path);
      const progress = (pr) => send('s3:progress', { index: i, count: files.length, name, loaded: before + pr.loaded, total });
      try {
        const r = await s3.upload(cfg, f.path, { expiresIn, signal, onProgress: progress });
        done.push({
          id: crypto.randomUUID(), ...r, endpoint: cfg.endpoint, region: cfg.region, created: new Date().toISOString(),
          duration: expiresIn, deleted: false,
        });
      } catch (err) {
        if (!signal.aborted) errors.push(`${name} : ${friendlyS3(err)}`);
      }
      before += f.size;
    }
    if (done.length) {
      settings.addUploads(done);
      scheduleSweep();
      notify(t('s3NotifTitle'), done.length > 1 ? `${done.length} × ☁` : done[0].name);
    }
    const cancelled = signal.aborted;
    if (!done.length) return { ok: false, cancelled, error: cancelled ? t('s3ErrCancelled') : errors[0] };
    return { ok: true, uploads: done.map(publicUpload), errors, cancelled };
  } finally {
    busy = false;
    uploadAbort = null;
  }
});

ipcMain.handle('s3:cancel', () => { if (uploadAbort) uploadAbort.abort(); });
ipcMain.handle('s3:uploads', () => listUploads());
ipcMain.handle('s3:delete', async (_e, id) => {
  const u = settings.load().uploads.find((x) => x.id === id);
  if (!u) return { ok: false, uploads: listUploads() };
  if (!u.deleted) {
    if (!s3Ready()) return { ok: false, error: t('s3ErrConfig'), uploads: listUploads() };
    const error = await deleteUpload({ ...u, tries: 0 });
    scheduleSweep();
    if (error) return { ok: false, error, uploads: listUploads() };
  }
  return { ok: true, uploads: listUploads() };
});

ipcMain.handle('s3:forget', (_e, id) => {
  settings.forgetUpload(id);
  return listUploads();
});

// Partage du lien : presse-papiers, e-mail prérempli (Mail) ou menu Partager de macOS.
const cleanText = (v, max) => (typeof v === 'string' ? v.slice(0, max) : '');

ipcMain.handle('share:copy', (_e, text) => {
  const v = cleanText(text, 20000);
  if (!v) return false;
  clipboard.writeText(v);
  return true;
});
ipcMain.handle('share:mail', async (_e, m) => {
  const subject = cleanText(m && m.subject, 300);
  const body = cleanText(m && m.body, 15000).replace(/\r?\n/g, '\r\n');
  try {
    await shell.openExternal(`mailto:?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`);
    return true;
  } catch {
    return false;
  }
});
ipcMain.handle('share:text', (_e, text) => {
  const v = cleanText(text, 15000);
  if (!v || !win) return false;
  new ShareMenu({ texts: [v] }).popup({ window: win });
  return true;
});

// ---------- Menu ----------

function buildMenu() {
  const finder = finderStatus();
  const template = [
    {
      label: 'EBSoft Packer',
      submenu: [
        { role: 'about', label: t('about') },
        { label: t('checkUpdates'), click: () => { showWindow(); send('menu:update'); } },
        { type: 'separator' },
        { label: t('settings'), accelerator: 'CmdOrCtrl+,', click: () => { showWindow(); send('menu:settings'); } },
        { type: 'separator' },
        { role: 'hide', label: t('hide') },
        { role: 'hideOthers', label: t('hideOthers') },
        { role: 'unhide', label: t('unhide') },
        { type: 'separator' },
        { label: t('quit'), accelerator: 'CmdOrCtrl+Q', click: () => { quitting = true; app.quit(); } },
      ],
    },
    {
      label: t('file'),
      submenu: [
        { label: t('open'), accelerator: 'CmdOrCtrl+O', click: () => { showWindow(); send('menu:open'); } },
        {
          label: t('dest'),
          accelerator: 'CmdOrCtrl+Shift+D',
          click: async () => { if (await pickDest()) send('settings:changed', publicSettings()); },
        },
        { type: 'separator' },
        finder.installed
          ? { label: t('finderRemove'), click: async () => send('finder:changed', await uninstallFinderAction()) }
          : { label: t('finderAdd'), enabled: finder.available, click: async () => send('finder:changed', await installFinderAction()) },
        { type: 'separator' },
        { role: 'close', label: t('close') },
      ],
    },
    {
      label: t('edit'),
      submenu: [
        { role: 'undo', label: t('undo') },
        { role: 'redo', label: t('redo') },
        { type: 'separator' },
        { role: 'cut', label: t('cut') },
        { role: 'copy', label: t('copy') },
        { role: 'paste', label: t('paste') },
        { role: 'selectAll', label: t('selectAll') },
      ],
    },
    {
      label: t('monster'),
      submenu: [
        { label: t('background'), accelerator: 'CmdOrCtrl+B', click: () => send('menu:background') },
        { label: t('statsMenu'), accelerator: 'CmdOrCtrl+I', click: () => { showWindow(); send('menu:stats'); } },
        { label: t('historyMenu'), accelerator: 'CmdOrCtrl+Y', click: () => { showWindow(); send('menu:history'); } },
      ],
    },
    {
      label: t('window'),
      role: 'windowMenu',
      submenu: [
        { role: 'minimize', label: t('minimize') },
        { role: 'zoom', label: t('zoom') },
      ],
    },
    {
      label: t('help'),
      role: 'help',
      submenu: [
        { label: t('helpItem'), accelerator: 'CmdOrCtrl+?', click: () => { showWindow(); send('menu:help'); } },
        { label: t('website'), click: () => shell.openExternal(SITE) },
      ],
    },
  ];
  Menu.setApplicationMenu(Menu.buildFromTemplate(template));
  app.setAboutPanelOptions({
    applicationName: 'EBSoft Packer',
    applicationVersion: app.getVersion(),
    copyright: t('aboutCopyright'),
    website: SITE,
  });
}

// ---------- Cycle de vie ----------

app.on('open-file', (event, p) => {
  event.preventDefault();
  openPaths([p]);
});

app.whenReady().then(() => {
  buildMenu();
  createWindow();
  syncTray();
  usb.watch(onUsbMounted);
  sweepUploads(); // liens arrivés à échéance pendant que l'app était fermée
  app.on('activate', () => { if (!win) createWindow(); });
});

app.on('before-quit', () => { quitting = true; });

// Avec l'icône de la barre des menus, fermer la fenêtre ne quitte pas l'app
// (elle reste prête pour les clés USB et les dépôts sur l'icône).
app.on('window-all-closed', () => {
  if (quitting || !settings.load().tray) app.quit();
});
