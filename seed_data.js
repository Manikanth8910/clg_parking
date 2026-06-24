const sqlite3 = require('sqlite3').verbose();
const path = require('path');

const dbPath = path.join(__dirname, 'backend', 'database.sqlite');
const db = new sqlite3.Database(dbPath);

const vehicles = [
    { vehicle_number: 'TS07EZ1234', vehicle_type: 'car', owner_name: 'Rahul Sharma', email: 'rahul@example.com', member_id: '19071A0501', user_type: 'regular', department: 'CSE', is_ev: 0 },
    { vehicle_number: 'TS08GP5678', vehicle_type: 'bike', owner_name: 'Priya Reddy', email: 'priya@example.com', member_id: '19071A0412', user_type: 'regular', department: 'ECE', is_ev: 0 },
    { vehicle_number: 'TS09EV9999', vehicle_type: 'car', owner_name: 'Dr. Suresh Kumar', email: 'suresh@vnrvjiet.in', member_id: 'EMP102', user_type: 'staff', department: 'IT', is_ev: 1 },
    { vehicle_number: 'TS07HB4321', vehicle_type: 'bike', owner_name: 'Karthik V', email: 'karthik@example.com', member_id: '20071A1234', user_type: 'regular', department: 'EEE', is_ev: 1 },
];


db.serialize(() => {
    console.log('🌱 Seeding data...');

    // Vehicles
    const stmtVehicle = db.prepare('INSERT OR IGNORE INTO vehicles (vehicle_number, vehicle_type, owner_name, email, member_id, user_type, department, is_ev) VALUES (?, ?, ?, ?, ?, ?, ?, ?)');
    vehicles.forEach(v => {
        stmtVehicle.run(v.vehicle_number, v.vehicle_type, v.owner_name, v.email, v.member_id, v.user_type, v.department, v.is_ev);
    });
    stmtVehicle.finalize();
    db.run("UPDATE users SET role = 'admin' WHERE email = 'manikanthpanuganti@gmail.com'", function (err) {
        if (err) console.error("Error setting admin:", err);
        else console.log(`Updated ${this.changes} user(s) to admin.`);
    });

    console.log('✅ Seeding complete.');
});

db.close();
