'use strict';
/**
 * Recherche de mise à jour, comme dans EBSoftFTP : le site publie la dernière version dans maj.php
 * (voir siteWeb/). L'application ne télécharge ni n'installe rien seule : elle propose d'ouvrir le
 * paquet dans le navigateur.
 *
 * Ce qui part vers le site : le numéro de version et le système (mac). Rien d'autre.
 */

const UPDATE_BASE = 'https://ebsoft.studio/packer/';

/** Adresse de maj.php. En développement seulement, EBPACKER_UPDATE_URL permet de viser un site de test. */
function endpoint(packaged, env = process.env) {
  return (!packaged && env.EBPACKER_UPDATE_URL) || UPDATE_BASE + 'maj.php';
}

/** a est-il plus récent que b ? (x.y.z) */
function newer(a, b) {
  const x = String(a).split('.').map(Number);
  const y = String(b).split('.').map(Number);
  for (let i = 0; i < 3; i++) {
    if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) > (y[i] || 0);
  }
  return false;
}

function fail(key, ...args) {
  const e = new Error(key);
  e.key = key;
  e.args = args;
  return e;
}

/** Lit la réponse de maj.php. Le lien proposé doit rester sur le site des mises à jour. */
function parse(d, current, url) {
  if (!d || !/^\d+\.\d+\.\d+$/.test(String(d.version || ''))) throw fail('updBadReply');
  const pkg = d.mac;
  let link = '';
  if (pkg && pkg.file && /^[\w-][\w.-]*(\/[\w-][\w.-]*)*$/.test(pkg.file)) link = new URL(pkg.file, url).href;
  return {
    current,
    latest: d.version,
    newer: newer(d.version, current) && !!link,
    url: link,
    size: Number(pkg && pkg.size) || 0,
    date: String(d.date || ''),
    notes: String(d.notes || '').slice(0, 4000),
    notesEn: String(d.notes_en || '').slice(0, 4000),
    page: new URL('./', url).href,
  };
}

/** Interroge maj.php. Lève une erreur dont la clé (e.key) se traduit avec les textes du processus principal. */
async function check({ current, url, fetchImpl = fetch, timeout = 8000 }) {
  let r;
  try {
    r = await fetchImpl(`${url}?v=${encodeURIComponent(current)}&os=mac`, {
      redirect: 'follow',
      signal: AbortSignal.timeout(timeout),
      headers: { accept: 'application/json' },
    });
  } catch {
    throw fail('updNoReply');
  }
  if (!r.ok) throw fail('updStatus', r.status);
  let d;
  try { d = await r.json(); } catch { throw fail('updBadReply'); }
  return parse(d, current, url);
}

/** Le lien à ouvrir est-il bien sur le site des mises à jour (même origine, même dossier) ? */
function allowed(link, url) {
  let u;
  try { u = new URL(String(link)); } catch { return false; }
  const base = new URL(url);
  return u.origin === base.origin && u.pathname.startsWith(base.pathname.replace(/[^/]*$/, ''));
}

module.exports = { UPDATE_BASE, endpoint, newer, parse, check, allowed };
