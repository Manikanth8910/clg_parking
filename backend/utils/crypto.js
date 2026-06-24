const crypto = require('crypto');

const ALGORITHM = 'aes-256-gcm';
const LEGACY_ALGORITHM = 'aes-256-cbc';

function getEncryptionKey() {
  const raw = process.env.ENCRYPTION_KEY || process.env.JWT_SECRET;
  if (!raw) {
    if (process.env.NODE_ENV === 'production') {
      throw new Error('ENCRYPTION_KEY or JWT_SECRET must be set');
    }
    return crypto.createHash('sha256').update('dev-only-encryption-key-not-for-prod').digest();
  }
  return crypto.createHash('sha256').update(raw).digest();
}

function getLegacyKey() {
  return crypto.createHash('sha256').update(process.env.JWT_SECRET || 'vnr-parking-secret-key').digest();
}

const LEGACY_IV = crypto.createHash('md5').update('fixed-iv-for-search').digest();

/** HMAC hash for searchable email/phone without deterministic encryption */
const hashForLookup = (text) => {
  if (!text) return null;
  const key = getEncryptionKey();
  return crypto.createHmac('sha256', key).update(String(text).toLowerCase().trim()).digest('hex');
};

const encrypt = (text) => {
  if (!text) return text;
  try {
    const key = getEncryptionKey();
    const iv = crypto.randomBytes(12);
    const cipher = crypto.createCipheriv(ALGORITHM, key, iv);
    let encrypted = cipher.update(text, 'utf8', 'hex');
    encrypted += cipher.final('hex');
    const authTag = cipher.getAuthTag().toString('hex');
    return `v2:${iv.toString('hex')}:${authTag}:${encrypted}`;
  } catch (error) {
    console.error('Encryption error:', error.message);
    return text;
  }
};

const decryptLegacy = (text) => {
  const decipher = crypto.createDecipheriv(LEGACY_ALGORITHM, getLegacyKey(), LEGACY_IV);
  let decrypted = decipher.update(text, 'hex', 'utf8');
  decrypted += decipher.final('utf8');
  return decrypted;
};

const decrypt = (text) => {
  if (!text) return text;
  if (!text.includes(':') && /^[a-f0-9]+$/i.test(text) && text.length > 20) {
    try {
      return decryptLegacy(text);
    } catch {
      return text;
    }
  }
  if (text.startsWith('v2:')) {
    try {
      const [, ivHex, authTagHex, encrypted] = text.split(':');
      const key = getEncryptionKey();
      const decipher = crypto.createDecipheriv(ALGORITHM, key, Buffer.from(ivHex, 'hex'));
      decipher.setAuthTag(Buffer.from(authTagHex, 'hex'));
      let decrypted = decipher.update(encrypted, 'hex', 'utf8');
      decrypted += decipher.final('utf8');
      return decrypted;
    } catch {
      return text;
    }
  }
  return text;
};

module.exports = { encrypt, decrypt, hashForLookup };
