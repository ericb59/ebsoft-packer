'use strict';
/**
 * Vérifie l'archive app.asar d'une app construite : chaque fichier doit avoir
 * exactement le contenu annoncé par l'en-tête (empreinte SHA-256), et l'archive
 * la taille attendue.
 *
 * Pourquoi : si un fichier du projet change pendant la construction (voix
 * refaites au même moment, par exemple), electron-builder note une taille puis
 * en écrit une autre. Tout ce qui suit est décalé, l'app plante au démarrage,
 * et la construction se termine pourtant sans erreur.
 *
 * Usage : node scripts/check-asar.js "chemin/vers/app.asar"
 */
const fs = require('fs');
const crypto = require('crypto');
const asar = require('@electron/asar');

const file = process.argv[2];
if (!file || !fs.existsSync(file)) {
  console.error('❌ Archive introuvable :', file);
  process.exit(2);
}

const { header, headerSize } = asar.getRawHeader(file);
const base = 8 + headerSize;
const entries = [];
(function walk(node, prefix) {
  for (const [name, v] of Object.entries(node.files || {})) {
    const p = prefix ? `${prefix}/${name}` : name;
    if (v.files) walk(v, p);
    else if (!v.unpacked && !v.link) entries.push({ p, off: Number(v.offset), size: v.size, hash: v.integrity && v.integrity.hash });
  }
})(header, '');

const fd = fs.openSync(file, 'r');
const bad = [];
let end = base;
for (const e of entries) {
  end = Math.max(end, base + e.off + e.size);
  if (!e.hash) continue;
  const buf = Buffer.alloc(e.size);
  fs.readSync(fd, buf, 0, e.size, base + e.off);
  if (crypto.createHash('sha256').update(buf).digest('hex') !== e.hash) bad.push(e.p);
}
fs.closeSync(fd);

const real = fs.statSync(file).size;
if (bad.length || real !== end) {
  console.error(`❌ Archive abîmée : ${bad.length} fichier(s) au mauvais contenu, taille ${real} au lieu de ${end}.`);
  for (const p of bad.slice(0, 8)) console.error('   -', p);
  console.error('   Un fichier du projet a probablement changé pendant la construction : relancer npm run dist.');
  process.exit(1);
}
console.log(`• archive vérifiée : ${entries.length} fichiers intacts`);
