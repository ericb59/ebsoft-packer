'use strict';
/* Range le paquet de la version courante dans siteWeb/telechargements/mac (comme scripts/site.js d'EBSoftFTP).
   Le dossier siteWeb/ est alors complet : il suffit d'envoyer son contenu sur https://ebsoft.studio/packer/.
   Le paquet de l'ancienne version y est remplacé ; sur le site en ligne, c'est vous qui décidez de le garder ou non.
   C'est un lien physique vers release/ (pas de seconde copie sur le disque) ; un client FTP l'envoie comme un fichier ordinaire. */
const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..');
const { version } = require(path.join(root, 'package.json'));
const release = path.join(root, 'release');
const to = path.join(root, 'siteWeb', 'telechargements', 'mac');
const name = `EBSoft-Packer-${version}-mac.dmg`;
const from = path.join(release, name);

fs.mkdirSync(to, { recursive: true });
if (!fs.existsSync(from)) {
  console.log(`Paquet absent : release/${name} (lancez npm run dist).`);
  process.exit(1);
}
for (const f of fs.readdirSync(to)) {
  if (/^EBSoft-Packer-.*\.dmg$/.test(f)) fs.rmSync(path.join(to, f));
}
try { fs.linkSync(from, path.join(to, name)); } catch { fs.copyFileSync(from, path.join(to, name)); }

console.log(`siteWeb/ prêt pour la version ${version} :`);
console.log(`  telechargements/mac/${name}`);
console.log('À faire : relire siteWeb/notes.txt et siteWeb/notes-en.txt, puis envoyer le contenu de siteWeb/ sur le site.');
