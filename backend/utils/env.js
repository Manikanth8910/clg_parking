/**
 * Environment validation – fails fast in production when secrets are missing or weak.
 */

const WEAK_SECRETS = new Set([
  'your-secret-key',
  'vnr-parking-secret-key',
  'change-me',
  'secret',
  'jwt-secret',
]);

function validateJwtSecret(secret) {
  if (!secret || secret.length < 32) {
    return 'JWT_SECRET must be at least 32 characters';
  }
  if (WEAK_SECRETS.has(secret.toLowerCase())) {
    return 'JWT_SECRET is a known weak/default value';
  }
  return null;
}

function validateEncryptionKey(key) {
  if (!key || key.length < 32) {
    return 'ENCRYPTION_KEY must be at least 32 characters';
  }
  if (WEAK_SECRETS.has(key.toLowerCase())) {
    return 'ENCRYPTION_KEY is a known weak/default value';
  }
  return null;
}

function validateEnv(options = {}) {
  const { strict = process.env.NODE_ENV === 'production' } = options;
  const errors = [];

  const jwtErr = validateJwtSecret(process.env.JWT_SECRET);
  if (jwtErr) {
    if (strict) errors.push(jwtErr);
    else console.warn(`[env] ${jwtErr}`);
  }

  const encKey = process.env.ENCRYPTION_KEY || process.env.JWT_SECRET;
  const encErr = validateEncryptionKey(encKey);
  if (encErr) {
    if (strict) errors.push(encErr);
    else console.warn(`[env] ${encErr} – set ENCRYPTION_KEY separately in production`);
  }

  if (strict && errors.length > 0) {
    throw new Error(`Environment validation failed:\n${errors.map((e) => `  - ${e}`).join('\n')}`);
  }

  return { valid: errors.length === 0, errors };
}

module.exports = { validateEnv, validateJwtSecret, validateEncryptionKey };
