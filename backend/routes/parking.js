const express = require('express');
const router = express.Router();
const ParkingSession = require('../models/ParkingSession');
const Vehicle = require('../models/Vehicle');
const { authenticateToken, authorizeRole } = require('../middleware/auth');

// --- Sessions (Entry/Exit) Management ---

// Self-service entry for vehicle owners
router.post('/sessions/self-entry', authenticateToken, async (req, res) => {
    try {
        const { vehicle_number } = req.body;
        if (!vehicle_number) {
            return res.status(400).json({ error: 'Vehicle number is required' });
        }

        const vehicle = await Vehicle.findByVehicleNumber(vehicle_number);
        if (!vehicle) {
            return res.status(404).json({ error: 'Vehicle not registered' });
        }
        if (vehicle.email !== req.user.email) {
            return res.status(403).json({ error: 'You can only check in your own vehicles' });
        }

        const existingSession = await ParkingSession.findActiveByVehicle(vehicle.id);
        if (existingSession) {
            return res.status(400).json({ error: 'Vehicle already has an active parking session' });
        }

        const session = await ParkingSession.start(vehicle.id, req.user.id);
        res.status(201).json({ message: 'Entry recorded', session });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// Self-service exit for vehicle owners
router.post('/sessions/self-exit', authenticateToken, async (req, res) => {
    try {
        const { vehicle_number } = req.body;
        if (!vehicle_number) {
            return res.status(400).json({ error: 'Vehicle number is required' });
        }

        const vehicle = await Vehicle.findByVehicleNumber(vehicle_number);
        if (!vehicle) {
            return res.status(404).json({ error: 'Vehicle not registered' });
        }
        if (vehicle.email !== req.user.email) {
            return res.status(403).json({ error: 'You can only check out your own vehicles' });
        }

        const session = await ParkingSession.findActiveByVehicleNumber(vehicle_number);
        if (!session) {
            return res.status(404).json({ error: 'No active session found for this vehicle' });
        }

        const entryTime = new Date(session.entry_time);
        const exitTime = new Date();
        const durationHours = (exitTime - entryTime) / (1000 * 60 * 60);
        const hourlyRate = 10;
        let fee = Math.round(durationHours * hourlyRate);
        if (fee < 10) fee = 10;

        const result = await ParkingSession.end(session.id, fee, req.user.id);
        res.json({ message: 'Exit recorded', fee, result });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// Entry: Start a session (staff/security/admin)
router.post('/sessions/entry', authenticateToken, authorizeRole(['admin', 'staff', 'security']), async (req, res) => {
    try {
        const { vehicle_number } = req.body;

        if (!vehicle_number) {
            return res.status(400).json({ error: 'Vehicle number is required' });
        }

        // 1. Find vehicle by number
        const vehicle = await Vehicle.findByVehicleNumber(vehicle_number);
        if (!vehicle) {
            return res.status(404).json({ error: 'Vehicle not registered' });
        }

        // 2. Check if already has an active session
        const existingSession = await ParkingSession.findActiveByVehicle(vehicle.id);
        if (existingSession) {
            return res.status(400).json({ error: 'Vehicle already has an active parking session' });
        }

        // 3. Start Session
        const session = await ParkingSession.start(vehicle.id, req.user.id);

        res.status(201).json({ message: 'Entry recorded', session });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// Exit: End a session
router.post('/sessions/exit', authenticateToken, authorizeRole(['admin', 'staff', 'security']), async (req, res) => {
    try {
        const { vehicle_number } = req.body;

        if (!vehicle_number) {
            return res.status(400).json({ error: 'Vehicle number is required' });
        }

        // 1. Find active session for this vehicle number
        const session = await ParkingSession.findActiveByVehicleNumber(vehicle_number);
        if (!session) {
            return res.status(404).json({ error: 'No active session found for this vehicle' });
        }

        // 2. Calculate Fee
        const entryTime = new Date(session.entry_time);
        const exitTime = new Date();
        const durationHours = (exitTime - entryTime) / (1000 * 60 * 60);
        const hourlyRate = 10; // Simple flat rate
        let fee = Math.round(durationHours * hourlyRate);
        if (fee < 10) fee = 10; // Minimum fee

        // 3. End Session
        const result = await ParkingSession.end(session.id, fee, req.user.id);

        res.json({ message: 'Exit recorded', fee, result });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// Get my active session (for logged in user)
router.get('/sessions/my-active', authenticateToken, async (req, res) => {
    try {
        const userEmail = req.user.email;
        // 1. Get user's vehicles
        const vehicles = await Vehicle.findAll(100, 0, userEmail);

        if (!vehicles || vehicles.length === 0) {
            return res.json(null);
        }

        // 2. Check each vehicle for active session
        for (const vehicle of vehicles) {
            const session = await ParkingSession.findActiveByVehicle(vehicle.id);
            if (session) {
                // Return full details including vehicle number for the frontend
                return res.json({
                    ...session,
                    vehicle_number: vehicle.vehicle_number
                });
            }
        }

        res.json(null);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// Get parking stats (Public)
router.get('/stats', async (req, res) => {
    try {
        const stats = await ParkingSession.getStats();
        res.json({
            total_sessions: stats.total_sessions || 0,
            active_sessions: stats.active_sessions || 0
        });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
})

module.exports = router;
