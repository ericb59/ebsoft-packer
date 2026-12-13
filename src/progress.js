'use strict';
/**
 * Progression du personnage : paliers des rangs et compteurs des succès.
 * Module sans Electron, pour pouvoir le tester directement.
 *
 * Les paliers existent aussi dans renderer/app.js (l'interface ne peut pas charger
 * ce module) : un test vérifie que les deux copies restent identiques.
 */

/** Miettes à avoir mangées pour chaque rang (bavoir, toque, fourchette, couronne, cape). */
const RANK_MINS = [0, 200, 1000, 5000, 25000, 100000];
const rankIndex = (n) => RANK_MINS.reduce((best, min, i) => (n >= min ? i : best), 0);

/** Compteurs cumulés des succès (tous à zéro pour un nouveau profil). */
const COUNTERS = ['crumbs', 'bytes', 'zips', 'cleans', 'dsStore', 'usb', 'macosx', 'zipFix', 'winCrumbs', 'shares', 'uploads'];

/** Ce qu'un nettoyage ou un zip ajoute aux compteurs des succès. */
function crumbCounts(res) {
  const groups = (res && res.groups) || [];
  const count = (keep) => groups.filter(keep).reduce((n, g) => n + (g.count || 0), 0);
  return {
    dsStore: count((g) => g.label === '.DS_Store'),
    macosx: count((g) => g.label === '__MACOSX/'),
    winCrumbs: count((g) => g.os === 'win'),
    zipFix: res && res.repaired > 0 ? 1 : 0,
  };
}

/** Jour local (AAAA-MM-JJ) si l'heure est entre minuit et 5 h, sinon null. */
function nightOf(date = new Date()) {
  if (date.getHours() >= 5) return null;
  const p = (n) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${p(date.getMonth() + 1)}-${p(date.getDate())}`;
}

/**
 * Ajoute un passage aux compteurs. Une nuit de travail compte une seule fois,
 * quel que soit le nombre de dossiers croqués cette nuit-là.
 */
function addTo(stats, delta, now = new Date()) {
  const s = { ...stats };
  for (const k of COUNTERS) s[k] = (Number(s[k]) || 0) + (Number(delta[k]) || 0);
  const night = (delta.cleans || delta.zips) ? nightOf(now) : null;
  if (night && s.lastNight !== night) {
    s.nights = (Number(s.nights) || 0) + 1;
    s.lastNight = night;
  }
  if (!s.since) s.since = now.toISOString();
  return s;
}

module.exports = { RANK_MINS, rankIndex, COUNTERS, crumbCounts, nightOf, addTo };
