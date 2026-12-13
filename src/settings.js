'use strict';
/** Réglages persistants, stockés dans ~/Library/Application Support/EBSoft Packer/settings.json */
const fs = require('fs');
const path = require('path');
const { app } = require('electron');

const progress = require('./progress');
// Compteurs du personnage. macosx, zipFix, winCrumbs, shares, uploads et nights servent aux succès (1.3.0).
const EMPTY_STATS = {
  crumbs: 0, bytes: 0, zips: 0, cleans: 0, dsStore: 0, usb: 0,
  macosx: 0, zipFix: 0, winCrumbs: 0, shares: 0, uploads: 0, nights: 0, lastNight: null, since: null,
};
// Stockage S3 : la clé secrète n'est jamais écrite en clair (chiffrée via le trousseau macOS).
const S3_EMPTY = { provider: 'aws', endpoint: '', region: '', bucket: '', prefix: 'ebsoft-packer', accessKeyId: '', secretEnc: '' };
const SHARE_EMPTY = { name: '', email: '', message: '' };
const PROVIDERS = ['aws', 'b2', 'r2', 'wasabi', 'scaleway', 'ovh', 'other'];
const DURATIONS = [3600, 86400, 3 * 86400, 7 * 86400];

const DEFAULTS = {
  destDir: null,       // dossier de destination des zips (choisi une fois, mémorisé)
  lang: 'auto',        // 'auto' (langue du Mac), 'fr' ou 'en'
  sound: true,         // bruitages
  voice: true,         // voix de Grignotin
  character: 'grignotin', // personnage : 'grignotin' ou 'grillotine'
  outfitOff: [],       // objets gagnés que l'on ne porte pas (bib, toque, fork, crown, cape)
  sfxVolume: 1,        // volume des bruitages (0 à 1)
  voiceVolume: 1,      // volume des voix (0 à 1)
  hiddenAll: false,    // croquer aussi TOUS les fichiers cachés (.git, .env, .htaccess…)
  winSafe: true,       // adapter les noms interdits sous Windows dans le zip
  winJunk: true,       // croquer aussi Thumbs.db, desktop.ini…
  usbPrompt: true,     // proposer de nettoyer les clés USB branchées
  tray: true,          // icône dans la barre des menus
  stats: EMPTY_STATS,
  history: [],         // derniers paquets { path, name, size, date }
  achievements: {},    // id → date ISO
  bestGame: 0,         // record du mini-jeu
  s3: S3_EMPTY,        // stockage pour les liens de partage
  share: SHARE_EMPTY,  // signature du message de partage
  linkDuration: 3 * 86400, // durée de vie par défaut d'un lien (secondes)
  uploads: [],         // fichiers envoyés { id, name, size, bucket, key, url, expires, deleted… }
  updSeen: '',         // dernière version annoncée au démarrage (une seule annonce par version)
};

// Ce que l'interface a le droit de modifier directement.
const USER_BOOLS = ['sound', 'voice', 'hiddenAll', 'winSafe', 'winJunk', 'usbPrompt', 'tray'];
const USER_LEVELS = ['sfxVolume', 'voiceVolume'];
const CHARACTERS = ['grignotin', 'grillotine'];
const OUTFIT = ['bib', 'toque', 'fork', 'crown', 'cape'];
const LANGS = ['auto', 'fr', 'en'];

function file() {
  return path.join(app.getPath('userData'), 'settings.json');
}

function load() {
  try {
    const raw = JSON.parse(fs.readFileSync(file(), 'utf8'));
    return {
      ...DEFAULTS,
      ...raw,
      stats: { ...EMPTY_STATS, ...(raw.stats || {}) },
      history: Array.isArray(raw.history) ? raw.history : [],
      achievements: raw.achievements && typeof raw.achievements === 'object' ? raw.achievements : {},
      s3: { ...S3_EMPTY, ...(raw.s3 && typeof raw.s3 === 'object' ? raw.s3 : {}) },
      share: { ...SHARE_EMPTY, ...(raw.share && typeof raw.share === 'object' ? raw.share : {}) },
      linkDuration: DURATIONS.includes(raw.linkDuration) ? raw.linkDuration : DEFAULTS.linkDuration,
      uploads: Array.isArray(raw.uploads) ? raw.uploads : [],
    };
  } catch {
    return {
      ...DEFAULTS, stats: { ...EMPTY_STATS }, history: [], achievements: {}, s3: { ...S3_EMPTY }, share: { ...SHARE_EMPTY }, uploads: [],
    };
  }
}

function write(next) {
  fs.mkdirSync(path.dirname(file()), { recursive: true });
  fs.writeFileSync(file(), JSON.stringify(next, null, 2));
  return next;
}

function update(fn) {
  const next = load();
  fn(next);
  return write(next);
}

/** Modifications venues de l'interface : interrupteurs et langue seulement. */
function saveUser(patch) {
  return update((next) => {
    for (const k of USER_BOOLS) {
      if (patch && Object.prototype.hasOwnProperty.call(patch, k)) next[k] = !!patch[k];
    }
    for (const k of USER_LEVELS) {
      const v = patch ? Number(patch[k]) : NaN;
      if (Number.isFinite(v)) next[k] = Math.round(Math.min(1, Math.max(0, v)) * 100) / 100;
    }
    if (patch && LANGS.includes(patch.lang)) next.lang = patch.lang;
    if (patch && CHARACTERS.includes(patch.character)) next.character = patch.character;
    if (patch && Array.isArray(patch.outfitOff)) next.outfitOff = OUTFIT.filter((id) => patch.outfitOff.includes(id));
    if (patch && /^\d+\.\d+\.\d+$/.test(String(patch.updSeen || ''))) next.updSeen = patch.updSeen;
  });
}

function saveDest(dir) {
  return update((next) => { next.destDir = dir; });
}

/** Ajoute un repas au compteur de Grignotin. */
function addStats(delta) {
  return update((next) => {
    next.stats = progress.addTo(next.stats, delta);
  }).stats;
}

function addHistory(entry) {
  return update((next) => {
    next.history = [entry, ...next.history.filter((h) => h.path !== entry.path)].slice(0, 10);
  }).history;
}

/** Retire un paquet de la liste des paquets récents. */
function removeHistory(p) {
  return update((next) => { next.history = next.history.filter((h) => h.path !== p); }).history;
}

/** Oublie un envoi déjà supprimé du stockage (on ne perd jamais la trace d'un fichier encore en ligne). */
function forgetUpload(id) {
  return update((next) => { next.uploads = next.uploads.filter((u) => !(u.id === id && u.deleted)); }).uploads;
}

function unlockAchievement(id) {
  if (typeof id !== 'string' || !/^[a-z0-9_]{1,30}$/.test(id)) return load().achievements;
  return update((next) => {
    if (!next.achievements[id]) next.achievements[id] = new Date().toISOString();
  }).achievements;
}

function saveBestGame(score) {
  const n = Math.max(0, Math.min(100000, Math.floor(Number(score) || 0)));
  return update((next) => { if (n > next.bestGame) next.bestGame = n; }).bestGame;
}

const clip = (v, max) => String(v == null ? '' : v).trim().slice(0, max);

/**
 * Réglages S3 et partage (déjà vérifiés par le processus principal).
 * encrypt(texte) → texte chiffré : la clé secrète n'est stockée que chiffrée.
 */
function saveS3({ s3, share, linkDuration } = {}, encrypt) {
  return update((next) => {
    if (s3 && typeof s3 === 'object') {
      const c = next.s3;
      if (PROVIDERS.includes(s3.provider)) c.provider = s3.provider;
      for (const [k, max] of [['endpoint', 300], ['region', 60], ['bucket', 63], ['prefix', 200], ['accessKeyId', 200]]) {
        if (Object.prototype.hasOwnProperty.call(s3, k)) c[k] = clip(s3[k], max);
      }
      // Dossier dans le bucket : pas de « / » au début, pas de « .. », pas de « // ».
      c.prefix = c.prefix.split('/').filter((x) => x && x !== '.' && x !== '..').join('/');
      if (s3.secretAccessKey) c.secretEnc = encrypt(clip(s3.secretAccessKey, 400));
      if (s3.clearSecret) c.secretEnc = '';
    }
    if (share && typeof share === 'object') {
      for (const [k, max] of [['name', 80], ['email', 120], ['message', 1500]]) {
        if (Object.prototype.hasOwnProperty.call(share, k)) next.share[k] = clip(share[k], max);
      }
    }
    if (DURATIONS.includes(linkDuration)) next.linkDuration = linkDuration;
  });
}

/** Ajoute des envois en tête de liste ; les envois supprimés depuis plus de 30 jours sont oubliés. */
function addUploads(list) {
  return update((next) => {
    const old = Date.now() - 30 * 86400e3;
    const kept = next.uploads.filter((u) => !(u.deleted && Date.parse(u.deletedAt || u.expires) < old));
    next.uploads = [...list, ...kept].slice(0, 60);
  }).uploads;
}

function patchUpload(id, patch) {
  return update((next) => {
    const u = next.uploads.find((x) => x.id === id);
    if (u) Object.assign(u, patch);
  }).uploads;
}

module.exports = {
  load, saveUser, saveDest, addStats, addHistory, removeHistory, forgetUpload, unlockAchievement, saveBestGame, saveS3, addUploads, patchUpload,
  DEFAULTS, PROVIDERS, DURATIONS,
};
