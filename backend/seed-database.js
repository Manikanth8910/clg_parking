// Production Database Seed Script
const sqlite3 = require('sqlite3').verbose();
const bcrypt = require('bcryptjs');
const path = require('path');
const fs = require('fs');

// Database path
const DB_PATH = process.env.DATABASE_PATH || './database.sqlite';

// Demo users with different roles
const demoUsers = [
  {
    username: 'Super Admin',
    email: 'superadmin@demo.com',
    password: 'admin123',
    role: 'superadmin',
    phoneNumber: '+919876543210',
    memberId: 'SUPER001',
    department: 'System Administration',
    profilePicture: null
  },
  {
    username: 'Admin User',
    email: 'admin@demo.com',
    password: 'admin123',
    role: 'admin',
    phoneNumber: '+919876543211',
    memberId: 'ADMIN001',
    department: 'Operations',
    profilePicture: null
  },
  {
    username: 'Security Officer',
    email: 'security@demo.com',
    password: 'admin123',
    role: 'security',
    phoneNumber: '+919876543212',
    memberId: 'SEC001',
    department: 'Security',
    profilePicture: null
  },
  {
    username: 'Faculty Member',
    email: 'faculty@demo.com',
    password: 'admin123',
    role: 'user',
    phoneNumber: '+919876543213',
    memberId: 'FAC001',
    department: 'Computer Science',
    profilePicture: null
  },
  {
    username: 'Student User',
    email: 'student@demo.com',
    password: 'admin123',
    role: 'user',
    phoneNumber: '+919876543214',
    memberId: 'STU001',
    department: 'Electronics',
    profilePicture: null
  }
];

// Sample vehicles for demo
const demoVehicles = [
  {
    userId: 1, // Super Admin
    vehicleNumber: 'TS09AB1234',
    vehicleType: 'car',
    ownerName: 'Super Admin',
    model: 'Toyota Camry',
    color: 'Black',
    isEv: false,
    status: 'active'
  },
  {
    userId: 2, // Admin
    vehicleNumber: 'TS09CD5678',
    vehicleType: 'car',
    ownerName: 'Admin User',
    model: 'Honda Civic',
    color: 'White',
    isEv: false,
    status: 'active'
  },
  {
    userId: 3, // Security
    vehicleNumber: 'TS09EF9012',
    vehicleType: 'bike',
    ownerName: 'Security Officer',
    model: 'Royal Enfield',
    color: 'Black',
    isEv: false,
    status: 'active'
  },
  {
    userId: 4, // Faculty
    vehicleNumber: 'TS09GH3456',
    vehicleType: 'car',
    ownerName: 'Faculty Member',
    model: 'Tesla Model 3',
    color: 'Blue',
    isEv: true,
    status: 'active'
  },
  {
    userId: 5, // Student
    vehicleNumber: 'TS09IJ7890',
    vehicleType: 'bike',
    ownerName: 'Student User',
    model: 'Honda Activa',
    color: 'Red',
    isEv: false,
    status: 'active'
  }
];

// Sample parking sessions
const demoSessions = [
  {
    vehicleId: 1,
    entryTime: new Date(Date.now() - 2 * 60 * 60 * 1000).toISOString(), // 2 hours ago
    exitTime: null,
    fee: 0,
    status: 'active',
    location: 'Main Campus Parking'
  },
  {
    vehicleId: 2,
    entryTime: new Date(Date.now() - 4 * 60 * 60 * 1000).toISOString(), // 4 hours ago
    exitTime: new Date(Date.now() - 1 * 60 * 60 * 1000).toISOString(), // 1 hour ago
    fee: 50,
    status: 'completed',
    location: 'Library Parking'
  }
];

// Sample violations
const demoViolations = [
  {
    vehicleId: 3,
    issueType: 'WRONG_PARKING',
    location: 'Near Library',
    messageSent: 'Your vehicle TS09EF9012 is incorrectly parked at Near Library. Please move it immediately to avoid a fine.',
    imageUrl: null,
    status: 'active',
    createdAt: new Date(Date.now() - 30 * 60 * 1000).toISOString() // 30 minutes ago
  }
];

// Initialize database and seed data
async function seedDatabase() {
  console.log('Starting database seeding...');
  
  // Remove existing database if it exists
  if (fs.existsSync(DB_PATH)) {
    fs.unlinkSync(DB_PATH);
    console.log('Removed existing database');
  }
  
  // Create new database connection and initialize UserProfile
  const UserProfile = require('./models/UserProfile');
  const userProfile = new UserProfile();
  
  return new Promise(async (resolve, reject) => {
    try {
      // Wait for tables to be initialized
      await new Promise(resolve => setTimeout(resolve, 1000));
      
      console.log('Creating demo users with new profile system...');
      
      // Create demo users using the new profile system
      for (const user of demoUsers) {
        try {
          await userProfile.createUpdateProfile({
            username: user.username,
            email: user.email,
            password: user.password,
            role: user.role,
            phoneNumber: user.phoneNumber,
            memberId: user.memberId,
            department: user.department,
            firstName: user.username.split(' ')[0],
            lastName: user.username.split(' ')[1] || '',
            profilePicture: user.profilePicture
          });
          console.log(`Created user: ${user.email}`);
        } catch (error) {
          console.error(`Error creating user ${user.email}:`, error);
        }
      }
      
      console.log('Demo users created successfully!');
      console.log('\n==========================================');
      console.log('DEMO CREDENTIALS');
      console.log('==========================================');
      
      demoUsers.forEach((user, index) => {
        console.log(`\n${index + 1}. ${user.role.toUpperCase()}`);
        console.log(`   Email: ${user.email}`);
        console.log(`   Password: ${user.password}`);
        console.log(`   Role: ${user.role}`);
      });
      
      console.log('\n==========================================\n');
      
      resolve();
    } catch (error) {
      reject(error);
    }
  });
}
          color TEXT,
          is_ev BOOLEAN DEFAULT 0,
          status TEXT DEFAULT 'active',
          created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
          updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
          FOREIGN KEY (user_id) REFERENCES users (id)
        )
      `);
      
      // Parking sessions table
      db.run(`
        CREATE TABLE IF NOT EXISTS parking_sessions (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          vehicle_id INTEGER NOT NULL,
          entry_time DATETIME NOT NULL,
          exit_time DATETIME,
          fee INTEGER DEFAULT 0,
          status TEXT DEFAULT 'active',
          location TEXT,
          created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
          FOREIGN KEY (vehicle_id) REFERENCES vehicles (id)
        )
      `);
      
      // Violations table
      db.run(`
        CREATE TABLE IF NOT EXISTS violations (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          vehicle_id INTEGER NOT NULL,
          issue_type TEXT NOT NULL,
          location TEXT NOT NULL,
          message_sent TEXT,
          image_url TEXT,
          status TEXT DEFAULT 'active',
          created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
          FOREIGN KEY (vehicle_id) REFERENCES vehicles (id)
        )
      `);
      
      // Insert demo users
      console.log('Inserting demo users...');
      const insertUser = db.prepare(`
        INSERT INTO users (username, email, password, role, phone_number, member_id, department, profile_picture)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?)
      `);
      
      demoUsers.forEach(async (user) => {
        const hashedPassword = await bcrypt.hash(user.password, 10);
        insertUser.run([
          user.username,
          user.email,
          hashedPassword,
          user.role,
          user.phoneNumber,
          user.memberId,
          user.department,
          user.profilePicture
        ]);
      });
      insertUser.finalize();
      
      // Insert demo vehicles
      console.log('Inserting demo vehicles...');
      const insertVehicle = db.prepare(`
        INSERT INTO vehicles (user_id, vehicle_number, vehicle_type, owner_name, model, color, is_ev, status)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?)
      `);
      
      demoVehicles.forEach((vehicle) => {
        insertVehicle.run([
          vehicle.userId,
          vehicle.vehicleNumber,
          vehicle.vehicleType,
          vehicle.ownerName,
          vehicle.model,
          vehicle.color,
          vehicle.isEv ? 1 : 0,
          vehicle.status
        ]);
      });
      insertVehicle.finalize();
      
      // Insert demo parking sessions
      console.log('Inserting demo parking sessions...');
      const insertSession = db.prepare(`
        INSERT INTO parking_sessions (vehicle_id, entry_time, exit_time, fee, status, location)
        VALUES (?, ?, ?, ?, ?, ?)
      `);
      
      demoSessions.forEach((session) => {
        insertSession.run([
          session.vehicleId,
          session.entryTime,
          session.exitTime,
          session.fee,
          session.status,
          session.location
        ]);
      });
      insertSession.finalize();
      
      // Insert demo violations
      console.log('Inserting demo violations...');
      const insertViolation = db.prepare(`
        INSERT INTO violations (vehicle_id, issue_type, location, message_sent, image_url, status, created_at)
        VALUES (?, ?, ?, ?, ?, ?, ?)
      `);
      
      demoViolations.forEach((violation) => {
        insertViolation.run([
          violation.vehicleId,
          violation.issueType,
          violation.location,
          violation.messageSent,
          violation.imageUrl,
          violation.status,
          violation.createdAt
        ]);
      });
      insertViolation.finalize();
      
      console.log('Database seeding completed successfully!');
      
      // Display demo credentials
      console.log('\n==========================================');
      console.log('DEMO CREDENTIALS');
      console.log('==========================================');
      demoUsers.forEach((user, index) => {
        console.log(`\n${index + 1}. ${user.role.toUpperCase()}`);
        console.log(`   Email: ${user.email}`);
        console.log(`   Password: ${user.password}`);
        console.log(`   Role: ${user.role}`);
      });
      console.log('\n==========================================\n');
      
      db.close((err) => {
        if (err) {
          console.error('Error closing database:', err);
          reject(err);
        } else {
          console.log('Database connection closed');
          resolve();
        }
      });
    });
  });
}

// Run the seeding process
if (require.main === module) {
  seedDatabase()
    .then(() => {
      console.log('Seeding completed successfully');
      process.exit(0);
    })
    .catch((error) => {
      console.error('Seeding failed:', error);
      process.exit(1);
    });
}

module.exports = { seedDatabase, demoUsers, demoVehicles };
