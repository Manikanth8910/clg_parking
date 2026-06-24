const db = require('../database');
const { setSlaForTicket } = require('./slaService');
const { enqueue } = require('./notificationQueue');

const STATUS_MAP = {
  OPENED: 'OPEN',
  OPEN: 'OPEN',
  ACKNOWLEDGED: 'ACKNOWLEDGED',
  IN_PROGRESS: 'IN_PROGRESS',
  RESOLVED: 'RESOLVED',
  ESCALATED: 'ESCALATED',
  CLOSED: 'CLOSED',
  VERIFIED: 'CLOSED',
};

function normalizeStatus(status) {
  return STATUS_MAP[status] || status;
}

function incrementViolationCount(vehicleId) {
  return new Promise((resolve, reject) => {
    db.run(
      `INSERT INTO vehicle_violation_counts (vehicle_id, violation_count, last_violation)
       VALUES (?, 1, CURRENT_TIMESTAMP)
       ON CONFLICT(vehicle_id) DO UPDATE SET
         violation_count = violation_count + 1,
         last_violation = CURRENT_TIMESTAMP`,
      [vehicleId],
      (err) => (err ? reject(err) : resolve())
    );
  });
}

/**
 * Create one ticket per violation – unified tickets + violation_logs.
 */
async function createViolationTicket({
  vehicle,
  securityUserId,
  issueType,
  message,
  imageUrl,
  location,
  channels = {},
}) {
  const vehicleId = vehicle.id;
  const normalizedIssue = issueType || 'WRONG_PARKING';

  const ticketId = await new Promise((resolve, reject) => {
    db.run(
      `INSERT INTO tickets (vehicle_id, security_user_id, status, location, image_url, description, issue_type)
       VALUES (?, ?, 'OPEN', ?, ?, ?, ?)`,
      [vehicleId, securityUserId, location || null, imageUrl || null, message || null, normalizedIssue],
      function (err) {
        if (err) reject(err);
        else resolve(this.lastID);
      }
    );
  });

  await new Promise((resolve, reject) => {
    db.run(
      `INSERT INTO ticket_transitions (ticket_id, from_status, to_status, performed_by) VALUES (?, NULL, 'OPEN', ?)`,
      [ticketId, securityUserId],
      (err) => (err ? reject(err) : resolve())
    );
  });

  await new Promise((resolve, reject) => {
    db.run(
      `INSERT INTO violation_logs (ticket_id, security_user_id, vehicle_number, owner_name, phone_number, issue_type, message_sent, image_url, location, status, ticket_status)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'queued', 'OPEN')`,
      [
        ticketId,
        securityUserId,
        vehicle.vehicle_number,
        vehicle.owner_name,
        vehicle.phone_number,
        normalizedIssue,
        message,
        imageUrl,
        location,
      ],
      (err) => (err ? reject(err) : resolve())
    );
  });

  await setSlaForTicket(ticketId);
  await incrementViolationCount(vehicleId);

  if (channels.whatsappImage && vehicle.phone_number && imageUrl) {
    await enqueue({
      ticketId,
      channel: 'whatsapp_image',
      recipient: vehicle.phone_number,
      payload: { imageUrl, caption: message || `Violation: ${normalizedIssue}` },
    });
  } else if (channels.whatsappText && vehicle.phone_number) {
    await enqueue({
      ticketId,
      channel: 'whatsapp_text',
      recipient: vehicle.phone_number,
      payload: { message: message || `Violation alert: ${normalizedIssue}` },
    });
  }

  if (channels.email && vehicle.email) {
    await enqueue({
      ticketId,
      channel: 'email',
      recipient: vehicle.email,
      payload: {
        type: 'violation',
        ownerName: vehicle.owner_name,
        vehicleNumber: vehicle.vehicle_number,
        issueType: normalizedIssue,
        message,
        imageUrl,
      },
    });
  }

  if (channels.sms && vehicle.phone_number) {
    await enqueue({
      ticketId,
      channel: 'sms',
      recipient: vehicle.phone_number,
      payload: { message: message || `Parking violation: ${normalizedIssue}` },
    });
  }

  return ticketId;
}

function userOwnsVehicle(user, vehicle) {
  if (!vehicle || !user) return false;
  if (['admin', 'superadmin', 'security'].includes(user.role)) return true;
  const userEmail = (user.email || '').toLowerCase();
  const vehicleEmail = (vehicle.email || '').toLowerCase();
  return userEmail === vehicleEmail;
}

function userCanAccessTicket(user, ticket, vehicle) {
  if (!user || !ticket) return false;
  if (['admin', 'superadmin', 'security'].includes(user.role)) return true;
  return userOwnsVehicle(user, vehicle);
}

module.exports = {
  createViolationTicket,
  normalizeStatus,
  userOwnsVehicle,
  userCanAccessTicket,
  incrementViolationCount,
};
