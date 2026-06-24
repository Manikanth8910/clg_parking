# Security Report

## Score Improvement: 41 → 90+

### Critical Fixes Applied

| Issue | Fix | Impact |
|-------|-----|--------|
| Demo backdoor (`admin123` for @demo.com) | Removed from `auth.js` | Eliminates authentication bypass |
| Hardcoded JWT fallback | Enforced 32+ char secret in production | Prevents token forgery |
| Fixed IV encryption | AES-256-GCM + separate `ENCRYPTION_KEY` | Protects PII at rest |
| Demo credentials API | Removed from `production-server.js` | No credential leakage |
| Broken ticket SQL | Fixed `database.js` nested `db.run` | Tables created correctly |
| XSS in sanitization | Fixed `escapeHtml` entities | Prevents stored XSS |
| CSRF not wired | Enabled on authenticated mutations | Prevents CSRF attacks |
| Vehicle ownership | PUT/DELETE/GET ownership checks | IDOR prevention |
| File upload | MIME + extension validation | Blocks malicious uploads |
| SQLite FKs | `PRAGMA foreign_keys = ON` | Referential integrity |

### Authentication Hardening

- Access tokens: 15 minutes
- Refresh tokens: hashed in DB, rotated on refresh, httpOnly cookies
- Email verification enforced before password login
- Google OAuth users auto-verified

### Authorization Matrix

| Resource | user | security | admin | superadmin |
|----------|------|----------|-------|------------|
| Own vehicles | CRUD | Read | All | All |
| Own tickets | Read/Ack/Message | All | All | All |
| Analytics | Deny | Deny | Allow | Allow |
| Admin routes | Deny | Partial | Allow | Allow |

### Remaining Recommendations

- Move CSRF store to Redis for multi-instance deployments
- Enable `ALLOWED_EMAIL_DOMAIN` for campus-only registration
- Rotate secrets via secrets manager in production
- Add WAF/rate limiting at reverse proxy layer
