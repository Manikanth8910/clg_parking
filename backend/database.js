const sqlite3 = require('sqlite3').verbose();
const path = require('path');

const dbPath = process.env.DATABASE_PATH || path.join(__dirname, 'database.sqlite');
const db = new sqlite3.Database(dbPath);

const ignoreColumnExistsError = (err) => {
  if (err && err.message.includes('duplicate column name')) return;
  if (err) console.error('Database migration error (non-critical):', err.message);
};

const runSql = (sql) =>
  new Promise((resolve, reject) => {
    db.run(sql, (err) => (err ? reject(err) : resolve()));
  });

const createIndex = (name, sql) => {
  db.run(sql, (err) => {
    if (err && !err.message.includes('already exists')) {
      console.error(`Index ${name} error:`, err.message);
    }
  });
};

db.serialize(() => {
  db.run('PRAGMA foreign_keys = ON');

  db.run(`
    CREATE TABLE IF NOT EXISTS vehicles (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      vehicle_type TEXT NOT NULL CHECK (vehicle_type IN ('car', 'bike')),
      vehicle_number TEXT UNIQUE NOT NULL,
      model TEXT,
      color TEXT,
      is_ev BOOLEAN DEFAULT 0,
      owner_name TEXT NOT NULL,
      email TEXT NOT NULL,
      phone_number TEXT,
      member_id TEXT NOT NULL,
      user_type TEXT CHECK (user_type IN ('regular', 'staff')),
      department TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )
  `);



  db.run(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      username TEXT UNIQUE NOT NULL,
      email TEXT UNIQUE NOT NULL,
      password TEXT NOT NULL,
      role TEXT DEFAULT 'user' CHECK (role IN ('user', 'admin', 'security', 'superadmin')),
      user_type TEXT CHECK (user_type IN ('regular', 'staff')),
      department TEXT,
      phone_number TEXT,
      member_id TEXT,
      profile_picture TEXT,
      email_verified BOOLEAN DEFAULT 0,
      phone_verified BOOLEAN DEFAULT 0,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )
  `);

  db.run(`ALTER TABLE users ADD COLUMN profile_picture TEXT`, ignoreColumnExistsError);
  db.run(`ALTER TABLE users ADD COLUMN google_id TEXT`, ignoreColumnExistsError);
  db.run(`ALTER TABLE users ADD COLUMN user_type TEXT`, ignoreColumnExistsError);
  db.run(`ALTER TABLE users ADD COLUMN department TEXT`, ignoreColumnExistsError);
  db.run(`ALTER TABLE users ADD COLUMN member_id TEXT`, ignoreColumnExistsError);
  db.run(`ALTER TABLE users ADD COLUMN email_hash TEXT`, ignoreColumnExistsError);
  db.run(`ALTER TABLE users ADD COLUMN email_verification_token TEXT`, ignoreColumnExistsError);
  db.run(`ALTER TABLE users ADD COLUMN email_verification_expires DATETIME`, ignoreColumnExistsError);

  db.run(`
    CREATE TABLE IF NOT EXISTS parking_sessions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      vehicle_id INTEGER NOT NULL,
      entry_time DATETIME DEFAULT CURRENT_TIMESTAMP,
      exit_time DATETIME,
      fee DECIMAL(10, 2),
      status TEXT DEFAULT 'active' CHECK (status IN ('active', 'completed')),
      scanned_by_entry INTEGER,
      scanned_by_exit INTEGER,
      FOREIGN KEY (vehicle_id) REFERENCES vehicles(id),
      FOREIGN KEY (scanned_by_entry) REFERENCES users(id),
      FOREIGN KEY (scanned_by_exit) REFERENCES users(id)
    )
  `);

  db.run(`ALTER TABLE parking_sessions ADD COLUMN scanned_by_entry INTEGER`, ignoreColumnExistsError);
  db.run(`ALTER TABLE parking_sessions ADD COLUMN scanned_by_exit INTEGER`, ignoreColumnExistsError);

  db.run(`
    CREATE TABLE IF NOT EXISTS parking_slots (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      slot_number TEXT UNIQUE NOT NULL,
      zone TEXT,
      is_occupied BOOLEAN DEFAULT 0,
      assigned_to_vehicle_id INTEGER,
      assigned_to_user_id INTEGER,
      FOREIGN KEY (assigned_to_vehicle_id) REFERENCES vehicles(id),
      FOREIGN KEY (assigned_to_user_id) REFERENCES users(id)
    )
  `);

  db.run(`CREATE TABLE IF NOT EXISTS system_settings (
      key TEXT PRIMARY KEY,
      value TEXT,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
  )`);


  db.run(`
    CREATE TABLE IF NOT EXISTS system_whitelists (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      email TEXT UNIQUE NOT NULL,
      role TEXT NOT NULL DEFAULT 'user',
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )
  `);

  // Tickets – fixed: no nested db.run inside SQL string
  db.run(`
    CREATE TABLE IF NOT EXISTS tickets (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      vehicle_id INTEGER NOT NULL,
      security_user_id INTEGER,
      status TEXT NOT NULL DEFAULT 'OPEN' CHECK (status IN ('OPEN','ACKNOWLEDGED','IN_PROGRESS','RESOLVED','ESCALATED','CLOSED','VERIFIED')),
      issue_type TEXT,
      location TEXT,
      image_url TEXT,
      description TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (vehicle_id) REFERENCES vehicles(id),
      FOREIGN KEY (security_user_id) REFERENCES users(id)
    )
  `);

  db.run(`ALTER TABLE tickets ADD COLUMN issue_type TEXT`, ignoreColumnExistsError);

  db.run(`
    CREATE TABLE IF NOT EXISTS violation_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      ticket_id INTEGER,
      security_user_id INTEGER,
      vehicle_number TEXT NOT NULL,
      owner_name TEXT,
      phone_number TEXT,
      issue_type TEXT,
      message_sent TEXT,
      image_url TEXT,
      location TEXT,
      status TEXT DEFAULT 'queued',
      ticket_status TEXT DEFAULT 'OPEN',
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (ticket_id) REFERENCES tickets(id),
      FOREIGN KEY (security_user_id) REFERENCES users(id)
    )
  `);

  db.run(`ALTER TABLE violation_logs ADD COLUMN ticket_id INTEGER`, ignoreColumnExistsError);
  db.run(`ALTER TABLE violation_logs ADD COLUMN ticket_status TEXT DEFAULT 'OPEN'`, ignoreColumnExistsError);
  db.run(`ALTER TABLE violation_logs ADD COLUMN location TEXT`, ignoreColumnExistsError);

  db.run(`
    CREATE TABLE IF NOT EXISTS ticket_transitions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      ticket_id INTEGER NOT NULL,
      from_status TEXT,
      to_status TEXT NOT NULL,
      performed_by INTEGER,
      performed_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (ticket_id) REFERENCES tickets(id) ON DELETE CASCADE,
      FOREIGN KEY (performed_by) REFERENCES users(id)
    )
  `);

  db.run(`
    CREATE TABLE IF NOT EXISTS ticket_responses (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      ticket_id INTEGER NOT NULL,
      user_id INTEGER NOT NULL,
      response_type TEXT NOT NULL CHECK (response_type IN ('MOVING_NOW','NEED_MORE_TIME','NOT_MY_VEHICLE')),
      comment TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (ticket_id) REFERENCES tickets(id) ON DELETE CASCADE,
      FOREIGN KEY (user_id) REFERENCES users(id)
    )
  `);

  db.run(`
    CREATE TABLE IF NOT EXISTS ticket_messages (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      ticket_id INTEGER NOT NULL,
      sender_id INTEGER NOT NULL,
      message TEXT NOT NULL,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      read_at DATETIME,
      FOREIGN KEY (ticket_id) REFERENCES tickets(id) ON DELETE CASCADE,
      FOREIGN KEY (sender_id) REFERENCES users(id)
    )
  `);

  db.run(`
    CREATE TABLE IF NOT EXISTS ticket_sla (
      ticket_id INTEGER PRIMARY KEY,
      response_deadline DATETIME,
      resolution_deadline DATETIME,
      warning_sent INTEGER DEFAULT 0,
      escalation_sent INTEGER DEFAULT 0,
      FOREIGN KEY (ticket_id) REFERENCES tickets(id) ON DELETE CASCADE
    )
  `);

  db.run(`ALTER TABLE ticket_sla ADD COLUMN warning_sent INTEGER DEFAULT 0`, ignoreColumnExistsError);
  db.run(`ALTER TABLE ticket_sla ADD COLUMN escalation_sent INTEGER DEFAULT 0`, ignoreColumnExistsError);

  db.run(`
    CREATE TABLE IF NOT EXISTS vehicle_violation_counts (
      vehicle_id INTEGER PRIMARY KEY,
      violation_count INTEGER DEFAULT 0,
      last_violation DATETIME,
      FOREIGN KEY (vehicle_id) REFERENCES vehicles(id) ON DELETE CASCADE
    )
  `);

  db.run(`
    CREATE TABLE IF NOT EXISTS refresh_tokens (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      token_hash TEXT NOT NULL UNIQUE,
      expires_at DATETIME NOT NULL,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      revoked INTEGER DEFAULT 0,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    )
  `);

  db.run(`
    CREATE TABLE IF NOT EXISTS notification_queue (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      ticket_id INTEGER,
      channel TEXT NOT NULL,
      recipient TEXT NOT NULL,
      payload TEXT,
      status TEXT DEFAULT 'pending' CHECK (status IN ('pending', 'delivered', 'failed')),
      attempts INTEGER DEFAULT 0,
      max_attempts INTEGER DEFAULT 3,
      last_error TEXT,
      scheduled_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      delivered_at DATETIME,
      FOREIGN KEY (ticket_id) REFERENCES tickets(id) ON DELETE SET NULL
    )
  `);

  db.run(`
    CREATE TABLE IF NOT EXISTS audit_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER,
      action TEXT NOT NULL,
      resource_type TEXT,
      resource_id TEXT,
      ip_address TEXT,
      user_agent TEXT,
      details TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL
    )
  `);

  createIndex('idx_vehicles_number', 'CREATE INDEX IF NOT EXISTS idx_vehicles_number ON vehicles(vehicle_number)');
  createIndex('idx_vehicles_email', 'CREATE INDEX IF NOT EXISTS idx_vehicles_email ON vehicles(email)');
  createIndex('idx_users_email_hash', 'CREATE INDEX IF NOT EXISTS idx_users_email_hash ON users(email_hash)');
  createIndex('idx_tickets_status', 'CREATE INDEX IF NOT EXISTS idx_tickets_status ON tickets(status)');
  createIndex('idx_tickets_vehicle', 'CREATE INDEX IF NOT EXISTS idx_tickets_vehicle ON tickets(vehicle_id)');
  createIndex('idx_violation_logs_ticket', 'CREATE INDEX IF NOT EXISTS idx_violation_logs_ticket ON violation_logs(ticket_id)');
  createIndex('idx_ticket_messages_ticket', 'CREATE INDEX IF NOT EXISTS idx_ticket_messages_ticket ON ticket_messages(ticket_id)');
  createIndex('idx_notification_queue_status', 'CREATE INDEX IF NOT EXISTS idx_notification_queue_status ON notification_queue(status, scheduled_at)');
  createIndex('idx_audit_logs_created', 'CREATE INDEX IF NOT EXISTS idx_audit_logs_created ON audit_logs(created_at)');
  createIndex('idx_parking_sessions_status', 'CREATE INDEX IF NOT EXISTS idx_parking_sessions_status ON parking_sessions(status)');
  createIndex('idx_refresh_tokens_hash', 'CREATE INDEX IF NOT EXISTS idx_refresh_tokens_hash ON refresh_tokens(token_hash)');

  console.log('Database tables initialized successfully');
});

module.exports = db;
