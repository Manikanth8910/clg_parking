const express = require('express');
const router = express.Router();
const db = require('../database');
const { authenticateToken, authorizeRole } = require('../middleware/auth');

// Apply auth to all slot routes
router.use(authenticateToken);

// GET /api/slots - Get all slots with assignment info
router.get('/', authorizeRole(['admin', 'security', 'superadmin']), async (req, res) => {
    const sql = `
        SELECT ps.*, v.vehicle_number, v.owner_name, u.username as assigned_user
        FROM parking_slots ps
        LEFT JOIN vehicles v ON ps.assigned_to_vehicle_id = v.id
        LEFT JOIN users u ON ps.assigned_to_user_id = u.id
        ORDER BY ps.slot_number ASC
    `;
    db.all(sql, [], (err, rows) => {
        if (err) {
            console.error('Error fetching slots:', err);
            return res.status(500).json({ error: 'Failed to fetch slots' });
        }
        res.json(rows);
    });
});

// POST /api/slots/assign - Assign a vehicle to a slot
router.post('/assign', authorizeRole(['admin', 'superadmin']), async (req, res) => {
    const { slot_id, vehicle_id } = req.body;

    if (!slot_id) {
        return res.status(400).json({ error: 'Slot ID is required' });
    }

    // If vehicle_id is null, it means unassign
    const sql = `UPDATE parking_slots SET assigned_to_vehicle_id = ?, is_occupied = ? WHERE id = ?`;
    const isOccupied = vehicle_id ? 1 : 0;

    db.run(sql, [vehicle_id, isOccupied, slot_id], function(err) {
        if (err) {
            console.error('Error assigning slot:', err);
            return res.status(500).json({ error: 'Failed to assign slot' });
        }
        res.json({ message: vehicle_id ? 'Slot assigned' : 'Slot unassigned', success: true });
    });
});

module.exports = router;
