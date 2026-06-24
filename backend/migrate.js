const sqlite3 = require('sqlite3').verbose();
const path = require('path');
const db = new sqlite3.Database(path.join(__dirname, 'database.sqlite'));

db.serialize(() => {
  // 1. Migrate users table
  db.run(`
    CREATE TABLE new_users (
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
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      google_id TEXT,
      email_hash TEXT,
      email_verification_token TEXT,
      email_verification_expires DATETIME
    )
  `);

  db.run(`
    INSERT INTO new_users (id, username, email, password, role, user_type, department, phone_number, member_id, profile_picture, email_verified, phone_verified, created_at, google_id, email_hash, email_verification_token, email_verification_expires)
    SELECT id, username, email, password, role, user_type, department, phone_number, member_id, profile_picture, email_verified, phone_verified, created_at, google_id, email_hash, email_verification_token, email_verification_expires
    FROM users
  `);

  db.run('DROP TABLE users');
  db.run('ALTER TABLE new_users RENAME TO users');

  // 2. Migrate vehicles table
  db.run(`
    CREATE TABLE new_vehicles (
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
    INSERT INTO new_vehicles (id, vehicle_type, vehicle_number, model, color, is_ev, owner_name, email, phone_number, member_id, user_type, department, created_at, updated_at)
    SELECT id, vehicle_type, vehicle_number, model, color, is_ev, owner_name, email, phone_number, member_id, user_type, department, created_at, updated_at
    FROM vehicles
  `, (err) => {
    if (err) console.error("Migration error: ", err);
    else console.log("Migration successful!");
  });

  db.run('DROP TABLE vehicles');
  db.run('ALTER TABLE new_vehicles RENAME TO vehicles');
});
