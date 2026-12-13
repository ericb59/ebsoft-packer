'use strict';
/**
 * Clés USB : repère les volumes externes branchés, les prépare pour Windows
 * (miettes croquées, Spotlight tenu à l'écart) et les éjecte.
 */
const fs = require('fs');
const path = require('path');
const { execFile, spawn } = require('child_process');

const VOLUMES = '/Volumes';

function run(cmd, args, input) {
  return new Promise((resolve, reject) => {
    const p = spawn(cmd, args);
    let out = '';
    let err = '';
    p.stdout.on('data', (d) => { out += d; });
    p.stderr.on('data', (d) => { err += d; });
    p.on('error', reject);
    p.on('close', (code) => (code === 0 ? resolve(out) : reject(new Error(err.trim() || `${cmd} ${code}`))));
    if (input !== undefined) p.stdin.end(input);
  });
}

/** Informations disque d'un volume monté, ou null. */
async function info(volPath) {
  try {
    const plist = await run('diskutil', ['info', '-plist', volPath]);
    const json = JSON.parse(await run('plutil', ['-convert', 'json', '-o', '-', '-'], plist));
    return json;
  } catch {
    return null;
  }
}

/** Vrai si c'est une clé / un disque externe éjectable (pas une image disque, pas le disque interne). */
function isUsbLike(i) {
  if (!i || !i.MountPoint || i.MountPoint === '/') return false;
  if (i.Internal) return false;
  if (i.VirtualOrPhysical === 'Virtual' || i.BusProtocol === 'Disk Image') return false;
  if (i.WritableVolume === false) return false;
  return !!(i.Ejectable || i.Removable || i.RemovableMedia || i.RemovableMediaOrExternalDevice);
}

function describe(i) {
  return {
    path: i.MountPoint,
    name: i.VolumeName || path.basename(i.MountPoint),
    fs: i.FilesystemUserVisibleName || i.FilesystemName || i.FilesystemType || '',
    size: i.TotalSize || i.Size || 0,
  };
}

async function listExternal() {
  let names = [];
  try { names = await fs.promises.readdir(VOLUMES); } catch { return []; }
  const out = [];
  for (const n of names) {
    const i = await info(path.join(VOLUMES, n));
    if (isUsbLike(i)) out.push(describe(i));
  }
  return out;
}

/**
 * Surveille /Volumes et appelle onMount(volume) pour chaque nouvelle clé.
 * Les volumes déjà présents au démarrage ne déclenchent rien.
 */
function watch(onMount) {
  let known = new Set();
  try { known = new Set(fs.readdirSync(VOLUMES)); } catch { /* ignoré */ }
  let timer = null;
  const check = async () => {
    let now = [];
    try { now = fs.readdirSync(VOLUMES); } catch { return; }
    const added = now.filter((n) => !known.has(n));
    known = new Set(now);
    for (const n of added) {
      const i = await info(path.join(VOLUMES, n));
      if (isUsbLike(i)) onMount(describe(i));
    }
  };
  let watcher = null;
  try {
    watcher = fs.watch(VOLUMES, () => {
      clearTimeout(timer);
      timer = setTimeout(check, 1500); // laisser macOS finir de monter le volume
    });
  } catch { /* pas de surveillance possible */ }
  const poll = setInterval(check, 10000); // filet de sécurité
  return () => { if (watcher) watcher.close(); clearInterval(poll); clearTimeout(timer); };
}

/**
 * Empêche Spotlight de réindexer la clé : fichier vide .metadata_never_index,
 * marqué « caché » (sur une clé FAT/exFAT, Windows ne l'affiche donc pas).
 */
async function blockSpotlight(volPath) {
  const f = path.join(volPath, '.metadata_never_index');
  await fs.promises.writeFile(f, '');
  await new Promise((resolve) => execFile('chflags', ['hidden', f], () => resolve()));
  // Sur FAT/exFAT, macOS range ce drapeau dans une miette « ._ » : on la croque aussitôt.
  await fs.promises.rm(path.join(volPath, '._.metadata_never_index'), { force: true });
}

function eject(volPath) {
  return run('diskutil', ['eject', volPath]).then(() => true);
}

module.exports = { listExternal, watch, info, isUsbLike, blockSpotlight, eject };
