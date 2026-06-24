const jwt = require('jsonwebtoken');
const crypto = require('crypto');
const db = require('../database');

const COOKIE_NAME = 'auth_token';
const REFRESH_COOKIE_NAME = 'refresh_token';
const ACCESS_TOKEN_EXPIRY = process.env.ACCESS_TOKEN_EXPIRY || '15m';
const REFRESH_TOKEN_EXPIRY = process.env.REFRESH_TOKEN_EXPIRY || '7d';

function getJwtSecret() {
  const secret = process.env.JWT_SECRET;
  if (!secret || secret.length < 32) {
    if (process.env.NODE_ENV === 'production') {
      throw new Error('JWT_SECRET must be set and at least 32 characters in production');
    }
    return 'dev-only-jwt-secret-min-32-chars!!';
  }
  return secret;
}

const safeDecodeJwt = (token) => {
  try {
    if (!token || typeof token !== 'string') return { valid: false, error: 'Invalid token format' };
    const parts = token.split('.');
    if (parts.length !== 3) return { valid: false, error: 'Invalid token structure' };
    const payload = parts[1];
    const decoded = Buffer.from(payload.replace(/-/g, '+').replace(/_/g, '/'), 'base64').toString('utf8');
    const parsed = JSON.parse(decoded);
    if (parsed.exp && parsed.exp < Date.now() / 1000) {
      return { valid: false, error: 'Token expired', expired: true };
    }
    return { valid: true, decoded: parsed };
  } catch {
    return { valid: false, error: 'Failed to decode token' };
  }
};

const generateToken = (payload) => jwt.sign(payload, getJwtSecret(), { expiresIn: ACCESS_TOKEN_EXPIRY });

const generateRefreshToken = () => crypto.randomBytes(48).toString('hex');

const hashToken = (token) => crypto.createHash('sha256').update(token).digest('hex');

const storeRefreshToken = (userId, refreshToken) =>
  new Promise((resolve, reject) => {
    const tokenHash = hashToken(refreshToken);
    const expiresDays = parseInt(String(REFRESH_TOKEN_EXPIRY).replace(/\D/g, ''), 10) || 7;
    db.run(
      `INSERT INTO refresh_tokens (user_id, token_hash, expires_at) VALUES (?, ?, datetime('now', '+${expiresDays} days'))`,
      [userId, tokenHash],
      function (err) {
        if (err) reject(err);
        else resolve(this.lastID);
      }
    );
  });

const revokeRefreshToken = (refreshToken) =>
  new Promise((resolve, reject) => {
    db.run(`UPDATE refresh_tokens SET revoked = 1 WHERE token_hash = ?`, [hashToken(refreshToken)], (err) =>
      err ? reject(err) : resolve()
    );
  });

const verifyRefreshToken = (refreshToken) =>
  new Promise((resolve, reject) => {
    db.get(
      `SELECT * FROM refresh_tokens WHERE token_hash = ? AND revoked = 0 AND expires_at > datetime('now')`,
      [hashToken(refreshToken)],
      (err, row) => (err ? reject(err) : resolve(row))
    );
  });

const verifyToken = (token) => {
  try {
    return { valid: true, decoded: jwt.verify(token, getJwtSecret()) };
  } catch (error) {
    if (error.name === 'TokenExpiredError') return { valid: false, error: 'Token expired', expired: true };
    return { valid: false, error: 'Invalid token' };
  }
};

const extractToken = (req) => {
  const authHeader = req.headers['authorization'];
  if (authHeader && authHeader.startsWith('Bearer ')) return authHeader.substring(7);
  if (req.cookies && req.cookies[COOKIE_NAME]) return req.cookies[COOKIE_NAME];
  return null;
};

const extractRefreshToken = (req) => {
  if (req.body?.refreshToken) return req.body.refreshToken;
  if (req.cookies?.[REFRESH_COOKIE_NAME]) return req.cookies[REFRESH_COOKIE_NAME];
  return null;
};

const authenticateToken = (req, res, next) => {
  const token = extractToken(req);
  if (!token) return res.status(401).json({ error: 'Access token required' });
  const result = verifyToken(token);
  if (!result.valid) return res.status(403).json({ error: result.error });
  req.user = result.decoded;
  req.token = token;
  next();
};

const optionalAuth = (req, res, next) => {
  const token = extractToken(req);
  if (token) {
    const result = verifyToken(token);
    if (result.valid) {
      req.user = result.decoded;
      req.token = token;
    }
  }
  next();
};

const authorizeAdmin = (req, res, next) => {
  if (!req.user) return res.status(401).json({ error: 'Authentication required' });
  if (req.user.role !== 'admin' && req.user.role !== 'superadmin') {
    return res.status(403).json({ error: 'Admin access required' });
  }
  next();
};

const authorizeRole = (roles = []) => {
  if (typeof roles === 'string') roles = [roles];
  return (req, res, next) => {
    if (!req.user) return res.status(401).json({ error: 'Authentication required' });
    if (req.user.role === 'superadmin') return next();
    let hasPermission = roles.includes(req.user.role);
    if (!hasPermission && req.user.user_type && roles.includes(req.user.user_type)) hasPermission = true;
    if (!hasPermission) return res.status(403).json({ error: 'Access denied: insufficient permissions' });
    next();
  };
};

const setAuthCookie = (res, token) => {
  const isProduction = process.env.NODE_ENV === 'production';
  res.cookie(COOKIE_NAME, token, {
    httpOnly: true,
    secure: isProduction,
    sameSite: 'strict',
    maxAge: 15 * 60 * 1000,
    path: '/',
  });
};

const setRefreshCookie = (res, refreshToken) => {
  const isProduction = process.env.NODE_ENV === 'production';
  res.cookie(REFRESH_COOKIE_NAME, refreshToken, {
    httpOnly: true,
    secure: isProduction,
    sameSite: 'strict',
    maxAge: 7 * 24 * 60 * 60 * 1000,
    path: '/api/auth/refresh',
  });
};

const clearAuthCookie = (res) => {
  const isProduction = process.env.NODE_ENV === 'production';
  res.clearCookie(COOKIE_NAME, { httpOnly: true, secure: isProduction, sameSite: 'strict', path: '/' });
  res.clearCookie(REFRESH_COOKIE_NAME, { httpOnly: true, secure: isProduction, sameSite: 'strict', path: '/api/auth/refresh' });
};

module.exports = {
  authenticateToken,
  authorizeAdmin,
  authorizeRole,
  optionalAuth,
  generateToken,
  generateRefreshToken,
  storeRefreshToken,
  revokeRefreshToken,
  verifyRefreshToken,
  verifyToken,
  safeDecodeJwt,
  extractToken,
  extractRefreshToken,
  setAuthCookie,
  setRefreshCookie,
  clearAuthCookie,
  COOKIE_NAME,
  REFRESH_COOKIE_NAME,
  getJwtSecret,
  ACCESS_TOKEN_EXPIRY,
  REFRESH_TOKEN_EXPIRY,
};
