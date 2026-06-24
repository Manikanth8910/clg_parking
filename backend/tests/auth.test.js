const { describe, it } = require('node:test');
const assert = require('node:assert');
const { validateJwtSecret, validateEncryptionKey } = require('../utils/env');

describe('Environment validation', () => {
  it('rejects weak JWT secrets', () => {
    assert.ok(validateJwtSecret('your-secret-key'));
    assert.ok(validateJwtSecret('short'));
    assert.strictEqual(validateJwtSecret('a'.repeat(40)), null);
  });

  it('rejects weak encryption keys', () => {
    assert.ok(validateEncryptionKey('change-me'));
    assert.strictEqual(validateEncryptionKey('b'.repeat(32)), null);
  });
});
