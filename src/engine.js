'use strict';
/**
 * Moteur d'EBSoft Packer : repère les « miettes » macOS (fichiers que Windows
 * ne sait pas quoi faire), les supprime, ou fabrique un zip propre sans elles.
 * Aucune dépendance à Electron : testable avec Node seul.
 */
const fs = require('fs');
const fsp = fs.promises;
const os = require('os');
const path = require('path');
const { ZipArchive } = require('archiver'); // archiver 8 : module ESM, chargé via require(esm)

// Chaque miette porte une clé de description, traduite par l'interface (FR/EN).

// Fichiers que macOS sème partout.
const JUNK_FILES = {
  '.DS_Store': 'dsstore',
  '.localized': 'localized',
  '.apdisk': 'apdisk',
  '.VolumeIcon.icns': 'volicon',
  '.LSOverride': 'lsoverride',
  '.com.apple.timemachine.donotpresent': 'timemachine',
  '.com.apple.timemachine.supported': 'timemachine',
  'Icon\r': 'icon',
};

// Dossiers entiers à jeter.
const JUNK_DIRS = {
  '__MACOSX': 'macosx',
  '.Spotlight-V100': 'spotlight',
  '.Trashes': 'trashes',
  '.fseventsd': 'fseventsd',
  '.TemporaryItems': 'tempitems',
  '.DocumentRevisions-V100': 'revisions',
  '.AppleDouble': 'afp',
  '.AppleDB': 'afp',
  '.AppleDesktop': 'afp',
  '.PKInstallSandboxManager': 'install',
  '.PKInstallSandboxManager-SystemSoftware': 'install',
  'Network Trash Folder': 'nettrash',
  'Temporary Items': 'tempitems',
};

// Miettes Windows (option « Miettes Windows aussi ») : la casse ne compte pas.
const WIN_JUNK_FILES = {
  'thumbs.db': ['Thumbs.db', 'winthumbs'],
  'ehthumbs.db': ['ehthumbs.db', 'winthumbs'],
  'ehthumbs_vista.db': ['ehthumbs_vista.db', 'winthumbs'],
  'desktop.ini': ['desktop.ini', 'desktopini'],
};
const WIN_JUNK_DIRS = {
  '$recycle.bin': ['$RECYCLE.BIN', 'recyclebin'],
};

const has = (o, k) => Object.prototype.hasOwnProperty.call(o, k);

/** Renvoie { group, key, os } si l'élément est une miette, sinon null. */
function classify(name, isDir, opts) {
  if (isDir) {
    if (has(JUNK_DIRS, name)) return { group: name + '/', key: JUNK_DIRS[name], os: 'mac' };
  } else {
    if (has(JUNK_FILES, name)) return { group: name === 'Icon\r' ? 'Icon⏎' : name, key: JUNK_FILES[name], os: 'mac' };
    if (name.startsWith('._')) return { group: '._*', key: 'appledouble', os: 'mac' };
  }
  if (opts.winJunk) {
    const low = name.toLowerCase();
    const table = isDir ? WIN_JUNK_DIRS : WIN_JUNK_FILES;
    if (has(table, low)) {
      const [label, key] = table[low];
      return { group: isDir ? label + '/' : label, key, os: 'win' };
    }
  }
  if (opts.hiddenAll && name.startsWith('.')) {
    return { group: isDir ? name + '/' : name, key: 'hidden', os: 'other' };
  }
  return null;
}

// ---------- Noms compatibles Windows ----------

const WIN_RESERVED = /^(con|prn|aux|nul|com[0-9]|lpt[0-9])(\..*)?$/i;

function winSafeName(name) {
  let s = name.normalize('NFC').replace(/[<>:"\\|?*\x00-\x1F]/g, '_');
  s = s.replace(/[. ]+$/, '');
  if (!s) s = '_';
  if (WIN_RESERVED.test(s)) s = '_' + s;
  return s;
}

/** Évite deux noms identiques (Windows ignore la casse). */
function dedupe(name, used) {
  let candidate = name;
  let n = 2;
  const dot = name.lastIndexOf('.');
  const base = dot > 0 ? name.slice(0, dot) : name;
  const ext = dot > 0 ? name.slice(dot) : '';
  while (used.has(candidate.toLowerCase())) {
    candidate = `${base} (${n++})${ext}`;
  }
  used.add(candidate.toLowerCase());
  return candidate;
}

// ---------- Garde-fous ----------

function isForbiddenRoot(abs) {
  const p = path.resolve(abs);
  const home = os.homedir();
  const forbidden = [
    '/', '/System', '/Library', '/Applications', '/Users', '/Volumes', '/usr', '/bin',
    '/sbin', '/private', '/etc', '/var', '/opt', '/cores', home,
    path.join(home, 'Library'),
  ];
  return forbidden.includes(p) || p.startsWith('/System/') || p.startsWith('/usr/') ||
    p.startsWith(path.join(home, 'Library') + path.sep);
}

// ---------- Parcours ----------

async function diskUsage(dir) {
  let size = 0;
  let count = 0;
  const stack = [dir];
  while (stack.length) {
    const d = stack.pop();
    let entries;
    try { entries = await fsp.readdir(d, { withFileTypes: true }); } catch { continue; }
    for (const ent of entries) {
      const abs = path.join(d, ent.name);
      if (ent.isDirectory() && !ent.isSymbolicLink()) { stack.push(abs); continue; }
      count++;
      try { size += (await fsp.lstat(abs)).size; } catch { /* ignoré */ }
    }
  }
  return { size, count };
}

/**
 * Parcourt `root` récursivement (sans suivre les liens symboliques).
 * Renvoie la liste des miettes et la liste des éléments gardés avec leur nom
 * dans le futur zip.
 */
async function scan(root, options = {}) {
  const opts = { hiddenAll: false, winSafe: true, winJunk: false, ...options };
  root = path.resolve(root);
  const rootName = path.basename(root);
  const zipRoot = opts.winSafe ? winSafeName(rootName) : rootName.normalize('NFC');

  const res = {
    root, name: rootName, zipRoot,
    junk: [], kept: [],
    junkSize: 0, keptSize: 0, keptFiles: 0, keptDirs: 0,
    renamed: 0, longPaths: 0, symlinks: 0, errors: [],
  };

  const stack = [{ abs: root, rel: '', zip: zipRoot }];
  while (stack.length) {
    const dir = stack.pop();
    let entries;
    try {
      entries = await fsp.readdir(dir.abs, { withFileTypes: true });
    } catch (e) {
      res.errors.push({ path: dir.abs, code: e.code || e.message });
      continue;
    }
    entries.sort((a, b) => a.name.localeCompare(b.name));
    const used = new Set();
    const subdirs = [];

    for (const ent of entries) {
      const abs = path.join(dir.abs, ent.name);
      const rel = dir.rel ? `${dir.rel}/${ent.name}` : ent.name;
      const isLink = ent.isSymbolicLink();
      const isDir = !isLink && ent.isDirectory();
      if (!isLink && !isDir && !ent.isFile()) continue; // sockets, fifos…

      const junk = classify(ent.name, isDir, opts);
      if (junk) {
        let size = 0;
        let count = 1;
        if (isDir) ({ size, count } = await diskUsage(abs));
        else { try { size = (await fsp.lstat(abs)).size; } catch { /* ignoré */ } }
        res.junk.push({ abs, rel, name: ent.name, isDir, size, count, ...junk });
        res.junkSize += size;
        continue;
      }

      if (isLink) { res.symlinks++; continue; } // Windows ne sait pas les gérer dans un zip

      const natural = ent.name.normalize('NFC');
      let seg = opts.winSafe ? winSafeName(ent.name) : natural;
      if (seg !== natural) res.renamed++;
      const unique = dedupe(seg, used);
      if (unique !== seg) res.renamed++;
      const zip = `${dir.zip}/${unique}`;
      if (zip.length > 220) res.longPaths++;

      if (isDir) {
        let mtime = new Date();
        try { mtime = (await fsp.stat(abs)).mtime; } catch { /* ignoré */ }
        res.kept.push({ abs, zip, isDir: true, size: 0, mtime });
        res.keptDirs++;
        subdirs.push({ abs, rel, zip });
      } else {
        try {
          const st = await fsp.stat(abs);
          res.kept.push({ abs, zip, isDir: false, size: st.size, mtime: st.mtime });
          res.keptFiles++;
          res.keptSize += st.size;
        } catch (e) {
          res.errors.push({ path: abs, code: e.code || e.message });
        }
      }
    }
    for (let i = subdirs.length - 1; i >= 0; i--) stack.push(subdirs[i]);
  }
  return res;
}

function keptSample(res) {
  const out = [];
  const list = res.kept || res.plan || [];
  for (const k of list) {
    if (!k || k.isDir) continue;
    const name = (k.zip || k.name || '').split('/').pop();
    if (name) out.push(name);
    if (out.length >= 30) break;
  }
  return out;
}

/** Version légère d'un scan, à envoyer à l'interface. */
function summarize(res) {
  const groups = new Map();
  for (const j of res.junk) {
    const g = groups.get(j.group) || { label: j.group, key: j.key, os: j.os, count: 0, size: 0 };
    g.count++;
    g.size += j.size;
    groups.set(j.group, g);
  }
  const sample = [];
  for (const j of res.junk) {
    if (sample.length >= 40) break;
    sample.push(j.isDir ? j.name + '/' : (j.name === 'Icon\r' ? 'Icon⏎' : j.name));
  }
  return {
    kind: res.kind || 'dir',
    root: res.root,
    name: res.name,
    zipName: res.zipRoot + '.zip',
    junkCount: res.junk.length,
    junkSize: res.junkSize,
    groups: [...groups.values()].sort((a, b) => b.count - a.count),
    sample,
    keptSample: keptSample(res),
    keptFiles: res.keptFiles,
    keptDirs: res.keptDirs,
    keptSize: res.keptSize,
    renamed: res.renamed,
    longPaths: res.longPaths,
    symlinks: res.symlinks,
    errors: res.errors.length,
    repaired: res.repaired || 0,
  };
}

// ---------- Action 1 : nettoyer le dossier ----------

async function clean(root, options = {}, onProgress = () => {}) {
  const res = await scan(root, options);
  const total = res.junk.length;
  let done = 0;
  let removedSize = 0;
  const failed = [];
  for (const j of res.junk) {
    try {
      await fsp.rm(j.abs, { recursive: true, force: true });
      removedSize += j.size;
    } catch (e) {
      failed.push({ path: j.rel, code: e.code || e.message });
    }
    done++;
    onProgress({ phase: 'clean', done, total, current: j.rel });
  }
  return {
    ...summarize(res),
    removed: total - failed.length,
    removedSize,
    failed,
  };
}

// ---------- Action 2 : zip propre ----------

async function uniquePath(dir, fileName) {
  const ext = path.extname(fileName);
  const base = fileName.slice(0, fileName.length - ext.length);
  let candidate = path.join(dir, fileName);
  let n = 2;
  for (;;) {
    try {
      await fsp.access(candidate);
      candidate = path.join(dir, `${base} (${n++})${ext}`);
    } catch {
      return candidate;
    }
  }
}

/** Erreur levée quand l'utilisateur annule un emballage (options.signal). */
function abortError() {
  return Object.assign(new Error('Emballage annulé'), { name: 'AbortError', code: 'ABORTED' });
}

async function makeZip(root, destDir, options = {}, onProgress = () => {}) {
  const { signal } = options;
  if (signal && signal.aborted) throw abortError();
  const res = await scan(root, options);
  if (signal && signal.aborted) throw abortError();
  const outPath = await uniquePath(destDir, res.zipRoot + '.zip');
  const partPath = outPath + '.part';
  const totalBytes = Math.max(res.keptSize, 1);

  await new Promise((resolve, reject) => {
    const output = fs.createWriteStream(partPath);
    const archive = new ZipArchive({ zlib: { level: 6 } });
    let failed = false;
    const fail = (err) => {
      if (failed) return;
      failed = true;
      archive.abort();
      output.destroy();
      reject(err);
    };
    output.on('close', () => { if (!failed) resolve(); });
    output.on('error', fail);
    archive.on('error', fail);
    // Annulation : on arrête l'archive ; le .part est effacé plus bas, les originaux ne bougent pas.
    if (signal) signal.addEventListener('abort', () => fail(abortError()), { once: true });
    archive.on('warning', (err) => { if (err.code !== 'ENOENT') fail(err); });
    archive.on('progress', (p) => {
      onProgress({
        phase: 'zip',
        done: p.fs.processedBytes,
        total: totalBytes,
        entries: p.entries.processed,
        entriesTotal: res.kept.length + 1,
      });
    });
    archive.pipe(output);
    archive.append(null, { name: res.zipRoot + '/', type: 'directory', date: new Date() });
    for (const k of res.kept) {
      if (k.isDir) archive.append(null, { name: k.zip + '/', type: 'directory', date: k.mtime });
      else archive.file(k.abs, { name: k.zip, date: k.mtime });
    }
    archive.finalize().catch(fail);
  }).catch(async (err) => {
    await fsp.rm(partPath, { force: true });
    throw err;
  });

  await fsp.rename(partPath, outPath);
  const st = await fsp.stat(outPath);
  return {
    ...summarize(res),
    zipPath: outPath,
    zipFile: path.basename(outPath),
    zipSize: st.size,
  };
}

module.exports = {
  scan, summarize, clean, makeZip, abortError,
  classify, winSafeName, dedupe, uniquePath, isForbiddenRoot,
  JUNK_FILES, JUNK_DIRS,
};
