const bcrypt = require('bcryptjs');
const db = require('../database');
const { encrypt, hashForLookup } = require('./crypto');

const DEMO_ACCOUNTS = [
  { email: 'superadmin@demo.com', password: 'superadmin', role: 'superadmin', username: 'Super Admin', user_type: 'staff', department: 'ADMIN' },
  { email: 'admin@demo.com', password: 'admin', role: 'admin', username: 'Admin', user_type: 'staff', department: 'ADMIN' },
  { email: 'faculty@demo.com', password: 'faculty', role: 'user', username: 'Faculty', user_type: 'regular', department: 'CSE' },
  { email: 'security@demo.com', password: 'security', role: 'security', username: 'Security', user_type: 'staff', department: 'SECURITY' },
  { email: 'student@demo.com', password: 'student', role: 'user', username: 'Student', user_type: 'regular', department: 'STUDENT' },
];

const run = (sql, params = []) =>
  new Promise((resolve, reject) => {
    db.run(sql, params, function (err) {
      if (err) reject(err);
      else resolve(this);
    });
  });

const get = (sql, params = []) =>
  new Promise((resolve, reject) => {
    db.get(sql, params, (err, row) => (err ? reject(err) : resolve(row)));
  });

async function ensureDemoVehicles() {
  const demoVehicles = [
    { email: 'student@demo.com', vehicle_number: 'TS09ST0001', vehicle_type: 'bike', owner_name: 'Student', model: 'Honda Activa', color: 'Red', member_id: 'STU001', department: 'STUDENT', user_type: 'regular', phone_number: '9876543210' },
    { email: 'faculty@demo.com', vehicle_number: 'TS09FC0001', vehicle_type: 'car', owner_name: 'Faculty', model: 'Hyundai i20', color: 'White', member_id: 'FAC001', department: 'CSE', user_type: 'regular', phone_number: '9876543211' },
  ];

  for (const vehicle of demoVehicles) {
    const existing = await get('SELECT id FROM vehicles WHERE vehicle_number = ?', [vehicle.vehicle_number]);
    if (existing) continue;
    await run(
      `INSERT INTO vehicles (vehicle_type, vehicle_number, model, color, is_ev, owner_name, email, phone_number, member_id, user_type, department)
       VALUES (?, ?, ?, ?, 0, ?, ?, ?, ?, ?, ?)`,
      [vehicle.vehicle_type, vehicle.vehicle_number, vehicle.model, vehicle.color, vehicle.owner_name, vehicle.email, vehicle.phone_number, vehicle.member_id, vehicle.user_type, vehicle.department]
    );
  }
}

async function ensureDemoSlots() {
  const slots = [
    { slot_number: 'A-01', zone: 'Zone A' },
    { slot_number: 'A-02', zone: 'Zone A' },
    { slot_number: 'B-01', zone: 'Zone B' },
    { slot_number: 'B-02', zone: 'Zone B' },
  ];

  for (const slot of slots) {
    const existing = await get('SELECT id FROM parking_slots WHERE slot_number = ?', [slot.slot_number]);
    if (existing) continue;
    await run('INSERT INTO parking_slots (slot_number, zone, is_occupied) VALUES (?, ?, 0)', [slot.slot_number, slot.zone]);
  }
}

async function ensureDemoUsers() {
  for (const account of DEMO_ACCOUNTS) {
    const hashedPassword = await bcrypt.hash(account.password, 10);
    const encryptedEmail = encrypt(account.email);
    const emailHash = hashForLookup(account.email);

    const existing = await get(
      'SELECT id, username FROM users WHERE email_hash = ? OR email = ? OR email = ?',
      [emailHash, encryptedEmail, account.email]
    );

    if (existing) {
      await run(
        `UPDATE users SET username = ?, password = ?, role = ?, department = ?, user_type = ?, email_verified = 1, email = ?, email_hash = ? WHERE id = ?`,
        [account.username, hashedPassword, account.role, account.department, account.user_type, encryptedEmail, emailHash, existing.id]
      );
      continue;
    }

    try {
      await run(
        `INSERT INTO users (username, email, email_hash, password, role, phone_number, member_id, department, profile_picture, email_verified, user_type)
         VALUES (?, ?, ?, ?, ?, NULL, NULL, ?, NULL, 1, ?)`,
        [account.username, encryptedEmail, emailHash, hashedPassword, account.role, account.department, account.user_type]
      );
    } catch (err) {
      if (err.message?.includes('UNIQUE')) {
        await run(
          `UPDATE users SET password = ?, role = ?, department = ?, user_type = ?, email_verified = 1, email = ?, email_hash = ? WHERE username = ?`,
          [hashedPassword, account.role, account.department, account.user_type, encryptedEmail, emailHash, account.username]
        );
      } else {
        console.warn(`[demoUsers] Failed to seed ${account.email}:`, err.message);
      }
    }
  }
  await ensureDemoVehicles();
  await ensureDemoSlots();
  console.log('[demoUsers] Demo accounts ready');
}

module.exports = { DEMO_ACCOUNTS, ensureDemoUsers };
