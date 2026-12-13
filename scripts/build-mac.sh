#!/bin/zsh
# Construit EBSoft Packer hors du Bureau iCloud (qui colle des attributs Finder
# incompatibles avec la signature), puis rapatrie le .dmg dans ./release
set -e
cd "${0:A:h}/.."
OUT="$HOME/Library/Caches/EBSoft-Packer-build"
rm -rf "$OUT"
npx electron-builder --mac --arm64 -c.directories.output="$OUT"
# L'archive doit correspondre à son en-tête : sinon l'app ne démarrerait pas.
node scripts/check-asar.js "$OUT/mac-arm64/EBSoft Packer.app/Contents/Resources/app.asar"
mkdir -p release
cp "$OUT"/*.dmg release/
echo "✅ DMG prêt dans ./release"
# Le site (siteWeb/) reçoit le paquet de la version courante.
node scripts/site.js
