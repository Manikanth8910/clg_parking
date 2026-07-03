const express = require('express');
const router = express.Router();
const db = require('../database');
const redisClient = require('../utils/redis');
const { authenticateToken, authorizeRole } = require('../middleware/auth');

router.use(authenticateToken);
router.use(authorizeRole(['admin', 'superadmin']));

// Export functionality for superadmins
router.get('/export', authorizeRole(['superadmin']), (req, res) => {
  const sql = `
    SELECT 
      t.id as TicketID,
      v.vehicle_number as VehicleNumber,
      v.vehicle_type as VehicleType,
      v.owner_name as OwnerName,
      t.issue_type as IssueType,
      t.status as Status,
      t.created_at as CreatedAt,
      t.updated_at as UpdatedAt
    FROM tickets t
    LEFT JOIN vehicles v ON t.vehicle_id = v.id
    ORDER BY t.created_at DESC
  `;

  db.all(sql, [], (err, rows) => {
    if (err) {
      console.error(err.message);
      return res.status(500).json({ error: 'Failed to generate report' });
    }

    if (!rows || rows.length === 0) {
      const headers = 'TicketID,VehicleNumber,VehicleType,OwnerName,IssueType,Status,CreatedAt,UpdatedAt';
      res.setHeader('Content-Type', 'text/csv');
      res.setHeader('Content-Disposition', 'attachment; filename=parking-report.csv');
      return res.send(headers + '\n');
    }

    // Generate CSV string manually
    const headers = Object.keys(rows[0]).join(',');
    const csvRows = rows.map(row => {
      return Object.values(row).map(val => {
        // Handle nulls and escape quotes/commas
        if (val === null || val === undefined) return '';
        const strVal = String(val);
        if (strVal.includes(',') || strVal.includes('"') || strVal.includes('\n')) {
          return `"${strVal.replace(/"/g, '""')}"`;
        }
        return strVal;
      }).join(',');
    });

    const csvData = [headers, ...csvRows].join('\n');

    res.setHeader('Content-Type', 'text/csv');
    res.setHeader('Content-Disposition', 'attachment; filename="parking-report.csv"');
    res.send(csvData);
  });
});

const getCount = (sql, params = []) =>
  new Promise((resolve, reject) => {
    db.get(sql, params, (err, row) => (err ? reject(err) : resolve(row?.count ?? row?.total ?? 0)));
  });

const getAll = (sql, params = []) =>
  new Promise((resolve, reject) => {
    db.all(sql, params, (err, rows) => (err ? reject(err) : resolve(rows || [])));
  });

router.get('/overview', async (req, res) => {
  try {
    const CACHE_KEY = 'analytics:overview';
    
    // Check if stats are in cache
    const cachedStats = await redisClient.get(CACHE_KEY);
    if (cachedStats) {
      return res.json(JSON.parse(cachedStats));
    }

    const totalViolations = await getCount('SELECT COUNT(*) as count FROM tickets');
    const openTickets = await getCount(`SELECT COUNT(*) as count FROM tickets WHERE status IN ('OPEN','ACKNOWLEDGED','IN_PROGRESS','ESCALATED')`);
    const closedTickets = await getCount(`SELECT COUNT(*) as count FROM tickets WHERE status IN ('CLOSED','RESOLVED','VERIFIED')`);
    const totalVehicles = await getCount('SELECT COUNT(*) as count FROM vehicles');
    const totalUsers = await getCount(`SELECT COUNT(*) as count FROM users WHERE role = 'user'`);
    const activeSessions = await getCount(`SELECT COUNT(*) as count FROM parking_sessions WHERE status = 'active'`);
    const totalSlots = await getCount('SELECT COUNT(*) as count FROM parking_slots');
    const totalRevenue = await getCount('SELECT COALESCE(SUM(fee), 0) as count FROM parking_sessions');

    const resolution = await new Promise((resolve, reject) => {
      db.get(
        `SELECT AVG((julianday(updated_at) - julianday(created_at)) * 24) as avg_hours
         FROM tickets WHERE status IN ('CLOSED','RESOLVED')`,
        [],
        (err, row) => (err ? reject(err) : resolve(row?.avg_hours || 0))
      );
    });

    const notificationStats = await new Promise((resolve, reject) => {
      db.get(
        `SELECT
           SUM(CASE WHEN status = 'delivered' THEN 1 ELSE 0 END) as delivered,
           COUNT(*) as total
         FROM notification_queue`,
        [],
        (err, row) => (err ? reject(err) : resolve(row))
      );
    });

    const repeatOffenders = await getCount(
      `SELECT COUNT(*) as count FROM vehicle_violation_counts WHERE violation_count >= 3`
    );

    const result = {
      total_users: totalUsers,
      total_vehicles: totalVehicles,
      active_sessions: activeSessions,
      total_slots: totalSlots,
      total_revenue: totalRevenue,
      total_violations: totalViolations,
      open_tickets: openTickets,
      closed_tickets: closedTickets,
      resolution_rate: totalViolations ? Math.round((closedTickets / totalViolations) * 100) : 0,
      avg_resolution_hours: Math.round(resolution * 10) / 10,
      repeat_offenders: repeatOffenders,
      notification_success_rate: notificationStats?.total
        ? Math.round((notificationStats.delivered / notificationStats.total) * 100)
        : 0,
    };

    // Store in cache for 5 minutes
    await redisClient.setex(CACHE_KEY, 300, JSON.stringify(result));

    res.json(result);
  } catch (err) {
    console.error('Analytics overview error:', err);
    res.status(500).json({ error: 'Failed to fetch analytics' });
  }
});

router.get('/growth', async (req, res) => {
  try {
    const rows = await getAll(
      `SELECT strftime('%Y-%m', created_at) as month, COUNT(*) as count
       FROM users WHERE role = 'user' AND created_at >= date('now', '-12 months')
       GROUP BY month ORDER BY month ASC`
    );
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch growth stats' });
  }
});

router.get('/violations-by-area', async (req, res) => {
  try {
    const rows = await getAll(
      `SELECT COALESCE(location, 'Unknown') as area, COUNT(*) as count
       FROM tickets GROUP BY area ORDER BY count DESC`
    );
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch area stats' });
  }
});

router.get('/violations-by-department', async (req, res) => {
  try {
    const rows = await getAll(
      `SELECT COALESCE(v.department, 'Unknown') as department, COUNT(*) as count
       FROM tickets t JOIN vehicles v ON v.id = t.vehicle_id
       GROUP BY department ORDER BY count DESC`
    );
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch department stats' });
  }
});

router.get('/repeat-offenders', async (req, res) => {
  try {
    const rows = await getAll(
      `SELECT v.vehicle_number, v.owner_name, v.department, vvc.violation_count, vvc.last_violation
       FROM vehicle_violation_counts vvc
       JOIN vehicles v ON v.id = vvc.vehicle_id
       WHERE vvc.violation_count >= 2
       ORDER BY vvc.violation_count DESC LIMIT 50`
    );
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch repeat offenders' });
  }
});

router.get('/monthly-trends', async (req, res) => {
  try {
    const rows = await getAll(
      `SELECT strftime('%Y-%m', created_at) as month, COUNT(*) as count
       FROM tickets WHERE created_at >= date('now', '-12 months')
       GROUP BY month ORDER BY month ASC`
    );
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch trends' });
  }
});

router.get('/sla-dashboard', async (req, res) => {
  try {
    const rows = await getAll(
      `SELECT t.id, t.status, t.vehicle_id, ts.response_deadline, ts.resolution_deadline, ts.warning_sent, ts.escalation_sent
       FROM tickets t
       JOIN ticket_sla ts ON ts.ticket_id = t.id
       WHERE t.status NOT IN ('CLOSED','RESOLVED','VERIFIED')
       ORDER BY ts.resolution_deadline ASC LIMIT 100`
    );
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch SLA dashboard' });
  }
});

module.exports = router;
