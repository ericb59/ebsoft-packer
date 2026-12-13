'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const os = require('os');
const path = require('path');

/** Lit les noms du répertoire central d'un zip (sans dépendance). */
function zipNames(file) {
  const b = fs.readFileSync(file);
  let eocd = b.length - 22;
  while (eocd >= 0 && b.readUInt32LE(eocd) !== 0x06054b50) eocd--;
  const count = b.readUInt16LE(eocd + 10);
  let p = b.readUInt32LE(eocd + 16);
  const names = [];
  for (let i = 0; i < count; i++) {
    assert.strictEqual(b.readUInt32LE(p), 0x02014b50);
    assert.ok(b.readUInt16LE(p + 8) & 0x0800, 'drapeau UTF-8 attendu');
    const n = b.readUInt16LE(p + 28), x = b.readUInt16LE(p + 30), c = b.readUInt16LE(p + 32);
    names.push(b.slice(p + 46, p + 46 + n).toString('utf8'));
    p += 46 + n + x + c;
  }
  return names;
}
const { execFileSync } = require('child_process');
const engine = require('../src/engine');

function makeTree() {
  const base = fs.mkdtempSync(path.join(os.tmpdir(), 'ebpacker-'));
  const root = path.join(base, 'Projet Été');
  const w = (rel, content = 'x') => {
    const p = path.join(root, rel);
    fs.mkdirSync(path.dirname(p), { recursive: true });
    fs.writeFileSync(p, content);
  };
  w('.DS_Store');
  w('._photo.jpg');
  w('photo.jpg', 'JPEGDATA');
  w('Icon\r');
  w('docs/.DS_Store');
  w('docs/rapport final.pdf', 'PDF');
  w('docs/._rapport final.pdf');
  w('docs/question?.txt', 'Q');
  w('docs/a:b.txt', 'colon');
  w('docs/a_b.txt', 'underscore');
  w('__MACOSX/docs/._a', 'junk');
  w('.Spotlight-V100/store.db', 'idx');
  w('site/.htaccess', 'RewriteEngine On');
  w('site/index.php', '<?php echo 1;');
  w('café.txt', 'nfd'); // nom décomposé façon macOS
  fs.mkdirSync(path.join(root, 'vide'), { recursive: true });
  fs.symlinkSync(path.join(root, 'photo.jpg'), path.join(root, 'lien'));
  return { base, root };
}

test('scan repère les miettes Mac sans toucher aux dotfiles utiles', async () => {
  const { root } = makeTree();
  const s = engine.summarize(await engine.scan(root));
  const labels = s.groups.map((g) => g.label).sort();
  assert.deepStrictEqual(labels, ['.DS_Store', '.Spotlight-V100/', '._*', 'Icon⏎', '__MACOSX/'].sort());
  assert.strictEqual(s.junkCount, 7);
  assert.strictEqual(s.symlinks, 1);
  assert.ok(s.renamed >= 2, 'les "?" et le doublon de casse doivent être renommés');
});

test('hiddenAll croque aussi .htaccess', async () => {
  const { root } = makeTree();
  const s = engine.summarize(await engine.scan(root, { hiddenAll: true }));
  assert.ok(s.groups.some((g) => g.label === '.htaccess'));
});

test('clean supprime les miettes et garde le reste', async () => {
  const { root } = makeTree();
  const r = await engine.clean(root, {});
  assert.strictEqual(r.removed, 7);
  assert.strictEqual(r.failed.length, 0);
  assert.ok(!fs.existsSync(path.join(root, '.DS_Store')));
  assert.ok(!fs.existsSync(path.join(root, '__MACOSX')));
  assert.ok(!fs.existsSync(path.join(root, 'docs/._rapport final.pdf')));
  assert.ok(fs.existsSync(path.join(root, 'docs/rapport final.pdf')));
  assert.ok(fs.existsSync(path.join(root, 'site/.htaccess')));
  const again = engine.summarize(await engine.scan(root));
  assert.strictEqual(again.junkCount, 0);
});

test('makeZip produit un zip propre et laisse la source intacte', async () => {
  const { base, root } = makeTree();
  const dest = path.join(base, 'out');
  fs.mkdirSync(dest);
  const r = await engine.makeZip(root, dest, {});
  assert.ok(fs.existsSync(path.join(root, '.DS_Store')), 'la source ne doit pas bouger');
  assert.strictEqual(r.zipFile, 'Projet Été.zip');
  const list = zipNames(r.zipPath);
  assert.ok(!list.some((n) => /\.DS_Store|__MACOSX|\/\._|Spotlight|Icon\r/.test(n)), list.join('\n'));
  assert.ok(list.includes('Projet Été/docs/question_.txt'));
  assert.ok(list.includes('Projet Été/docs/a_b.txt'));
  assert.ok(list.includes('Projet Été/docs/a_b (2).txt'), list.join('\n'));
  assert.ok(list.includes('Projet Été/vide/'));
  assert.ok(list.includes('Projet Été/site/.htaccess'));
  assert.ok(list.includes('Projet Été/café.txt'), 'nom recomposé en NFC');
  assert.ok(!list.some((n) => n.endsWith('/lien')));
  // drapeau UTF-8 (bit 11) présent dans l'en-tête local du premier fichier
  const buf = fs.readFileSync(r.zipPath);
  assert.strictEqual(buf.readUInt32LE(0), 0x04034b50);
  assert.ok(buf.readUInt16LE(6) & 0x0800, 'noms marqués UTF-8 pour Windows');
  // un deuxième zip ne doit pas écraser le premier
  const r2 = await engine.makeZip(root, dest, {});
  assert.strictEqual(r2.zipFile, 'Projet Été (2).zip');
});

test('winJunk croque Thumbs.db et desktop.ini, sinon non', async () => {
  const { root } = makeTree();
  fs.writeFileSync(path.join(root, 'Thumbs.db'), 'x');
  fs.writeFileSync(path.join(root, 'docs', 'Desktop.ini'), 'x');
  const off = engine.summarize(await engine.scan(root));
  assert.ok(!off.groups.some((g) => g.os === 'win'));
  const on = engine.summarize(await engine.scan(root, { winJunk: true }));
  const labels = on.groups.filter((g) => g.os === 'win').map((g) => g.label).sort();
  assert.deepStrictEqual(labels, ['Thumbs.db', 'desktop.ini']);
  assert.ok(on.keptSample.includes('photo.jpg'));
  assert.ok(on.groups.every((g) => typeof g.key === 'string'));
});

test('garde-fous sur les dossiers système', () => {
  assert.ok(engine.isForbiddenRoot('/'));
  assert.ok(engine.isForbiddenRoot(os.homedir()));
  assert.ok(!engine.isForbiddenRoot(path.join(os.homedir(), 'Desktop', 'truc')));
});

// ---------- Zips existants ----------
const zipclean = require('../src/zipclean');

function finderZip() {
  const base = fs.mkdtempSync(path.join(os.tmpdir(), 'ebzip-'));
  const src = path.join(base, 'Dossier Été');
  fs.mkdirSync(path.join(src, 'sous'), { recursive: true });
  fs.writeFileSync(path.join(src, 'café.txt'), 'du café');
  fs.writeFileSync(path.join(src, 'sous', 'q?.txt'), 'question');
  fs.writeFileSync(path.join(src, '.DS_Store'), 'junk');
  fs.writeFileSync(path.join(src, 'sous', '.DS_Store'), 'junk');
  execFileSync('xattr', ['-w', 'com.apple.metadata:test', 'x', path.join(src, 'café.txt')]);
  const zip = path.join(base, 'Dossier Été.zip');
  // ditto -c -k --sequesterRsrc --keepParent : exactement ce que fait « Compresser » dans le Finder
  execFileSync('ditto', ['-c', '-k', '--sequesterRsrc', '--keepParent', src, zip]);
  return { base, zip };
}

test('scanZip repère __MACOSX et .DS_Store et répare les accents', async () => {
  const { zip } = finderZip();
  const s = engine.summarize(await zipclean.scanZip(zip));
  assert.strictEqual(s.kind, 'zip');
  const labels = s.groups.map((g) => g.label).sort();
  assert.ok(labels.includes('__MACOSX/'), labels.join(','));
  assert.ok(labels.includes('.DS_Store'), labels.join(','));
  assert.ok(s.repaired > 0, 'les noms accentués du Finder doivent être réparés');
});

test('packZip écrit un zip propre, cleanZip remplace l’original', async () => {
  const { base, zip } = finderZip();
  const dest = path.join(base, 'out');
  fs.mkdirSync(dest);
  const before = fs.statSync(zip).size;
  const r = await zipclean.packZip(zip, dest, {});
  assert.strictEqual(fs.statSync(zip).size, before, 'l’original ne bouge pas');
  const list = zipNames(r.zipPath);
  assert.ok(!list.some((n) => /__MACOSX|\.DS_Store|\/\._/.test(n)), list.join('\n'));
  assert.ok(list.includes('Dossier Été/café.txt'), list.join('\n'));
  assert.ok(list.includes('Dossier Été/sous/q_.txt'), list.join('\n'));
  // contenu intact
  const out = path.join(base, 'unz');
  execFileSync('ditto', ['-x', '-k', r.zipPath, out]);
  assert.strictEqual(fs.readFileSync(path.join(out, 'Dossier Été', 'café.txt'), 'utf8'), 'du café');

  let trashed = null;
  const c = await zipclean.cleanZip(zip, {}, () => {}, async (f) => { trashed = f; fs.copyFileSync(f, f + '.bak'); });
  assert.strictEqual(trashed, zip);
  assert.ok(c.removed >= 2);
  assert.ok(!zipNames(zip).some((n) => /__MACOSX|\.DS_Store/.test(n)));
  assert.deepStrictEqual(fs.readdirSync(base).filter((n) => n.startsWith('.grignotin')), []);
});

test('un fichier qui n’est pas un zip donne une erreur claire', async () => {
  const base = fs.mkdtempSync(path.join(os.tmpdir(), 'ebbad-'));
  const f = path.join(base, 'faux.zip');
  fs.writeFileSync(f, 'pas un zip');
  await assert.rejects(zipclean.scanZip(f), { code: 'ZIP_INVALID' });
});

// ---------- Annulation d'un emballage ----------
const crypto = require('crypto');

function bigTree() {
  const base = fs.mkdtempSync(path.join(os.tmpdir(), 'ebstop-'));
  const root = path.join(base, 'Gros dossier');
  fs.mkdirSync(root);
  // Données aléatoires : incompressibles, donc l'emballage prend un peu de temps.
  for (let i = 0; i < 6; i++) fs.writeFileSync(path.join(root, `bloc-${i}.bin`), crypto.randomBytes(8 * 1024 * 1024));
  fs.writeFileSync(path.join(root, '.DS_Store'), 'junk');
  const dest = path.join(base, 'sortie');
  fs.mkdirSync(dest);
  return { base, root, dest };
}

test('makeZip annulé : aucun zip ni .part ne reste, la source est intacte', async () => {
  const { root, dest } = bigTree();
  const ac = new AbortController();
  let seen = false;
  const p = engine.makeZip(root, dest, { signal: ac.signal }, () => { if (!seen) { seen = true; ac.abort(); } });
  await assert.rejects(p, (e) => e.code === 'ABORTED');
  await new Promise((r) => setTimeout(r, 200));
  assert.deepStrictEqual(fs.readdirSync(dest), []);
  assert.strictEqual(fs.readdirSync(root).length, 7);
});

test('makeZip annulé avant de commencer', async () => {
  const { root, dest } = bigTree();
  const ac = new AbortController();
  ac.abort();
  await assert.rejects(engine.makeZip(root, dest, { signal: ac.signal }), (e) => e.code === 'ABORTED');
  assert.deepStrictEqual(fs.readdirSync(dest), []);
});

test('packZip (zip existant) annulé : rien ne reste', async () => {
  const { base, root, dest } = bigTree();
  const zip = path.join(base, 'Gros.zip');
  execFileSync('ditto', ['-c', '-k', '--keepParent', root, zip]);
  const ac = new AbortController();
  let seen = false;
  const p = zipclean.packZip(zip, dest, { signal: ac.signal }, () => { if (!seen) { seen = true; ac.abort(); } });
  await assert.rejects(p, (e) => e.code === 'ABORTED');
  await new Promise((r) => setTimeout(r, 200));
  assert.deepStrictEqual(fs.readdirSync(dest), []);
  assert.ok(fs.existsSync(zip), 'le zip d’origine doit rester');
});
