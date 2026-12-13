'use strict';
/**
 * Chiffrement des secrets (clé secrète S3) avec safeStorage d'Electron :
 * sur macOS, la clé de chiffrement est gardée dans le trousseau.
 */
const { safeStorage } = require('electron');

function available() {
  try { return safeStorage.isEncryptionAvailable(); } catch { return false; }
}

function encrypt(text) {
  if (!available()) {
    const e = new Error('trousseau indisponible');
    e.code = 'VAULT';
    throw e;
  }
  return safeStorage.encryptString(String(text)).toString('base64');
}

function decrypt(b64) {
  if (!b64) return '';
  try { return safeStorage.decryptString(Buffer.from(b64, 'base64')); } catch { return ''; }
}

module.exports = { available, encrypt, decrypt };
