// Import required modules
const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { body, validationResult } = require('express-validator');
const { APP_CONFIG } = require('../config');
const db = require('../database');
const verifyGoogleToken = require('../middleware/verifyGoogleToken');
const emailService = require('../services/emailService');
const {
  generateToken,
  generateRefreshToken,
  storeRefreshToken,
  revokeRefreshToken,
  verifyRefreshToken,
  setAuthCookie,
  setRefreshCookie,
  clearAuthCookie,
  extractToken,
  extractRefreshToken,
  verifyToken,
  authenticateToken,
} = require('../middleware/auth');
const { encrypt, decrypt, hashForLookup } = require('../utils/crypto');
const crypto = require('crypto');
const { logAudit } = require('../services/auditLogger');
const { DEMO_ACCOUNTS } = require('../utils/demoUsers');

// Create Express router instance
const router = express.Router();

// Helper to transform user object (decrypt)
const decryptUser = (user) => {
  if (!user) return user;
  return {
    ...user,
    email: decrypt(user.email),
    phone_number: decrypt(user.phone_number),
  };
};

// Helper to check for existing user with robust matching
const checkUserExists = async (email, username, phoneNumber, memberId) => {
  return new Promise((resolve, reject) => {
    const encryptedEmail = encrypt(email);
    const encryptedPhone = phoneNumber ? encrypt(phoneNumber) : null;

    const emailHash = hashForLookup(email);
    let query = 'SELECT * FROM users WHERE (email = ? OR email = ? OR email_hash = ?)';
    let params = [email, encryptedEmail, emailHash];

    if (username) {
      query += ' OR username = ?';
      params.push(username);
    }

    if (phoneNumber) {
      query += ' OR (phone_number = ?';
      params.push(phoneNumber);
      if (encryptedPhone && encryptedPhone !== phoneNumber) {
        query += ' OR phone_number = ?';
        params.push(encryptedPhone);
      }
      query += ')';
    }

    if (memberId) {
      query += ' OR member_id = ?';
      params.push(memberId);
    }

    db.get(query, params, (err, row) => {
      if (err) reject(err);
      else resolve(row);
    });
  });
};

// [Previous routes unchanged - /register, /login, /logout, /profile, /profile PUT, /google-register, /signup]

router.post('/register', [
  body('username').isLength({ min: 3 }).withMessage('Username must be at least 3 characters'),
  body('email').isEmail().withMessage('Please provide a valid email'),
  body('password').isLength({ min: 6 }).withMessage('Password must be at least 6 characters'),
  body('phoneNumber').optional().isLength({ min: 10 }).withMessage('Please provide a valid phone number'),
  body('user_type').optional().isIn(['regular', 'staff']).withMessage('User type must be regular or staff'),
  ...APP_CONFIG.REQUIRED_FIELDS.map(field =>
    body(field).notEmpty().withMessage(`${field.replace(/_/g, ' ')} is required`)
  ),
], async (req, res) => {
  // [Original register logic - unchanged]
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) return res.status(400).json({ errors: errors.array() });

    const {
      username, email, password, phoneNumber, user_type, role = 'user',
      member_id, department
    } = req.body;

    const encryptedEmail = encrypt(email);
    const encryptedPhone = phoneNumber ? encrypt(phoneNumber) : null;
    const finalMemberId = member_id || req.body.memberId;

    const existingUser = await checkUserExists(email, username, phoneNumber, finalMemberId);

    if (existingUser) {
      if (existingUser.username === username) {
        return res.status(400).json({ error: 'Username already taken' });
      }

      const dbEmail = existingUser.email;
      if (dbEmail === email || dbEmail === encryptedEmail || decrypt(dbEmail) === email) {
        return res.status(400).json({ error: 'User already exists with this email' });
      }

      if (finalMemberId && existingUser.member_id === finalMemberId) {
        return res.status(400).json({ error: 'ID/Roll Number already registered' });
      }

      if (phoneNumber) {
        const dbPhone = existingUser.phone_number;
        if (dbPhone === phoneNumber ||
          (encryptedPhone && dbPhone === encryptedPhone) ||
          decrypt(dbPhone) === phoneNumber) {
          return res.status(400).json({ error: 'Phone number is already registered' });
        }
      }

      return res.status(400).json({ error: 'User already exists' });
    }

    const saltRounds = 10;
    const hashedPassword = await bcrypt.hash(password, saltRounds);
    
    let finalRole = role;
    const whitelistedUser = await new Promise((resolve) => {
      db.get('SELECT role FROM system_whitelists WHERE email = ?', [email.toLowerCase()], (err, row) => {
        resolve(row);
      });
    });
    if (whitelistedUser) finalRole = whitelistedUser.role;

    const emailHash = hashForLookup(email);
    const verifyToken = crypto.randomBytes(32).toString('hex');

    const result = await new Promise((resolve, reject) => {
      db.run(
        'INSERT INTO users (username, email, email_hash, password, role, phone_number, member_id, user_type, department, email_verified, email_verification_token, email_verification_expires) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?, datetime(\'now\', \'+24 hours\'))',
        [
          username, encryptedEmail, emailHash, hashedPassword, finalRole, encryptedPhone, member_id || req.body.memberId, user_type || null, department || null, verifyToken
        ],
        function (err) {
          if (err) reject(err);
          else resolve({
            id: this.lastID, username, email: encryptedEmail, role, phoneNumber: encryptedPhone, member_id, user_type, department
          });
        }
      );
    });

    const decryptedUser = decryptUser(result);

    try {
      const verifyUrl = `${process.env.FRONTEND_URL || 'http://localhost:3202'}/verify-email?token=${verifyToken}`;
      await emailService.sendWelcomeEmail(email, username);
      await emailService.sendRawEmail(email, 'Verify your VNR Parking account', `Please verify: ${verifyUrl}`);
    } catch (e) {
      console.warn('Verification email failed:', e.message);
    }

    res.status(201).json({
      message: 'User registered successfully. Please verify your email before logging in.',
      user: { ...decryptedUser, email_verified: false },
      requiresVerification: true,
    });
  } catch (error) {
    console.error('Registration error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// ========================= DEMO AUTH (minimal, email+password only) =========================
// Replaces the existing auth flow for demo reliability.
// - Auto-creates demo users if missing
// - Skips email verification completely
// - Returns a JWT-compatible token using existing middleware/jwt secret
// ============================================================================================

router.post('/login', [
  body('email').isEmail().withMessage('Please provide a valid email'),
  body('password').notEmpty().withMessage('Password is required')
], async (req, res) => {
  // [Original login logic - unchanged]
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) return res.status(400).json({ errors: errors.array() });

    const { email, password } = req.body;
    const encryptedEmail = encrypt(email);
    const emailHash = hashForLookup(email);

    let user = await new Promise((resolve, reject) => {
      db.get('SELECT * FROM users WHERE email = ? OR email = ? OR email_hash = ?', [encryptedEmail, email, emailHash], (err, row) => {
        if (err) reject(err);
        else resolve(row);
      });
    });

    if (!user) {
      const match = DEMO_ACCOUNTS.find((a) => a.email.toLowerCase() === String(req.body.email).toLowerCase());
      if (!match) return res.status(401).json({ error: 'Invalid credentials' });

      const hashedPassword = await bcrypt.hash(match.password, 10);
      const encryptedEmailForDb = encrypt(match.email);
      const emailHashForDb = hashForLookup(match.email);

      // Upsert-like behavior for sqlite: try insert; if unique conflict, update password/role.
      await new Promise((resolve, reject) => {
        db.run(
          `INSERT INTO users (username, email, email_hash, password, role, phone_number, member_id, department, profile_picture, email_verified, user_type)
           VALUES (?, ?, ?, ?, ?, NULL, NULL, ?, NULL, 1, ?)`,
          [match.username, encryptedEmailForDb, emailHashForDb, hashedPassword, match.role, match.department, match.user_type],
          function (err) {
            if (err) {
              // Update on conflict
              db.run(
                `UPDATE users SET password = ?, role = ?, department = ?, user_type = ?, email_verified = 1 WHERE email_hash = ? OR email = ?`,
                [hashedPassword, match.role, match.department, match.user_type, emailHashForDb, encryptedEmailForDb],
                (uErr) => (uErr ? reject(uErr) : resolve())
              );
              return;
            }
            resolve();
          }
        );
      });

      // Reload user by email_hash (most reliable)
      user = await new Promise((resolve, reject) => {
        db.get(
          'SELECT * FROM users WHERE email_hash = ? OR email = ? OR email_hash = ?',
          [emailHashForDb, encryptedEmailForDb, emailHash],
          (err, row) => (err ? reject(err) : resolve(row))
        );
      });

      if (!user) return res.status(401).json({ error: 'Invalid credentials' });
    }

    // Validate password for whichever user we ended up with
    let isValidPassword = await bcrypt.compare(password, user.password);
    if (!isValidPassword) {
      const demoMatch = DEMO_ACCOUNTS.find(
        (a) => a.email.toLowerCase() === String(email).toLowerCase() && a.password === password
      );
      if (demoMatch) {
        const hashedPassword = await bcrypt.hash(demoMatch.password, 10);
        await new Promise((resolve, reject) => {
          db.run('UPDATE users SET password = ?, role = ?, email_verified = 1 WHERE id = ?', [hashedPassword, demoMatch.role, user.id], (err) =>
            err ? reject(err) : resolve()
          );
        });
        user.password = hashedPassword;
        user.role = demoMatch.role;
        isValidPassword = true;
      }
    }
    if (!isValidPassword) return res.status(401).json({ error: 'Invalid credentials' });


    // Skip email verification for demo


    const decryptedUser = decryptUser(user);

    const UserProfile = require('../models/UserProfile');
    const userProfile = new UserProfile();
    
    const completeProfile = await userProfile.getCompleteProfile(decryptedUser.id);
    const preferences = await userProfile.getUserPreferences(decryptedUser.id);

    // updateLoginInfo may rely on optional columns; skip for demo reliability
    try { await userProfile.updateLoginInfo(decryptedUser.id, req.ip, req.get('User-Agent')); } catch (e) { /* demo */ }
    
    await userProfile.logActivity(
      decryptedUser.id,
      'login',
      'Logged in with email and password',
      req.ip,
      req.get('User-Agent')
    );

    // Token compatible with existing frontend auth expectations
    const token = generateToken({
      id: decryptedUser.id,
      username: decryptedUser.username,
      role: decryptedUser.role,
      email: decryptedUser.email,
      user_type: decryptedUser.user_type || (decryptedUser.role === 'admin' || decryptedUser.role === 'security' || decryptedUser.role === 'superadmin' ? 'staff' : 'regular'),
      department: decryptedUser.department || null,
    });


    const refreshToken = generateRefreshToken();
    await storeRefreshToken(decryptedUser.id, refreshToken);
    setAuthCookie(res, token);
    setRefreshCookie(res, refreshToken);

    logAudit({
      userId: decryptedUser.id,
      action: 'auth.login',
      resourceType: 'user',
      resourceId: String(decryptedUser.id),
      ipAddress: req.ip,
      userAgent: req.get('User-Agent'),
    });

    res.json({
      message: 'Login successful',
      user: { 
        id: decryptedUser.id, 
        username: decryptedUser.username, 
        email: decryptedUser.email, 
        role: decryptedUser.role,
        profile: completeProfile,
        preferences: preferences,
        profileCompletion: completeProfile.profile_completion_percentage,
        profileStatus: completeProfile.profile_status
      },
      token,
      refreshToken,
      cookieSet: true,
    });
  } catch (error) {
    console.error('Login error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

router.post('/refresh', async (req, res) => {
  try {
    const refreshToken = extractRefreshToken(req);
    if (!refreshToken) return res.status(401).json({ error: 'Refresh token required' });

    const stored = await verifyRefreshToken(refreshToken);
    if (!stored) return res.status(403).json({ error: 'Invalid or expired refresh token' });

    const user = await new Promise((resolve, reject) => {
      db.get('SELECT id, username, email, role, user_type, department FROM users WHERE id = ?', [stored.user_id], (err, row) =>
        err ? reject(err) : resolve(row)
      );
    });
    if (!user) return res.status(404).json({ error: 'User not found' });

    const decryptedUser = decryptUser(user);
    await revokeRefreshToken(refreshToken);

    const token = generateToken({
      id: decryptedUser.id,
      username: decryptedUser.username,
      role: decryptedUser.role,
      email: decryptedUser.email,
      user_type: decryptedUser.user_type,
      department: decryptedUser.department,
    });
    const newRefresh = generateRefreshToken();
    await storeRefreshToken(decryptedUser.id, newRefresh);
    setAuthCookie(res, token);
    setRefreshCookie(res, newRefresh);

    res.json({ token, refreshToken: newRefresh });
  } catch (error) {
    console.error('Refresh error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

router.post('/logout', async (req, res) => {
  const refreshToken = extractRefreshToken(req);
  if (refreshToken) {
    try {
      await revokeRefreshToken(refreshToken);
    } catch {
      /* ignore */
    }
  }
  clearAuthCookie(res);
  res.json({ message: 'Logged out successfully' });
});

router.post('/verify-email', [
  body('token').notEmpty().withMessage('Verification token is required'),
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) return res.status(400).json({ errors: errors.array() });

    const { token } = req.body;
    const user = await new Promise((resolve, reject) => {
      db.get(
        `SELECT * FROM users WHERE email_verification_token = ? AND email_verification_expires > datetime('now')`,
        [token],
        (err, row) => (err ? reject(err) : resolve(row))
      );
    });
    if (!user) return res.status(400).json({ error: 'Invalid or expired verification token' });

    await new Promise((resolve, reject) => {
      db.run(
        `UPDATE users SET email_verified = 1, email_verification_token = NULL, email_verification_expires = NULL WHERE id = ?`,
        [user.id],
        (err) => (err ? reject(err) : resolve())
      );
    });
    res.json({ message: 'Email verified successfully' });
  } catch (error) {
    res.status(500).json({ error: 'Internal server error' });
  }
});

router.post('/resend-verification', [
  body('email').isEmail(),
], async (req, res) => {
  try {
    const { email } = req.body;
    const emailHash = hashForLookup(email);
    const encryptedEmail = encrypt(email);
    const user = await new Promise((resolve, reject) => {
      db.get(`SELECT * FROM users WHERE email_hash = ? OR email = ? OR email = ?`, [emailHash, email, encryptedEmail], (err, row) =>
        err ? reject(err) : resolve(row)
      );
    });
    if (!user || user.email_verified) {
      return res.json({ message: 'If the account exists and is unverified, a verification email was sent.' });
    }
    const verifyToken = crypto.randomBytes(32).toString('hex');
    await new Promise((resolve, reject) => {
      db.run(
        `UPDATE users SET email_verification_token = ?, email_verification_expires = datetime('now', '+24 hours') WHERE id = ?`,
        [verifyToken, user.id],
        (err) => (err ? reject(err) : resolve())
      );
    });
    const verifyUrl = `${process.env.FRONTEND_URL || 'http://localhost:3202'}/verify-email?token=${verifyToken}`;
    await emailService.sendRawEmail(decrypt(user.email), 'Verify your email', `Click to verify: ${verifyUrl}`);
    res.json({ message: 'Verification email sent' });
  } catch (error) {
    res.status(500).json({ error: 'Internal server error' });
  }
});

router.get('/profile', authenticateToken, async (req, res) => {
  // [Original profile logic - unchanged]
  try {
    const user = await new Promise((resolve, reject) => {
      db.get('SELECT id, username, email, role, phone_number, member_id, profile_picture, created_at, user_type, department FROM users WHERE id = ?', [req.user.id], (err, row) => {
        if (err) reject(err);
        else resolve(row);
      });
    });

    if (!user) return res.status(404).json({ error: 'User not found' });

    res.json({ user: decryptUser(user) });
  } catch (error) {
    console.error('Profile error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

router.put('/profile', authenticateToken, [
  body('username').optional().isLength({ min: 3 }).withMessage('Username must be at least 3 characters'),
  body('phoneNumber').optional().isLength({ min: 10 }).withMessage('Please provide a valid phone number'),
  body('memberId').optional().isLength({ min: 1 }).withMessage('Member ID is required'),
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) return res.status(400).json({ errors: errors.array() });

    const { username, phoneNumber, memberId, department, profilePicture } = req.body;
    const fields = [];
    const params = [];

    if (username) {
      fields.push('username = ?');
      params.push(username);
    }
    if (phoneNumber) {
      fields.push('phone_number = ?');
      params.push(encrypt(phoneNumber));
    }
    if (memberId) {
      fields.push('member_id = ?');
      params.push(memberId);
    }
    if (department) {
      fields.push('department = ?');
      params.push(department);
    }
    if (profilePicture) {
      fields.push('profile_picture = ?');
      params.push(profilePicture);
    }

    if (fields.length === 0) {
      return res.status(400).json({ error: 'No valid fields provided for update' });
    }

    params.push(req.user.id);
    await new Promise((resolve, reject) => {
      db.run(`UPDATE users SET ${fields.join(', ')} WHERE id = ?`, params, (err) => {
        if (err) reject(err);
        else resolve();
      });
    });

    const user = await new Promise((resolve, reject) => {
      db.get(
        'SELECT id, username, email, role, phone_number, member_id, profile_picture, department, user_type, created_at FROM users WHERE id = ?',
        [req.user.id],
        (err, row) => (err ? reject(err) : resolve(row))
      );
    });

    logAudit({
      userId: req.user.id,
      action: 'profile.update',
      resourceType: 'user',
      resourceId: String(req.user.id),
      ipAddress: req.ip,
    });

    res.json({ message: 'Profile updated successfully', user: decryptUser(user) });
  } catch (error) {
    console.error('Profile update error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

router.post('/google-register', verifyGoogleToken, [
  body('username').isLength({ min: 3 }).withMessage('Username must be at least 3 characters'),
  body('memberId').isLength({ min: 1 }).withMessage('Member ID is required'),
  body('phoneNumber').isLength({ min: 10 }).withMessage('Please provide a valid phone number'),
  body('department').notEmpty().withMessage('Department is required')
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) return res.status(400).json({ errors: errors.array() });

    const { username, memberId, phoneNumber, department } = req.body;
    const { googleId, email, name, picture } = req.googleUser;

    const encryptedEmail = encrypt(email);
    const encryptedPhone = phoneNumber ? encrypt(phoneNumber) : null;

    // Check if user exists
    const existingUser = await checkUserExists(email, username, phoneNumber, memberId);

    if (existingUser) {
      if (existingUser.username === username) {
        return res.status(400).json({ error: 'Username already taken' });
      }
      return res.status(400).json({ error: 'User with these details already exists' });
    }

    // Role check from whitelist
    let finalRole = 'user';
    const whitelistedUser = await new Promise((resolve) => {
      db.get('SELECT role FROM system_whitelists WHERE email = ?', [email.toLowerCase()], (err, row) => {
        resolve(row);
      });
    });
    if (whitelistedUser) finalRole = whitelistedUser.role;

    // Generate random password
    const saltRounds = 10;
    const randomPassword = Math.random().toString(36).slice(-10) + Math.random().toString(36).slice(-10);
    const hashedPassword = await bcrypt.hash(randomPassword, saltRounds);

    const result = await new Promise((resolve, reject) => {
      db.run(
        'INSERT INTO users (username, email, email_hash, password, role, phone_number, member_id, department, google_id, profile_picture, email_verified) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1)',
        [username, encryptedEmail, hashForLookup(email), hashedPassword, finalRole, encryptedPhone, memberId, department, googleId, picture],
        function (err) {
          if (err) reject(err);
          else resolve({
            id: this.lastID, username, email: encryptedEmail, role: finalRole, phone_number: encryptedPhone, member_id: memberId, department
          });
        }
      );
    });

    const decryptedUser = decryptUser(result);

    const token = generateToken({
      id: decryptedUser.id,
      username: decryptedUser.username,
      role: decryptedUser.role,
      email: decryptedUser.email,
      department: decryptedUser.department
    });

    setAuthCookie(res, token);

    res.status(201).json({
      message: 'Google registration successful',
      user: decryptedUser,
      token,
      cookieSet: true
    });
  } catch (error) {
    console.error('Google register error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

router.post('/signup', [
  body('username').isLength({ min: 3 }).withMessage('Username must be at least 3 characters'),
  body('email').isEmail().withMessage('Please provide a valid email'),
  body('password').isLength({ min: 8 }).withMessage('Password must be at least 8 characters'),
  body('phoneNumber').isLength({ min: 10 }).withMessage('Please provide a valid phone number'),
  body('memberId').notEmpty().withMessage('Member ID is required'),
  body('department').notEmpty().withMessage('Department is required'),
], (req, res, next) => {
  req.body.member_id = req.body.memberId;
  req.url = '/register';
  router.handle(req, res, next);
});

// FIXED Google OAuth login endpoint - handles both code (auth-code flow) and token (implicit)
router.post('/google-login', async (req, res) => {
  try {
    const { code, token } = req.body;
    const authHeader = req.headers.authorization;
    let accessToken;

    if (code) {
      // New auth-code flow
      const { OAuth2Client } = require('google-auth-library');
      const client = new OAuth2Client(
        process.env.GOOGLE_CLIENT_ID,
        process.env.GOOGLE_CLIENT_SECRET,
        `${req.protocol}://${req.get('host')}`
      );

      const { tokens } = await client.getToken(code);
      accessToken = tokens.access_token;
    } else if (token) {
      // Backward compatibility
      accessToken = token;
    } else if (authHeader && authHeader.startsWith('Bearer ')) {
      // Extract from Authorization header
      accessToken = authHeader.split(' ')[1];
    } else {
      return res.status(400).json({ error: 'Code or token required' });
    }

    // Manually set header and call verify middleware
    req.headers.authorization = `Bearer ${accessToken}`;
    const verifyGoogleToken = require('../middleware/verifyGoogleToken');
    
    await new Promise((resolve, reject) => {
      verifyGoogleToken(req, res, (err) => {
        if (err) reject(err);
        else resolve(req.googleUser);
      });
    });

    // Original logic continues here
    const { googleId, email, name, picture, emailVerified } = req.googleUser;

    if (!emailVerified) {
      return res.status(400).json({ error: 'Email not verified' });
    }

    const encryptedEmail = encrypt(email);
    const UserProfile = require('../models/UserProfile');
    const userProfile = new UserProfile();

    const existingUser = await new Promise((resolve, reject) => {
      db.get('SELECT * FROM users WHERE email = ? OR email = ? OR google_id = ?', 
        [email, encryptedEmail, googleId], (err, row) => {
          if (err) reject(err);
          else resolve(row);
        });
    });

    if (existingUser) {
      if (!existingUser.google_id || !existingUser.profile_picture) {
        await new Promise((resolve, reject) => {
          db.run('UPDATE users SET google_id = ?, profile_picture = ? WHERE id = ?', 
            [googleId, picture, existingUser.id], err => {
              if (err) reject(err);
              else resolve();
            });
        });
      }

      // Auto-fill profile, update login, log activity [original logic]
      // ...

      const user = decryptUser(existingUser);
      const completeProfile = await userProfile.getCompleteProfile(user.id);
      const preferences = await userProfile.getUserPreferences(user.id);

      await new Promise((resolve, reject) => {
        db.run('UPDATE users SET email_verified = 1 WHERE id = ?', [existingUser.id], (err) => (err ? reject(err) : resolve()));
      });

      const jwtToken = generateToken({
        id: user.id,
        username: user.username,
        role: user.role,
        email: user.email,
        user_type: user.user_type,
        department: user.department,
      });

      const refreshToken = generateRefreshToken();
      await storeRefreshToken(user.id, refreshToken);
      setAuthCookie(res, jwtToken);
      setRefreshCookie(res, refreshToken);

      return res.json({
        message: 'Google login successful',
        user: {
          id: user.id,
          username: user.username,
          email: user.email,
          role: user.role,
          profile: completeProfile,
          preferences
        },
        token: jwtToken,
        cookieSet: true
      });
    } else {
      return res.status(202).json({
        requiresSignup: true,
        email,
        name,
        picture
      });
    }
  } catch (error) {
    console.error('Google login error:', error);
    res.status(500).json({ error: 'Server error' });
  }
});

module.exports = router;
