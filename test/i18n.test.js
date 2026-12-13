'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const { resolveLang, translator, T } = require('../src/i18n-main');
const engine = require('../src/engine');

const ROOT = path.join(__dirname, '..');

function loadRendererI18n() {
  const ctx = { window: {}, document: { documentElement: {}, querySelectorAll: () => [] }, Intl };
  vm.createContext(ctx);
  vm.runInContext(fs.readFileSync(path.join(ROOT, 'renderer', 'i18n.js'), 'utf8'), ctx);
  return ctx.window.I18N;
}

test('langue par défaut : français si le Mac est en français, sinon anglais', () => {
  assert.strictEqual(resolveLang('auto', ['fr-FR', 'en-US']), 'fr');
  assert.strictEqual(resolveLang('auto', ['fr-CA']), 'fr');
  assert.strictEqual(resolveLang('auto', ['en-GB']), 'en');
  assert.strictEqual(resolveLang('auto', ['de-DE', 'fr-FR']), 'en');
  assert.strictEqual(resolveLang('auto', ['ja-JP']), 'en');
  assert.strictEqual(resolveLang('auto', []), 'en');
  assert.strictEqual(resolveLang('en', ['fr-FR']), 'en'); // choix forcé
  assert.strictEqual(resolveLang('fr', ['de-DE']), 'fr');
});

test('menus et dialogues : mêmes textes en français et en anglais', () => {
  assert.deepStrictEqual(Object.keys(T.fr).sort(), Object.keys(T.en).sort());
  assert.strictEqual(translator('en')('trayStats', 1234, 'X'), '1,234 crumbs munched · X');
});

test('interface : mêmes textes en français et en anglais, rien d’oublié dans la page', () => {
  const L = loadRendererI18n();
  const fr = L.keys('fr');
  const en = L.keys('en');
  for (const k of ['t', 'say', 'ach', 'junk']) assert.deepStrictEqual(fr[k].slice().sort(), en[k].slice().sort(), k);
  const html = fs.readFileSync(path.join(ROOT, 'renderer', 'index.html'), 'utf8');
  const used = [...html.matchAll(/data-i18n(?:-title)?="([^"]+)"/g)].map((m) => m[1]);
  for (const k of used) assert.ok(fr.t.includes(k), `clé manquante : ${k}`);
  // chaque miette du moteur a une description traduite
  const keys = new Set([...Object.values(engine.JUNK_FILES), ...Object.values(engine.JUNK_DIRS), 'appledouble', 'hidden', 'winthumbs', 'desktopini', 'recyclebin']);
  for (const k of keys) assert.ok(fr.junk.includes(k), `description manquante : ${k}`);
});

test('chaque réplique parlée existe en français et en anglais', () => {
  const app = fs.readFileSync(path.join(ROOT, 'renderer', 'app.js'), 'utf8');
  const ids = new Set([...app.matchAll(/voice\('([a-z]+)'/g)].map((m) => m[1]));
  assert.ok(ids.size >= 15);
  for (const id of ids) {
    for (const lang of ['fr', 'en']) {
      assert.ok(fs.existsSync(path.join(ROOT, 'renderer', 'voices', lang, id + '.mp3')), `voix manquante : ${lang}/${id}`);
      // Grillotine : mêmes répliques, plus aiguës (« hello » devient « hello_g », qui dit son nom)
      const g = id === 'hello' ? 'hello_g' : id;
      assert.ok(fs.existsSync(path.join(ROOT, 'renderer', 'voices', 'grillotine', lang, g + '.mp3')), `voix de Grillotine manquante : ${lang}/${g}`);
    }
  }
});

const { spawnSync } = require('child_process');
const hasFfmpeg = spawnSync('ffmpeg', ['-version']).status === 0;

test('les voix ne sont pas muettes', { skip: hasFfmpeg ? false : 'ffmpeg absent' }, () => {
  for (const sub of ['fr', 'en', 'grillotine/fr', 'grillotine/en']) {
    const lang = sub;
    const dir = path.join(ROOT, 'renderer', 'voices', sub);
    for (const f of fs.readdirSync(dir).filter((x) => x.endsWith('.mp3'))) {
      const r = spawnSync('ffmpeg', ['-hide_banner', '-i', path.join(dir, f), '-af', 'volumedetect', '-f', 'null', '-'], { encoding: 'utf8' });
      const mean = parseFloat((r.stderr.match(/mean_volume: (-?[\d.]+) dB/) || [])[1]);
      const max = parseFloat((r.stderr.match(/max_volume: (-?[\d.]+) dB/) || [])[1]);
      assert.ok(mean > -30, `${lang}/${f} trop faible : moyenne ${mean} dB`);
      assert.ok(max > -12, `${lang}/${f} trop faible : pic ${max} dB`);
    }
  }
});

test('chaque décor a son image et sa phrase d’accueil en français et en anglais', () => {
  const app = fs.readFileSync(path.join(ROOT, 'renderer', 'app.js'), 'utf8');
  const list = JSON.parse(app.match(/const BACKGROUNDS = (\[[^\]]+\])/)[1].replace(/'/g, '"'));
  assert.ok(list.length >= 10);
  const L = loadRendererI18n();
  for (const lang of ['fr', 'en']) {
    L.setLang(lang);
    for (const bg of list) {
      assert.ok(fs.existsSync(path.join(ROOT, 'renderer', 'backgrounds', bg + '.webp')), `image manquante : ${bg}`);
      assert.ok(L.scene(bg), `phrase manquante (${lang}) : ${bg}`);
    }
  }
});

test('Grillotine : son nom partout et les accords au féminin', () => {
  const L = loadRendererI18n();
  L.setLang('fr');
  L.setWho('grillotine');
  assert.match(L.say('hello', ''), /Grillotine/);
  assert.doesNotMatch(L.t('helpIntro'), /Grignotin\b/);
  assert.match(L.say('gameEnd', 40, 10), /repue/);
  assert.match(L.say('settingsHi'), /chatouilleuse/);
  assert.strictEqual(L.t('ranks')[3], 'Ogresse des miettes');
  L.setWho('grignotin');
  assert.match(L.say('hello', ''), /Grignotin/);
  assert.strictEqual(L.t('ranks')[3], 'Ogre des miettes');
  assert.strictEqual(translator('fr', 'grillotine')('statsMenu'), 'Le ventre de Grillotine');
  assert.strictEqual(translator('fr', 'grillotine')('ranks')[2], 'Croqueuse confirmée');
});
