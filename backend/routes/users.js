const express = require('express');
const router = express.Router();
const db = require('../database');
const { authenticateToken, authorizeRole } = require('../middleware/auth');
const { decrypt } = require('../utils/crypto');

// GET /api/users/security-members - List security members (accessible by admin, superadmin, & security)
router.get('/security-members', authenticateToken, authorizeRole(['admin', 'superadmin', 'security']), (req, res) => {
    const sql = `
        SELECT id, username, email, role, department, created_at
        FROM users
        WHERE role = 'security'
        ORDER BY username ASC
    `;
    db.all(sql, [], (err, rows) => {
        if (err) {
            console.error('Error fetching security members:', err);
            return res.status(500).json({ error: 'Failed to fetch security members', details: err.message });
        }
        const result = rows.map(u => ({
            ...u,
            email: decrypt(u.email),
        }));
        res.json(result);
    });
});

// Middleware: Only Super Admin can access these routes
router.use(authenticateToken);
router.use(authorizeRole('superadmin'));

// GET /api/users - List all users
router.get('/', (req, res) => {
    // Also selecting phone_number since we might want to show that too (decrypted)
    const sql = `
        SELECT id, username, email, role, user_type, department, created_at, profile_picture, phone_number
        FROM users
        ORDER BY created_at DESC
    `;

    db.all(sql, [], (err, rows) => {
        if (err) {
            console.error("Error fetching users:", err);
            return res.status(500).json({ error: "Failed to fetch users" });
        }

        // Decrypt sensitive fields
        const decryptedRows = rows.map(user => ({
            ...user,
            email: decrypt(user.email),
            phone_number: user.phone_number ? decrypt(user.phone_number) : null
        }));

        res.json(decryptedRows);
    });
});

// PUT /api/users/:id/role - Update user role
router.put('/:id/role', (req, res) => {
    const userId = req.params.id;
    const { role } = req.body;

    // Validate role
    const validRoles = ['user', 'admin', 'security', 'superadmin'];
    if (!validRoles.includes(role)) {
        return res.status(400).json({ error: "Invalid role specified" });
    }

    // Prevent changing own role if critical? Or allow it? 
    // Usually safer to allow, but verify if user exists first.

    const sql = `UPDATE users SET role = ? WHERE id = ?`;

    db.run(sql, [role, userId], function (err) {
        if (err) {
            console.error("Error updating user role:", err);
            return res.status(500).json({ error: "Failed to update role" });
        }

        if (this.changes === 0) {
            return res.status(404).json({ error: "User not found" });
        }

        res.json({ message: "User role updated successfully", role });
    });
});

module.exports = router;
