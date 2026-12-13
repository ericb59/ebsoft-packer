'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const { RANK_MINS, rankIndex, crumbCounts, nightOf, addTo } = require('../src/progress');

const ROOT = path.join(__dirname, '..');
const APP = fs.readFileSync(path.join(ROOT, 'renderer', 'app.js'), 'utf8');

test('rangs : barème relevé, identique dans l’interface et dans la barre des menus', () => {
  assert.deepStrictEqual(RANK_MINS, [0, 200, 1000, 5000, 25000, 100000]);
  const ui = JSON.parse(APP.match(/const RANK_MINS = (\[[^\]]+\])/)[1]);
  assert.deepStrictEqual(ui, RANK_MINS);
  assert.strictEqual(rankIndex(0), 0);
  assert.strictEqual(rankIndex(199), 0); // plus de bavoir à 50 miettes
  assert.strictEqual(rankIndex(200), 1);
  assert.strictEqual(rankIndex(4999), 2);
  assert.strictEqual(rankIndex(100000), 5);
});

test('succès : chaque objectif a son texte en français et en anglais, avec le bon nombre', () => {
  const goals = vm.runInNewContext('(' + APP.match(/const ACH_GOAL = (\{[\s\S]*?\});/)[1] + ')');
  const ctx = { window: {}, document: { documentElement: {}, querySelectorAll: () => [] }, Intl };
  vm.createContext(ctx);
  vm.runInContext(fs.readFileSync(path.join(ROOT, 'renderer', 'i18n.js'), 'utf8'), ctx);
  const L = ctx.window.I18N;
  for (const lang of ['fr', 'en']) {
    L.setLang(lang);
    const ids = L.achIds();
    for (const id of Object.keys(goals)) assert.ok(ids.includes(id), `objectif sans texte : ${id}`);
    const n = (v) => (v >= 1e9 ? `${v / 1e9}` : L.num(v));
    for (const id of ['ds100', 'ds1000', 'macosx', 'zip_fix', 'win_crumbs', 'multi', 'feast', 'big_zip', 'usb', 'share', 'night_owl', 'tickle', 'gamer', 'cloud']) {
      const desc = L.ach(id)[1].replace(/ | /g, ' ');
      assert.ok(desc.includes(n(goals[id]).replace(/ | /g, ' ')), `${lang} ${id} : « ${desc} » ne dit pas ${goals[id]}`);
    }
  }
});

test('compteurs des succès tirés d’un nettoyage', () => {
  const res = {
    repaired: 3,
    groups: [
      { label: '.DS_Store', count: 12 },
      { label: '__MACOSX/', count: 2 },
      { label: 'Thumbs.db', os: 'win', count: 4 },
      { label: 'desktop.ini', os: 'win', count: 1 },
      { label: '._*', count: 7 },
    ],
  };
  assert.deepStrictEqual(crumbCounts(res), { dsStore: 12, macosx: 2, winCrumbs: 5, zipFix: 1 });
  assert.deepStrictEqual(crumbCounts({}), { dsStore: 0, macosx: 0, winCrumbs: 0, zipFix: 0 });
});

test('oiseau de nuit : une nuit ne compte qu’une fois, le jour ne compte pas', () => {
  const at = (h, d = 12) => new Date(2026, 11, d, h, 30);
  assert.strictEqual(nightOf(at(2)), '2026-12-12');
  assert.strictEqual(nightOf(at(5)), null);
  assert.strictEqual(nightOf(at(23)), null);
  let s = { crumbs: 0, dsStore: 0 }; // ancien profil, sans les nouveaux compteurs
  s = addTo(s, { cleans: 1, crumbs: 10 }, at(1));
  s = addTo(s, { cleans: 1, crumbs: 5 }, at(3));
  assert.strictEqual(s.nights, 1);
  s = addTo(s, { zips: 1 }, at(14));
  assert.strictEqual(s.nights, 1);
  s = addTo(s, { shares: 1 }, at(2, 13)); // un partage la nuit n'est pas du travail de nettoyage
  assert.strictEqual(s.nights, 1);
  s = addTo(s, { zips: 1 }, at(0, 13));
  assert.strictEqual(s.nights, 2);
  assert.strictEqual(s.crumbs, 15);
  assert.strictEqual(s.shares, 1);
  assert.strictEqual(s.macosx, 0);
  assert.ok(s.since);
});
