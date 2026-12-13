'use strict';
/* Recherche de mise à jour (src/update.js), sur le modèle d'EBSoftFTP. */
const test = require('node:test');
const assert = require('node:assert');
const update = require('../src/update');

const URL_MAJ = 'https://ebsoft.studio/packer/maj.php';
const reply = (body, status = 200) => async () => ({ ok: status >= 200 && status < 300, status, json: async () => body });

test('comparaison des numéros de version', () => {
  assert.ok(update.newer('1.4.0', '1.3.0'));
  assert.ok(update.newer('1.3.10', '1.3.9'));
  assert.ok(update.newer('2.0.0', '1.99.99'));
  assert.ok(!update.newer('1.3.0', '1.3.0'));
  assert.ok(!update.newer('1.2.9', '1.3.0'));
});

test('adresse : le site en ligne, sauf en développement avec EBPACKER_UPDATE_URL', () => {
  const env = { EBPACKER_UPDATE_URL: 'http://127.0.0.1:8099/maj.php' };
  assert.strictEqual(update.endpoint(true, env), URL_MAJ);
  assert.strictEqual(update.endpoint(false, env), env.EBPACKER_UPDATE_URL);
  assert.strictEqual(update.endpoint(false, {}), URL_MAJ);
});

test('nouvelle version : lien compté sur le site, taille, notes et version envoyée', async () => {
  let asked = '';
  const fetchImpl = async (u, o) => {
    asked = u;
    assert.strictEqual(o.headers.accept, 'application/json');
    return reply({ version: '1.4.0', date: '2026-12-20', notes: 'Du neuf', notes_en: 'New', mac: { file: 'telecharger.php/maj/mac/EBSoft-Packer-1.4.0-mac.dmg', size: 1234 } })();
  };
  const r = await update.check({ current: '1.3.0', url: URL_MAJ, fetchImpl });
  assert.strictEqual(asked, URL_MAJ + '?v=1.3.0&os=mac');
  assert.strictEqual(r.newer, true);
  assert.strictEqual(r.latest, '1.4.0');
  assert.strictEqual(r.url, 'https://ebsoft.studio/packer/telecharger.php/maj/mac/EBSoft-Packer-1.4.0-mac.dmg');
  assert.strictEqual(r.size, 1234);
  assert.strictEqual(r.notes, 'Du neuf');
  assert.strictEqual(r.notesEn, 'New');
  assert.strictEqual(r.page, 'https://ebsoft.studio/packer/');
});

test('déjà à jour, ou paquet absent : rien à proposer', async () => {
  const same = await update.check({ current: '1.3.0', url: URL_MAJ, fetchImpl: reply({ version: '1.3.0', mac: { file: 'telecharger.php/maj/mac/EBSoft-Packer-1.3.0-mac.dmg', size: 1 } }) });
  assert.strictEqual(same.newer, false);
  const none = await update.check({ current: '1.3.0', url: URL_MAJ, fetchImpl: reply({ version: '1.4.0', mac: null }) });
  assert.strictEqual(none.newer, false);
});

test('un lien qui sortirait du site est refusé', async () => {
  for (const file of ['https://ailleurs.example/piege.dmg', '//ailleurs.example/piege.dmg', '../../piege.dmg', '/racine.dmg']) {
    const r = await update.check({ current: '1.3.0', url: URL_MAJ, fetchImpl: reply({ version: '9.0.0', mac: { file, size: 1 } }) });
    assert.strictEqual(r.newer, false, file);
    assert.strictEqual(r.url, '', file);
  }
  assert.ok(update.allowed('https://ebsoft.studio/packer/telecharger.php/maj/mac/EBSoft-Packer-1.4.0-mac.dmg', URL_MAJ));
  assert.ok(!update.allowed('https://ebsoft.studio/autre/x.dmg', URL_MAJ));
  assert.ok(!update.allowed('https://ailleurs.example/packer/x.dmg', URL_MAJ));
  assert.ok(!update.allowed('file:///etc/passwd', URL_MAJ));
  assert.ok(!update.allowed('pas une adresse', URL_MAJ));
});

test('erreurs : site muet, réponse en erreur, réponse illisible', async () => {
  await assert.rejects(update.check({ current: '1.3.0', url: URL_MAJ, fetchImpl: async () => { throw new Error('hors ligne'); } }), { key: 'updNoReply' });
  await assert.rejects(update.check({ current: '1.3.0', url: URL_MAJ, fetchImpl: reply({}, 503) }), (e) => e.key === 'updStatus' && e.args[0] === 503);
  await assert.rejects(update.check({ current: '1.3.0', url: URL_MAJ, fetchImpl: async () => ({ ok: true, status: 200, json: async () => { throw new SyntaxError('x'); } }) }), { key: 'updBadReply' });
  await assert.rejects(update.check({ current: '1.3.0', url: URL_MAJ, fetchImpl: reply({ version: 'bientôt' }) }), { key: 'updBadReply' });
});

test('les textes d’erreur existent en français et en anglais', () => {
  const { translator } = require('../src/i18n-main');
  for (const l of ['fr', 'en']) {
    const t = translator(l);
    for (const k of ['checkUpdates', 'updNoReply', 'updBadReply', 'updBadUrl']) assert.ok(typeof t(k) === 'string' && t(k).length > 5, `${l}.${k}`);
    assert.match(t('updStatus', 503), /503/);
  }
});
