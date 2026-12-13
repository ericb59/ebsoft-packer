'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const crypto = require('crypto');
const s3 = require('../src/s3');
const fakeS3 = require('./fake-s3');

const tmp = fs.mkdtempSync(path.join(process.env.TMPDIR || os.tmpdir(), 'ebsoft-s3-test-'));
let srv;
let cfg;

test.before(async () => {
  srv = await fakeS3.start({ accessKey: 'TESTKEY', bucket: 'test-bucket' });
  cfg = { endpoint: srv.url, region: 'eu-test-1', bucket: 'test-bucket', prefix: 'envois', accessKeyId: 'TESTKEY', secretAccessKey: 'test-secret-not-real' };
});
test.after(async () => {
  await srv.close();
  fs.rmSync(tmp, { recursive: true, force: true });
});

test('envoi simple : contenu, type, vrai nom au téléchargement, lien signé', async () => {
  const f = path.join(tmp, 'Projet Été.zip');
  fs.writeFileSync(f, 'contenu du zip');
  const r = await s3.upload(cfg, f, { expiresIn: 3600 });
  assert.match(r.key, /^envois\/\d{4}-\d{2}-\d{2}\/[0-9a-f]{12}\/Projet Été\.zip$/);
  assert.strictEqual(r.size, 14);
  const stored = srv.objects.get(r.key);
  assert.strictEqual(stored.body.toString(), 'contenu du zip');
  assert.strictEqual(stored.headers['content-type'], 'application/zip');
  assert.match(stored.headers['content-disposition'], /filename\*=UTF-8''Projet%20%C3%89t%C3%A9\.zip/);
  assert.match(r.url, /X-Amz-Expires=3600/);
  assert.ok(Math.abs(Date.parse(r.expires) - (Date.now() + 3600e3)) < 10e3);
  const res = await fetch(r.url);
  assert.strictEqual(res.status, 200);
  assert.strictEqual(await res.text(), 'contenu du zip');
  assert.match(res.headers.get('content-disposition'), /Projet/);
});

test('gros fichier : envoi en plusieurs parties avec progression', async () => {
  const f = path.join(tmp, 'gros.bin');
  const data = crypto.randomBytes(19 * 1024 * 1024);
  fs.writeFileSync(f, data);
  const seen = [];
  const r = await s3.upload(cfg, f, { expiresIn: 7 * 86400, onProgress: (p) => seen.push(p) });
  const stored = srv.objects.get(r.key);
  assert.ok(stored.parts >= 3, `parties : ${stored.parts}`);
  assert.ok(stored.body.equals(data));
  assert.strictEqual(seen[seen.length - 1].loaded, data.length);
  assert.ok(seen.every((p) => p.total === data.length));
  assert.match(r.url, /X-Amz-Expires=604800/);
});

test('durée inconnue : 3 jours par défaut ; suppression', async () => {
  const f = path.join(tmp, 'note.txt');
  fs.writeFileSync(f, 'x');
  const r = await s3.upload(cfg, f, { expiresIn: 999 });
  assert.match(r.url, /X-Amz-Expires=259200/);
  assert.ok(srv.objects.has(r.key));
  await s3.remove(cfg, r.bucket, r.key);
  assert.ok(!srv.objects.has(r.key));
});

test('mauvaise clé, bucket inconnu, réglage incomplet : erreurs claires', async () => {
  const f = path.join(tmp, 'note.txt');
  await assert.rejects(s3.upload({ ...cfg, accessKeyId: 'AUTRE' }, f), (e) => e.name === 'InvalidAccessKeyId');
  await assert.rejects(s3.upload({ ...cfg, bucket: 'inconnu' }, f), (e) => e.name === 'NoSuchBucket');
  assert.throws(() => s3.check({ bucket: 'b' }), (e) => e.code === 'S3_CONFIG' && e.missing.includes('secretAccessKey'));
});

test('test de connexion : dépose, relit par lien signé, nettoie', async () => {
  const before = srv.objects.size;
  assert.strictEqual(await s3.testConnection(cfg), true);
  assert.strictEqual(srv.objects.size, before);
  await assert.rejects(s3.testConnection({ ...cfg, accessKeyId: 'AUTRE' }), (e) => e.name === 'InvalidAccessKeyId');
});

test('adresse des fournisseurs : {region} remplacé', () => {
  assert.strictEqual(s3.resolveEndpoint({ endpoint: 'https://s3.{region}.backblazeb2.com/', region: 'eu-central-003' }), 'https://s3.eu-central-003.backblazeb2.com');
  assert.strictEqual(s3.resolveEndpoint({ endpoint: '', region: 'eu-west-3' }), '');
  assert.strictEqual(s3.disposition('Été "x".pdf'), `attachment; filename="Ete _x_.pdf"; filename*=UTF-8''%C3%89t%C3%A9%20%22x%22.pdf`);
});

test('annulation en plein envoi : rien ne reste sur le stockage', async () => {
  const f = path.join(tmp, 'annule.bin');
  fs.writeFileSync(f, crypto.randomBytes(30 * 1024 * 1024));
  srv.setDelay(300);
  const ac = new AbortController();
  setTimeout(() => ac.abort(), 450);
  try {
    await assert.rejects(s3.upload(cfg, f, { signal: ac.signal }), (e) => /abort/i.test(`${e.name} ${e.message}`));
  } finally {
    srv.setDelay(0);
  }
  await new Promise((r) => setTimeout(r, 1500));
  assert.strictEqual(srv.uploads.size, 0, 'un envoi en plusieurs parties est resté ouvert');
  assert.ok(![...srv.objects.keys()].some((k) => k.endsWith('annule.bin')));
});
