'use strict';
/**
 * Envoi sur un stockage compatible S3 (AWS, Backblaze B2, Cloudflare R2,
 * Wasabi, Scaleway, OVHcloud, MinIO…), liens signés et suppression.
 * Aucune dépendance à Electron : testable avec Node seul.
 */
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { S3Client, PutObjectCommand, GetObjectCommand, DeleteObjectCommand } = require('@aws-sdk/client-s3');
const { Upload } = require('@aws-sdk/lib-storage');
const { getSignedUrl } = require('@aws-sdk/s3-request-presigner');

/** Durées de lien proposées (secondes). 7 jours : maximum d'un lien S3 signé. */
const DURATIONS = [3600, 86400, 3 * 86400, 7 * 86400];
const PART_SIZE = 8 * 1024 * 1024;

const MIME = {
  '.zip': 'application/zip', '.pdf': 'application/pdf', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg',
  '.png': 'image/png', '.gif': 'image/gif', '.webp': 'image/webp', '.heic': 'image/heic', '.mp4': 'video/mp4',
  '.mov': 'video/quicktime', '.mp3': 'audio/mpeg', '.wav': 'audio/wav', '.txt': 'text/plain; charset=utf-8',
  '.csv': 'text/csv; charset=utf-8', '.json': 'application/json', '.doc': 'application/msword',
  '.docx': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  '.xls': 'application/vnd.ms-excel', '.xlsx': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  '.ppt': 'application/vnd.ms-powerpoint', '.pptx': 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  '.7z': 'application/x-7z-compressed', '.rar': 'application/vnd.rar', '.dmg': 'application/x-apple-diskimage',
};

function configError(missing) {
  const e = new Error('Réglage S3 incomplet : ' + missing.join(', '));
  e.code = 'S3_CONFIG';
  e.missing = missing;
  return e;
}

/** Adresse du service : le motif {region} des fournisseurs est remplacé par la région. */
function resolveEndpoint(cfg) {
  return String(cfg.endpoint || '').trim().replace(/\{region\}/g, String(cfg.region || '').trim()).replace(/\/+$/, '');
}

function check(cfg) {
  const missing = [];
  if (!cfg.bucket) missing.push('bucket');
  if (!cfg.accessKeyId) missing.push('accessKeyId');
  if (!cfg.secretAccessKey) missing.push('secretAccessKey');
  if (!resolveEndpoint(cfg) && !cfg.region) missing.push('region');
  if (missing.length) throw configError(missing);
}

function client(cfg) {
  check(cfg);
  const endpoint = resolveEndpoint(cfg);
  return new S3Client({
    region: String(cfg.region || '').trim() || 'us-east-1',
    endpoint: endpoint || undefined,
    // Les fournisseurs autres qu'AWS acceptent tous les adresses « bucket dans le chemin ».
    forcePathStyle: !!endpoint,
    credentials: { accessKeyId: cfg.accessKeyId.trim(), secretAccessKey: cfg.secretAccessKey.trim() },
    // Les sommes de contrôle automatiques récentes du SDK ne sont pas comprises partout (B2, R2…).
    requestChecksumCalculation: 'WHEN_REQUIRED',
    responseChecksumValidation: 'WHEN_REQUIRED',
    maxAttempts: 3,
  });
}

/** Clé de l'objet : dossier/AAAA-MM-JJ/aléa/nom — l'aléa rend le chemin imprévisible et évite les collisions. */
function objectKey(prefix, fileName) {
  let p = String(prefix || '').trim().replace(/^\/+/, '');
  if (p && !p.endsWith('/')) p += '/';
  const day = new Date().toISOString().slice(0, 10);
  return `${p}${day}/${crypto.randomBytes(6).toString('hex')}/${fileName}`;
}

/** En-tête Content-Disposition : le téléchargement garde le vrai nom, accents compris. */
function disposition(fileName) {
  const ascii = fileName.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^\x20-\x7e]/g, '_').replace(/["\\]/g, '_');
  return `attachment; filename="${ascii}"; filename*=UTF-8''${encodeURIComponent(fileName)}`;
}

function signedUrl(s3, bucket, key, expiresIn) {
  return getSignedUrl(s3, new GetObjectCommand({ Bucket: bucket, Key: key }), { expiresIn });
}

/**
 * Envoie un fichier et renvoie { key, bucket, name, size, url, expires }.
 * onProgress({ loaded, total }) ; signal : AbortSignal pour annuler.
 */
async function upload(cfg, filePath, { expiresIn = DURATIONS[2], onProgress, signal } = {}) {
  if (!DURATIONS.includes(expiresIn)) expiresIn = DURATIONS[2];
  const s3 = client(cfg);
  const st = await fs.promises.stat(filePath);
  const name = path.basename(filePath).normalize('NFC');
  const key = objectKey(cfg.prefix, name);
  const up = new Upload({
    client: s3,
    params: {
      Bucket: cfg.bucket,
      Key: key,
      Body: fs.createReadStream(filePath),
      ContentType: MIME[path.extname(name).toLowerCase()] || 'application/octet-stream',
      ContentDisposition: disposition(name),
    },
    queueSize: 4,
    partSize: PART_SIZE,
    leavePartsOnError: false,
  });
  if (onProgress) {
    onProgress({ loaded: 0, total: st.size });
    up.on('httpUploadProgress', (p) => onProgress({ loaded: Math.min(p.loaded || 0, st.size), total: st.size }));
  }
  if (signal) {
    if (signal.aborted) await up.abort();
    signal.addEventListener('abort', () => { up.abort().catch(() => {}); }, { once: true });
  }
  await up.done();
  const url = await signedUrl(s3, cfg.bucket, key, expiresIn);
  return {
    key,
    bucket: cfg.bucket,
    name,
    size: st.size,
    url,
    expires: new Date(Date.now() + expiresIn * 1000).toISOString(),
  };
}

async function remove(cfg, bucket, key) {
  await client(cfg).send(new DeleteObjectCommand({ Bucket: bucket, Key: key }));
}

/**
 * Vérifie le réglage de bout en bout : dépose un petit fichier, le relit par
 * un lien signé (comme le ferait le destinataire), puis le supprime.
 */
async function testConnection(cfg, fetchImpl = fetch) {
  const s3 = client(cfg);
  const key = objectKey(cfg.prefix, 'test-ebsoft-packer.txt');
  const body = 'Grignotin dit bonjour ' + crypto.randomBytes(4).toString('hex');
  await s3.send(new PutObjectCommand({ Bucket: cfg.bucket, Key: key, Body: body, ContentType: 'text/plain; charset=utf-8' }));
  try {
    const url = await signedUrl(s3, cfg.bucket, key, 300);
    const res = await fetchImpl(url);
    const text = await res.text();
    if (!res.ok || text !== body) {
      const e = new Error(`lien signé illisible (HTTP ${res.status})`);
      e.code = 'S3_LINK';
      throw e;
    }
  } finally {
    await s3.send(new DeleteObjectCommand({ Bucket: cfg.bucket, Key: key })).catch(() => {});
  }
  return true;
}

module.exports = { DURATIONS, upload, remove, testConnection, resolveEndpoint, objectKey, disposition, check };
