const db = require('../database');

class ParkingSession {
    static start(vehicle_id, scanned_by = null) {
        return new Promise((resolve, reject) => {
            const sql = `
        INSERT INTO parking_sessions (vehicle_id, entry_time, status, scanned_by_entry)
        VALUES (?, CURRENT_TIMESTAMP, 'active', ?)
      `;

            db.run(sql, [vehicle_id, scanned_by], function (err) {
                if (err) reject(err);
                else resolve({ id: this.lastID, vehicle_id, status: 'active', scanned_by_entry: scanned_by });
            });
        });
    }

    static end(id, fee, scanned_by = null) {
        return new Promise((resolve, reject) => {
            const sql = `
        UPDATE parking_sessions
        SET exit_time = CURRENT_TIMESTAMP, fee = ?, status = 'completed', scanned_by_exit = ?
        WHERE id = ?
      `;

            db.run(sql, [fee, scanned_by, id], function (err) {
                if (err) reject(err);
                else resolve({ id, fee, status: 'completed' });
            });
        });
    }

    static findActiveByVehicle(vehicle_id) {
        return new Promise((resolve, reject) => {
            const sql = `
            SELECT ps.*
            FROM parking_sessions ps
            WHERE ps.vehicle_id = ? AND ps.status = 'active'
          `;
            db.get(sql, [vehicle_id], (err, row) => {
                if (err) reject(err);
                else resolve(row);
            });
        });
    }

    static findActiveByVehicleNumber(vehicle_number) {
        return new Promise((resolve, reject) => {
            const sql = `
            SELECT ps.*, v.vehicle_number, v.owner_name
            FROM parking_sessions ps
            JOIN vehicles v ON ps.vehicle_id = v.id
            WHERE v.vehicle_number = ? AND ps.status = 'active'
          `;
            db.get(sql, [vehicle_number], (err, row) => {
                if (err) reject(err);
                else resolve(row);
            });
        });
    }

    static getStats() {
        return new Promise((resolve, reject) => {
            const sql = `
            SELECT 
                COUNT(*) as total_sessions,
                SUM(fee) as total_revenue,
                SUM(CASE WHEN status = 'active' THEN 1 ELSE 0 END) as active_sessions
            FROM parking_sessions
           `;
            db.get(sql, (err, row) => {
                if (err) reject(err);
                else resolve(row);
            })
        });
    }
}

module.exports = ParkingSession;
