'use strict';
/**
 * Faux service S3 local pour les tests : adresses « bucket dans le chemin »,
 * envoi simple ou en plusieurs parties, lecture par lien signé, suppression.
 * Les signatures ne sont pas recalculées : seule la clé d'accès est contrôlée.
 */
const http = require('http');
const crypto = require('crypto');

const xml = (tag, inner) => `<?xml version="1.0" encoding="UTF-8"?><${tag}>${inner}</${tag}>`;
const md5 = (b) => crypto.createHash('md5').update(b).digest('hex');

function start({ accessKey = 'TESTKEY', bucket = 'test-bucket', delay = 0 } = {}) {
  const objects = new Map();   // clé → { body, headers }
  const uploads = new Map();   // uploadId → { key, parts: Map, headers }
  const requests = [];

  const server = http.createServer((req, res) => {
    const chunks = [];
    req.on('data', (c) => chunks.push(c));
    req.on('end', () => setTimeout(() => handle(Buffer.concat(chunks)), delay));
    function handle(body) {
      const u = new URL(req.url, 'http://x');
      const q = u.searchParams;
      requests.push({ method: req.method, path: u.pathname, query: [...q.keys()].join(',') });
      const fail = (status, code, msg) => {
        res.writeHead(status, { 'content-type': 'application/xml' });
        res.end(xml('Error', `<Code>${code}</Code><Message>${msg}</Message>`));
      };

      // Identité : en-tête Authorization (requêtes du SDK) ou X-Amz-Credential (lien signé).
      const auth = req.headers.authorization || '';
      const cred = auth.match(/Credential=([^/]+)\//) || [null, (q.get('X-Amz-Credential') || '').split('/')[0]];
      if (cred[1] !== accessKey) return fail(403, 'InvalidAccessKeyId', 'The AWS Access Key Id you provided does not exist in our records.');
      if (q.has('X-Amz-Expires') && Number(q.get('X-Amz-Expires')) > 604800) return fail(400, 'AuthorizationQueryParametersError', 'X-Amz-Expires must be less than a week');

      const parts = u.pathname.split('/').filter(Boolean);
      if (parts[0] !== bucket) return fail(404, 'NoSuchBucket', 'The specified bucket does not exist');
      const key = parts.slice(1).map(decodeURIComponent).join('/');
      const meta = {
        'content-type': req.headers['content-type'] || 'application/octet-stream',
        'content-disposition': req.headers['content-disposition'] || '',
      };

      if (req.method === 'POST' && q.has('uploads')) {
        const id = crypto.randomBytes(8).toString('hex');
        uploads.set(id, { key, parts: new Map(), headers: meta });
        res.writeHead(200, { 'content-type': 'application/xml' });
        return res.end(xml('InitiateMultipartUploadResult', `<Bucket>${bucket}</Bucket><Key>${key}</Key><UploadId>${id}</UploadId>`));
      }
      if (req.method === 'PUT' && q.has('uploadId')) {
        const up = uploads.get(q.get('uploadId'));
        if (!up) return fail(404, 'NoSuchUpload', 'no upload');
        up.parts.set(Number(q.get('partNumber')), body);
        res.writeHead(200, { etag: `"${md5(body)}"` });
        return res.end();
      }
      if (req.method === 'POST' && q.has('uploadId')) {
        const up = uploads.get(q.get('uploadId'));
        if (!up) return fail(404, 'NoSuchUpload', 'no upload');
        const ordered = [...up.parts.keys()].sort((a, b) => a - b).map((n) => up.parts.get(n));
        objects.set(up.key, { body: Buffer.concat(ordered), headers: up.headers, parts: ordered.length });
        uploads.delete(q.get('uploadId'));
        res.writeHead(200, { 'content-type': 'application/xml' });
        return res.end(xml('CompleteMultipartUploadResult', `<Bucket>${bucket}</Bucket><Key>${key}</Key><ETag>"x"</ETag>`));
      }
      if (req.method === 'DELETE' && q.has('uploadId')) {
        uploads.delete(q.get('uploadId'));
        res.writeHead(204);
        return res.end();
      }
      if (req.method === 'PUT') {
        objects.set(key, { body, headers: meta, parts: 1 });
        res.writeHead(200, { etag: `"${md5(body)}"` });
        return res.end();
      }
      if (req.method === 'GET') {
        const o = objects.get(key);
        if (!o) return fail(404, 'NoSuchKey', 'The specified key does not exist.');
        res.writeHead(200, { 'content-type': o.headers['content-type'], 'content-disposition': o.headers['content-disposition'], 'content-length': o.body.length });
        return res.end(o.body);
      }
      if (req.method === 'DELETE') {
        objects.delete(key);
        res.writeHead(204);
        return res.end();
      }
      return fail(405, 'MethodNotAllowed', req.method);
    }
  });

  return new Promise((resolve) => {
    server.listen(0, '127.0.0.1', () => {
      const { port } = server.address();
      resolve({
        url: `http://127.0.0.1:${port}`,
        objects,
        uploads,
        requests,
        setDelay: (ms) => { delay = ms; },
        close: () => new Promise((r) => server.close(r)),
      });
    });
  });
}

module.exports = { start };

// Lancement autonome : node test/fake-s3.js
if (require.main === module) {
  start().then((s) => console.log('FAUX_S3', s.url));
}
