const express = require('express');
const { body, param, query, validationResult } = require('express-validator');
const db = require('../database');
const {
  authenticateToken,
  authorizeRole,
} = require('../middleware/auth');
const { userCanAccessTicket, userOwnsVehicle } = require('../services/ticketService');
const { getSlaStatus, setSlaForTicket } = require('../services/slaService');
const { logAudit } = require('../services/auditLogger');
const { enqueue } = require('../services/notificationQueue');
const { getIo } = require('../services/socketService');
const redisClient = require('../utils/redis');

const router = express.Router();

const validTransitions = {
  OPEN: ['ACKNOWLEDGED', 'IN_PROGRESS', 'ESCALATED'],
  ACKNOWLEDGED: ['IN_PROGRESS', 'RESOLVED', 'ESCALATED'],
  IN_PROGRESS: ['RESOLVED', 'ESCALATED'],
  RESOLVED: ['CLOSED'],
  ESCALATED: ['IN_PROGRESS', 'CLOSED'],
  CLOSED: [],
  VERIFIED: [],
};

function canTransition(current, next) {
  return validTransitions[current]?.includes(next);
}

const handleValidation = (req, res, next) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) return res.status(400).json({ errors: errors.array() });
  next();
};

function getTicketWithVehicle(ticketId) {
  return new Promise((resolve, reject) => {
    db.get(
      `SELECT t.*, v.vehicle_number, v.owner_name, v.email, v.phone_number, v.department, v.user_type
       FROM tickets t JOIN vehicles v ON v.id = t.vehicle_id WHERE t.id = ?`,
      [ticketId],
      (err, row) => (err ? reject(err) : resolve(row))
    );
  });
}

function syncViolationStatus(ticketId, status) {
  db.run(`UPDATE violation_logs SET ticket_status = ? WHERE ticket_id = ?`, [status, ticketId]);
}

// List tickets (faculty see own, security/admin see all)
router.get(
  '/',
  authenticateToken,
  query('status').optional().isString(),
  query('limit').optional().isInt({ min: 1, max: 100 }),
  query('offset').optional().isInt({ min: 0 }),
  handleValidation,
  async (req, res) => {
    try {
      const { status, limit = 50, offset = 0 } = req.query;
      const isPrivileged = ['admin', 'superadmin', 'security'].includes(req.user.role);
      let sql = `
        SELECT t.*, v.vehicle_number, v.owner_name, v.email, v.department,
               vvc.violation_count, ts.response_deadline, ts.resolution_deadline
        FROM tickets t
        JOIN vehicles v ON v.id = t.vehicle_id
        LEFT JOIN vehicle_violation_counts vvc ON vvc.vehicle_id = t.vehicle_id
        LEFT JOIN ticket_sla ts ON ts.ticket_id = t.id
      `;
      const params = [];
      const conditions = [];

      if (!isPrivileged) {
        conditions.push('LOWER(v.email) = LOWER(?)');
        params.push(req.user.email);
      }
      if (status) {
        conditions.push('t.status = ?');
        params.push(status);
      }
      if (conditions.length) sql += ` WHERE ${conditions.join(' AND ')}`;
      sql += ` ORDER BY t.created_at DESC LIMIT ? OFFSET ?`;
      params.push(parseInt(limit, 10), parseInt(offset, 10));

      db.all(sql, params, (err, rows) => {
        if (err) return res.status(500).json({ error: 'Failed to fetch tickets' });
        const enriched = (rows || []).map((t) => ({
          ...t,
          sla: getSlaStatus({ status: t.status, sla: t }),
          repeat_offender: (t.violation_count || 0) >= 3,
        }));
        res.json({ tickets: enriched, pagination: { limit: parseInt(limit, 10), offset: parseInt(offset, 10) } });
      });
    } catch (e) {
      res.status(500).json({ error: 'Server error' });
    }
  }
);

router.post(
  '/',
  authenticateToken,
  authorizeRole(['security', 'admin', 'superadmin']),
  body('vehicle_id').isInt(),
  handleValidation,
  async (req, res) => {
    const { vehicle_id, location, image_url, description, issue_type } = req.body;
    const createdBy = req.user.id;
    db.run(
      `INSERT INTO tickets (vehicle_id, security_user_id, location, image_url, description, issue_type) VALUES (?,?,?,?,?,?)`,
      [vehicle_id, createdBy, location, image_url, description, issue_type || 'WRONG_PARKING'],
      async function (err) {
        if (err) return res.status(500).json({ error: 'Failed to create ticket' });
        const ticketId = this.lastID;
        db.run(`INSERT INTO ticket_transitions (ticket_id, from_status, to_status, performed_by) VALUES (?,?,?,?)`, [
          ticketId,
          null,
          'OPEN',
          createdBy,
        ]);
        await setSlaForTicket(ticketId);
        logAudit({ userId: createdBy, action: 'ticket.create', resourceType: 'ticket', resourceId: String(ticketId), ipAddress: req.ip });
        
        try {
          getIo().emit('new_ticket', { id: ticketId, vehicle_id, status: 'OPEN' });
        } catch (err) {
          console.error('Socket emit error:', err);
        }

        redisClient.del('analytics:overview').catch(console.error);

        res.status(201).json({ ticket: { id: ticketId, vehicle_id, status: 'OPEN' } });
      }
    );
  }
);

router.get('/:id', authenticateToken, param('id').isInt(), handleValidation, async (req, res) => {
  const ticket = await getTicketWithVehicle(req.params.id);
  if (!ticket) return res.status(404).json({ error: 'Ticket not found' });
  if (!userCanAccessTicket(req.user, ticket, ticket)) {
    return res.status(403).json({ error: 'Access denied' });
  }

  db.all(`SELECT * FROM ticket_transitions WHERE ticket_id = ? ORDER BY performed_at ASC`, [ticket.id], (err, transitions) => {
    if (err) return res.status(500).json({ error: 'DB error' });
    db.all(`SELECT * FROM ticket_responses WHERE ticket_id = ? ORDER BY created_at ASC`, [ticket.id], (err2, responses) => {
      if (err2) return res.status(500).json({ error: 'DB error' });
      res.json({
        ticket: { ...ticket, sla: getSlaStatus({ status: ticket.status, sla: ticket }) },
        transitions,
        responses,
      });
    });
  });
});

router.patch(
  '/:id/status',
  authenticateToken,
  authorizeRole(['security', 'admin', 'superadmin']),
  param('id').isInt(),
  body('status').isIn(['OPEN', 'ACKNOWLEDGED', 'IN_PROGRESS', 'RESOLVED', 'ESCALATED', 'CLOSED']),
  handleValidation,
  async (req, res) => {
    const ticketId = req.params.id;
    const { status } = req.body;
    db.get('SELECT status FROM tickets WHERE id = ?', [ticketId], (err, row) => {
      if (err) return res.status(500).json({ error: 'DB error' });
      if (!row) return res.status(404).json({ error: 'Ticket not found' });
      if (!canTransition(row.status, status)) {
        return res.status(400).json({ error: `Invalid transition from ${row.status} to ${status}` });
      }
      db.run('UPDATE tickets SET status = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?', [status, ticketId], function (err2) {
        if (err2) return res.status(500).json({ error: 'Update failed' });
        db.run(`INSERT INTO ticket_transitions (ticket_id, from_status, to_status, performed_by) VALUES (?,?,?,?)`, [
          ticketId,
          row.status,
          status,
          req.user.id,
        ]);
        syncViolationStatus(ticketId, status);
        logAudit({ userId: req.user.id, action: 'ticket.status', resourceType: 'ticket', resourceId: ticketId, details: { status } });
        
        try {
          getIo().emit('ticket_updated', { id: ticketId, status });
        } catch (err) {
          console.error('Socket emit error:', err);
        }

        redisClient.del('analytics:overview').catch(console.error);

        res.json({ message: 'Status updated', status });
      });
    });
  }
);

router.post(
  '/:id/acknowledge',
  authenticateToken,
  param('id').isInt(),
  body('response_type').isIn(['MOVING_NOW', 'NEED_MORE_TIME', 'NOT_MY_VEHICLE']),
  handleValidation,
  async (req, res) => {
    const ticketId = req.params.id;
    const ticket = await getTicketWithVehicle(ticketId);
    if (!ticket) return res.status(404).json({ error: 'Ticket not found' });
    if (!userOwnsVehicle(req.user, ticket)) return res.status(403).json({ error: 'You do not own this vehicle' });

    if (!['OPEN', 'ESCALATED'].includes(ticket.status)) {
      return res.status(400).json({ error: 'Ticket cannot be acknowledged from its current status' });
    }

    const { response_type, comment } = req.body;
    db.run(
      `INSERT INTO ticket_responses (ticket_id, user_id, response_type, comment) VALUES (?,?,?,?)`,
      [ticketId, req.user.id, response_type, comment || null],
      function (err) {
        if (err) return res.status(500).json({ error: 'Failed to save response' });
        db.run(`UPDATE tickets SET status = 'ACKNOWLEDGED', updated_at = CURRENT_TIMESTAMP WHERE id = ?`, [ticketId]);
        db.run(`INSERT INTO ticket_transitions (ticket_id, from_status, to_status, performed_by) VALUES (?, ?, 'ACKNOWLEDGED', ?)`, [
          ticketId,
          ticket.status,
          req.user.id,
        ]);
        syncViolationStatus(ticketId, 'ACKNOWLEDGED');
        
        try {
          getIo().emit('ticket_updated', { id: ticketId, status: 'ACKNOWLEDGED' });
        } catch (err) {
          console.error('Socket emit error:', err);
        }

        redisClient.del('analytics:overview').catch(console.error);

        res.status(201).json({ message: 'Ticket acknowledged', id: this.lastID });
      }
    );
  }
);

router.get('/:id/messages', authenticateToken, param('id').isInt(), handleValidation, async (req, res) => {
  const ticket = await getTicketWithVehicle(req.params.id);
  if (!ticket) return res.status(404).json({ error: 'Ticket not found' });
  if (!userCanAccessTicket(req.user, ticket, ticket)) return res.status(403).json({ error: 'Access denied' });

  db.all(
    `SELECT tm.*, u.username as sender_name, u.role as sender_role
     FROM ticket_messages tm JOIN users u ON u.id = tm.sender_id
     WHERE tm.ticket_id = ? ORDER BY tm.created_at ASC`,
    [ticket.id],
    (err, msgs) => {
      if (err) return res.status(500).json({ error: 'DB error' });
      res.json({ messages: msgs });
    }
  );
});

router.post(
  '/:id/messages',
  authenticateToken,
  param('id').isInt(),
  body('message').isLength({ min: 1, max: 2000 }).trim(),
  handleValidation,
  async (req, res) => {
    const ticket = await getTicketWithVehicle(req.params.id);
    if (!ticket) return res.status(404).json({ error: 'Ticket not found' });
    if (!userCanAccessTicket(req.user, ticket, ticket)) return res.status(403).json({ error: 'Access denied' });

    const { message } = req.body;
    db.run(
      `INSERT INTO ticket_messages (ticket_id, sender_id, message) VALUES (?,?,?)`,
      [ticket.id, req.user.id, message],
      async function (err) {
        if (err) return res.status(500).json({ error: 'Failed to send message' });
        const recipientPhone = req.user.role === 'user' ? null : ticket.phone_number;
        if (recipientPhone) {
          await enqueue({
            ticketId: ticket.id,
            channel: 'whatsapp_text',
            recipient: recipientPhone,
            payload: { message: `New message on ticket #${ticket.id}: ${message}` },
          });
        }
        res.status(201).json({ id: this.lastID, message, created_at: new Date().toISOString() });
      }
    );
  }
);

router.post('/:id/messages/read', authenticateToken, param('id').isInt(), handleValidation, async (req, res) => {
  const ticket = await getTicketWithVehicle(req.params.id);
  if (!ticket) return res.status(404).json({ error: 'Ticket not found' });
  if (!userCanAccessTicket(req.user, ticket, ticket)) return res.status(403).json({ error: 'Access denied' });

  db.run(
    `UPDATE ticket_messages SET read_at = CURRENT_TIMESTAMP
     WHERE ticket_id = ? AND sender_id != ? AND read_at IS NULL`,
    [ticket.id, req.user.id],
    function (err) {
      if (err) return res.status(500).json({ error: 'Failed to mark read' });
      res.json({ marked: this.changes });
    }
  );
});

module.exports = router;
