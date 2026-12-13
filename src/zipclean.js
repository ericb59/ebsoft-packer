'use strict';
/**
 * Nettoyage d'un zip existant, sans l'extraire sur le disque :
 * on relit chaque entrée et on la réécrit dans un nouveau zip, sans les miettes.
 * Au passage, les noms à accents des zips faits par le Finder (UTF-8 non signalé,
 * forme décomposée) sont réparés pour Windows.
 */
const fs = require('fs');
const fsp = fs.promises;
const path = require('path');
const yauzl = require('yauzl');
const { ZipArchive } = require('archiver'); // archiver 8 : module ESM, chargé via require(esm)
const { classify, winSafeName, dedupe, uniquePath, summarize, abortError } = require('./engine');

const CP437_HIGH =
  'ÇüéâäàåçêëèïîìÄÅÉæÆôöòûùÿÖÜ¢£¥₧ƒáíóúñÑªº¿⌐¬½¼¡«»░▒▓│┤╡╢╖╕╣║╗╝╜╛┐' +
  '└┴┬├─┼╞╟╚╔╩╦╠═╬╧╨╤╥╙╘╒╓╫╪┘┌█▄▌▐▀αßΓπΣσµτΦΘΩδ∞φε∩≡±≥≤⌠⌡÷≈°∙·√ⁿ²■ ';

function decodeCp437(buf) {
  let s = '';
  for (const b of buf) s += b < 0x80 ? String.fromCharCode(b) : CP437_HIGH[b - 0x80];
  return s;
}

/** Décode le nom d'une entrée. `repaired` = Windows l'aurait mal affiché. */
function decodeName(entry) {
  const raw = entry.fileName;
  const ascii = raw.every((b) => b < 0x80);
  if (entry.generalPurposeBitFlag & 0x800) {
    const name = raw.toString('utf8');
    return { name, repaired: name !== name.normalize('NFC') };
  }
  if (ascii) return { name: raw.toString('latin1'), repaired: false };
  const unicodePath = (entry.extraFields || []).find((f) => f.id === 0x7075);
  if (unicodePath && unicodePath.data.length > 5 && unicodePath.data[0] === 1) {
    return { name: unicodePath.data.slice(5).toString('utf8'), repaired: true };
  }
  const utf8 = raw.toString('utf8');
  if (!utf8.includes('�') && Buffer.from(utf8, 'utf8').equals(raw)) {
    return { name: utf8, repaired: true }; // typique des zips du Finder
  }
  return { name: decodeCp437(raw), repaired: false };
}

function splitPath(name) {
  return name.replace(/\\/g, '/').split('/').filter((s) => s && s !== '.' && s !== '..');
}

function openZip(file) {
  return new Promise((resolve, reject) => {
    yauzl.open(file, { lazyEntries: true, decodeStrings: false, autoClose: false }, (err, zip) => {
      if (err) {
        const e = new Error('Ce zip est abîmé ou illisible.');
        e.code = 'ZIP_INVALID';
        e.cause = err;
        reject(e);
      } else resolve(zip);
    });
  });
}

/** Parcourt les entrées une par une ; `fn` peut renvoyer une promesse. */
function forEachEntry(zip, fn) {
  return new Promise((resolve, reject) => {
    zip.on('entry', (entry) => {
      Promise.resolve()
        .then(() => fn(entry))
        .then(() => zip.readEntry(), reject);
    });
    zip.on('end', resolve);
    zip.on('error', reject);
    zip.readEntry();
  });
}

async function scanZip(file, options = {}) {
  const opts = { hiddenAll: false, winSafe: true, winJunk: false, ...options };
  file = path.resolve(file);
  const base = path.basename(file).replace(/\.zip$/i, '');
  const zipRoot = opts.winSafe ? winSafeName(base) : base.normalize('NFC');
  const res = {
    kind: 'zip', root: file, name: path.basename(file), zipRoot,
    junk: [], plan: [],
    junkSize: 0, keptSize: 0, keptFiles: 0, keptDirs: 0,
    renamed: 0, longPaths: 0, symlinks: 0, repaired: 0, errors: [],
  };
  const junkByPrefix = new Map();
  const mapped = new Map(); // chemin d'origine → chemin dans le nouveau zip
  const usedByDir = new Map();

  const mapPath = (segs) => {
    let parent = '';
    for (let i = 0; i < segs.length; i++) {
      const key = segs.slice(0, i + 1).join('/');
      let next = mapped.get(key);
      if (next === undefined) {
        const natural = segs[i].normalize('NFC');
        const safe = opts.winSafe ? winSafeName(segs[i]) : natural;
        if (!usedByDir.has(parent)) usedByDir.set(parent, new Set());
        const unique = dedupe(safe, usedByDir.get(parent));
        if (unique !== natural) res.renamed++;
        next = parent ? `${parent}/${unique}` : unique;
        mapped.set(key, next);
      }
      parent = next;
    }
    return parent;
  };

  const zip = await openZip(file);
  try {
    await forEachEntry(zip, (entry) => {
      if (entry.generalPurposeBitFlag & 0x1) {
        const e = new Error('Ce zip est protégé par un mot de passe : impossible de le croquer.');
        e.code = 'ZIP_ENCRYPTED';
        throw e;
      }
      const { name, repaired } = decodeName(entry);
      const isDir = /[/\\]$/.test(name);
      const segs = splitPath(name);
      if (!segs.length) { res.plan.push(null); return; }

      for (let i = 0; i < segs.length; i++) {
        const segIsDir = i < segs.length - 1 || isDir;
        const junk = classify(segs[i], segIsDir, opts);
        if (junk) {
          const key = segs.slice(0, i + 1).join('/');
          let item = junkByPrefix.get(key);
          if (!item) {
            item = { rel: key, name: segs[i], isDir: segIsDir, size: 0, count: 0, ...junk };
            junkByPrefix.set(key, item);
            res.junk.push(item);
          }
          item.count++;
          item.size += entry.uncompressedSize;
          res.junkSize += entry.uncompressedSize;
          res.plan.push(null);
          return;
        }
      }

      const mode = (entry.externalFileAttributes >>> 16) & 0o170000;
      if (entry.versionMadeBy >> 8 === 3 && mode === 0o120000) {
        res.symlinks++;
        res.plan.push(null);
        return;
      }

      if (repaired) res.repaired++;
      const target = mapPath(segs);
      if (zipRoot.length + 1 + target.length > 220) res.longPaths++;
      const date = entry.getLastModDate();
      if (isDir) {
        res.keptDirs++;
        res.plan.push({ name: target + '/', isDir: true, size: 0, date });
      } else {
        res.keptFiles++;
        res.keptSize += entry.uncompressedSize;
        res.plan.push({ name: target, isDir: false, size: entry.uncompressedSize, date });
      }
    });
  } finally {
    zip.close();
  }
  return res;
}

/** Écrit `outPath` : le zip d'origine sans ses miettes. */
async function rewriteZip(file, outPath, options = {}, onProgress = () => {}) {
  const { signal } = options;
  if (signal && signal.aborted) throw abortError();
  const res = await scanZip(file, options);
  if (signal && signal.aborted) throw abortError();
  const part = outPath + '.part';
  const zip = await openZip(file);
  const output = fs.createWriteStream(part);
  const archive = new ZipArchive({ zlib: { level: 6 } });
  const total = Math.max(res.keptSize, 1);
  const entriesTotal = res.keptFiles + res.keptDirs;
  let processedBytes = 0;
  let processedEntries = 0;

  let failure;
  const failed = new Promise((_, reject) => { failure = reject; });
  failed.catch(() => {});
  output.on('error', failure);
  archive.on('error', failure);
  archive.on('warning', failure);
  if (signal) signal.addEventListener('abort', () => failure(abortError()), { once: true });
  const closed = new Promise((resolve) => output.on('close', resolve));
  archive.pipe(output);

  const appendAndWait = (source, data) => Promise.race([
    new Promise((resolve) => {
      archive.once('entry', resolve);
      archive.append(source, data);
    }),
    failed,
  ]);

  try {
    let index = -1;
    await Promise.race([forEachEntry(zip, async (entry) => {
      index++;
      const step = res.plan[index];
      if (!step) return;
      if (step.isDir) {
        await appendAndWait(null, { name: step.name, type: 'directory', date: step.date });
      } else {
        const stream = await new Promise((resolve, reject) => {
          zip.openReadStream(entry, (err, s) => (err ? reject(err) : resolve(s)));
        });
        stream.on('error', failure);
        await appendAndWait(stream, { name: step.name, date: step.date });
        processedBytes += step.size;
      }
      processedEntries++;
      onProgress({ phase: 'zip', done: processedBytes, total, entries: processedEntries, entriesTotal });
    }), failed]);
    archive.finalize();
    await Promise.race([closed, failed]);
  } catch (err) {
    archive.abort();
    output.destroy();
    await fsp.rm(part, { force: true });
    throw err;
  } finally {
    zip.close();
  }

  await fsp.rename(part, outPath);
  const st = await fsp.stat(outPath);
  return { ...summarize(res), zipPath: outPath, zipFile: path.basename(outPath), zipSize: st.size };
}

/** « Emballer » : copie propre du zip dans le dossier de destination. */
async function packZip(file, destDir, options = {}, onProgress = () => {}) {
  const base = path.basename(file).replace(/\.zip$/i, '');
  const name = (options.winSafe === false ? base.normalize('NFC') : winSafeName(base)) + '.zip';
  const outPath = await uniquePath(destDir, name);
  return rewriteZip(file, outPath, options, onProgress);
}

/**
 * « Croquer » : remplace le zip par sa version propre.
 * `trash(file)` met l'original à la Corbeille (fourni par Electron).
 */
async function cleanZip(file, options = {}, onProgress = () => {}, trash = null) {
  file = path.resolve(file);
  const tmp = path.join(path.dirname(file), `.grignotin-${process.pid}-${Date.now()}.zip`);
  const res = await rewriteZip(file, tmp, options, onProgress);
  try {
    if (trash) await trash(file);
  } catch {
    /* pas de Corbeille sur ce volume : l'original sera simplement remplacé */
  }
  await fsp.rename(tmp, file);
  const st = await fsp.stat(file);
  return {
    ...res,
    zipPath: file,
    zipFile: path.basename(file),
    zipSize: st.size,
    removed: res.junkCount,
    removedSize: res.junkSize,
    failed: [],
  };
}

module.exports = { scanZip, rewriteZip, packZip, cleanZip, decodeName };
