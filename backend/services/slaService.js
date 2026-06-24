const db = require('../database');
const { enqueue } = require('./notificationQueue');

const RESPONSE_SLA_HOURS = parseInt(process.env.SLA_RESPONSE_HOURS || '2', 10);
const RESOLUTION_SLA_HOURS = parseInt(process.env.SLA_RESOLUTION_HOURS || '24', 10);
const WARNING_HOURS_BEFORE = parseInt(process.env.SLA_WARNING_HOURS || '1', 10);

function setSlaForTicket(ticketId) {
  return new Promise((resolve, reject) => {
    db.run(
      `INSERT OR REPLACE INTO ticket_sla (ticket_id, response_deadline, resolution_deadline, warning_sent, escalation_sent)
       VALUES (?, datetime('now', '+${RESPONSE_SLA_HOURS} hours'), datetime('now', '+${RESOLUTION_SLA_HOURS} hours'), 0, 0)`,
      [ticketId],
      (err) => (err ? reject(err) : resolve())
    );
  });
}

function getSlaStatus(ticket) {
  if (!ticket.sla) return { state: 'unknown' };
  const now = new Date();
  const responseDeadline = ticket.sla.response_deadline ? new Date(ticket.sla.response_deadline) : null;
  const resolutionDeadline = ticket.sla.resolution_deadline ? new Date(ticket.sla.resolution_deadline) : null;

  if (['CLOSED', 'RESOLVED', 'VERIFIED'].includes(ticket.status)) {
    return { state: 'met', responseDeadline, resolutionDeadline };
  }

  if (resolutionDeadline && now > resolutionDeadline) {
    return { state: 'breached', type: 'resolution', responseDeadline, resolutionDeadline };
  }
  if (responseDeadline && now > responseDeadline && !['ACKNOWLEDGED', 'IN_PROGRESS', 'RESOLVED', 'CLOSED'].includes(ticket.status)) {
    return { state: 'breached', type: 'response', responseDeadline, resolutionDeadline };
  }

  const warningThreshold = WARNING_HOURS_BEFORE * 60 * 60 * 1000;
  if (responseDeadline && responseDeadline - now < warningThreshold) {
    return { state: 'warning', type: 'response', responseDeadline, resolutionDeadline };
  }
  if (resolutionDeadline && resolutionDeadline - now < warningThreshold) {
    return { state: 'warning', type: 'resolution', responseDeadline, resolutionDeadline };
  }

  return { state: 'on_track', responseDeadline, resolutionDeadline };
}

async function runSlaChecks() {
  const openTickets = await new Promise((resolve, reject) => {
    db.all(
      `SELECT t.*, ts.response_deadline, ts.resolution_deadline, ts.warning_sent, ts.escalation_sent,
              v.email, v.phone_number, v.owner_name, v.vehicle_number
       FROM tickets t
       JOIN ticket_sla ts ON ts.ticket_id = t.id
       LEFT JOIN vehicles v ON v.id = t.vehicle_id
       WHERE t.status NOT IN ('CLOSED', 'RESOLVED', 'VERIFIED')`,
      [],
      (err, rows) => (err ? reject(err) : resolve(rows || []))
    );
  });

  for (const ticket of openTickets) {
    const sla = getSlaStatus({ status: ticket.status, sla: ticket });

    if (sla.state === 'warning' && !ticket.warning_sent) {
      db.run(`UPDATE ticket_sla SET warning_sent = 1 WHERE ticket_id = ?`, [ticket.id]);
      if (ticket.phone_number) {
        await enqueue({
          ticketId: ticket.id,
          channel: 'whatsapp_text',
          recipient: ticket.phone_number,
          payload: {
            message: `SLA Warning: Ticket #${ticket.id} for vehicle ${ticket.vehicle_number} requires attention before deadline.`,
          },
        });
      }
    }

    if (sla.state === 'breached' && !ticket.escalation_sent) {
      db.run(`UPDATE tickets SET status = 'ESCALATED', updated_at = CURRENT_TIMESTAMP WHERE id = ? AND status != 'ESCALATED'`, [ticket.id]);
      db.run(
        `INSERT INTO ticket_transitions (ticket_id, from_status, to_status, performed_by) VALUES (?, ?, 'ESCALATED', NULL)`,
        [ticket.id, ticket.status]
      );
      db.run(`UPDATE ticket_sla SET escalation_sent = 1 WHERE ticket_id = ?`, [ticket.id]);

      const admins = await new Promise((resolve, reject) => {
        db.all(`SELECT email FROM users WHERE role IN ('admin', 'superadmin')`, [], (err, rows) =>
          err ? reject(err) : resolve(rows || [])
        );
      });
      for (const admin of admins) {
        if (admin.email) {
          await enqueue({
            ticketId: ticket.id,
            channel: 'email',
            recipient: admin.email,
            payload: {
              type: 'violation',
              ownerName: 'Admin',
              vehicleNumber: ticket.vehicle_number,
              issueType: 'SLA_ESCALATION',
              message: `Ticket #${ticket.id} has breached SLA and was escalated.`,
            },
          });
        }
      }
    }
  }
}

function startSlaScheduler(intervalMs = 5 * 60 * 1000) {
  const tick = () => runSlaChecks().catch((e) => console.error('[sla]', e.message));
  tick();
  return setInterval(tick, intervalMs);
}

module.exports = { setSlaForTicket, getSlaStatus, runSlaChecks, startSlaScheduler };
