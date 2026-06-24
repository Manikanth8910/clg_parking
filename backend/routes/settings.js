const express = require('express');
const router = express.Router();
const db = require('../database');
const { authenticateToken, authorizeRole } = require('../middleware/auth');

// Get all system settings
router.get('/', authenticateToken, (req, res) => {
    db.all('SELECT * FROM system_settings', (err, rows) => {
        if (err) {
            return res.status(500).json({ error: err.message });
        }
        // Convert to object for easier use
        const settings = {};
        rows.forEach(row => {
            settings[row.key] = row.value === 'true' ? true : row.value === 'false' ? false : row.value;
        });
        res.json(settings);
    });
});

// Update a setting
router.post('/', authenticateToken, authorizeRole('superadmin'), (req, res) => {
    const { key, value } = req.body;
    if (!key) {
        return res.status(400).json({ error: 'Key is required' });
    }

    db.run(
        'INSERT INTO system_settings (key, value, updated_at) VALUES (?, ?, CURRENT_TIMESTAMP) ON CONFLICT(key) DO UPDATE SET value = ?, updated_at = CURRENT_TIMESTAMP',
        [key, String(value), String(value)],
        function(err) {
            if (err) {
                return res.status(500).json({ error: err.message });
            }
            res.json({ message: 'Setting updated successfully', key, value });
        }
    );
});

// --- Whitelist Management ---

// Get all whitelisted emails
router.get('/whitelist', authenticateToken, authorizeRole('superadmin'), (req, res) => {
    db.all('SELECT * FROM system_whitelists ORDER BY created_at DESC', (err, rows) => {
        if (err) return res.status(500).json({ error: err.message });
        res.json(rows);
    });
});

// Add email to whitelist
router.post('/whitelist', authenticateToken, authorizeRole('superadmin'), (req, res) => {
    const { email, role } = req.body;
    if (!email || !role) return res.status(400).json({ error: 'Email and Role are required' });

    db.run(
        'INSERT INTO system_whitelists (email, role) VALUES (?, ?) ON CONFLICT(email) DO UPDATE SET role = ?',
        [email.toLowerCase(), role, role],
        function(err) {
            if (err) return res.status(500).json({ error: err.message });
            res.json({ message: 'Email whitelisted successfully', id: this.lastID });
        }
    );
});

// Remove from whitelist
router.delete('/whitelist/:id', authenticateToken, authorizeRole('superadmin'), (req, res) => {
    db.run('DELETE FROM system_whitelists WHERE id = ?', [req.params.id], function(err) {
        if (err) return res.status(500).json({ error: err.message });
        res.json({ message: 'Removed from whitelist' });
    });
});

module.exports = router;
