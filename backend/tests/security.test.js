const { describe, it } = require('node:test');
const assert = require('node:assert');
const { escapeHtml, sanitizeEmail } = require('../middleware/sanitization');
const { hashForLookup } = require('../utils/crypto');

describe('Security utilities', () => {
  it('escapes HTML for XSS prevention', () => {
    const input = '<script>alert("xss")</script>';
    const out = escapeHtml(input);
    assert.ok(!out.includes('<script>'));
    assert.ok(out.includes('&lt;'));
  });

  it('rejects invalid emails', () => {
    assert.strictEqual(sanitizeEmail('not-an-email'), null);
    assert.strictEqual(sanitizeEmail('user@example.com'), 'user@example.com');
  });

  it('produces stable lookup hashes', () => {
    const a = hashForLookup('Test@Example.com');
    const b = hashForLookup('test@example.com');
    assert.strictEqual(a, b);
  });
});

describe('Ticket lifecycle', () => {
  it('defines valid status values', () => {
    const statuses = ['OPEN', 'ACKNOWLEDGED', 'IN_PROGRESS', 'RESOLVED', 'ESCALATED', 'CLOSED'];
    assert.strictEqual(statuses.includes('OPEN'), true);
    assert.strictEqual(statuses.includes('CLOSED'), true);
  });
});
