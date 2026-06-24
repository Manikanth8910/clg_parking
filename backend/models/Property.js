const db = require('../database');

class Property {
    static create(name, type, address, contact_number, config) {
        return new Promise((resolve, reject) => {
            const sql = `INSERT INTO properties (name, type, address, contact_number, config) VALUES (?, ?, ?, ?, ?)`;
            db.run(sql, [name, type, address, contact_number, JSON.stringify(config)], function (err) {
                if (err) reject(err);
                else resolve({ id: this.lastID, name, type });
            });
        });
    }

    static getAll() {
        return new Promise((resolve, reject) => {
            db.all(`SELECT * FROM properties`, [], (err, rows) => {
                if (err) reject(err);
                else resolve(rows.map(row => ({
                    ...row,
                    config: JSON.parse(row.config || '{}')
                })));
            });
        });
    }

    static getById(id) {
        return new Promise((resolve, reject) => {
            db.get(`SELECT * FROM properties WHERE id = ?`, [id], (err, row) => {
                if (err) reject(err);
                else if (row) resolve({ ...row, config: JSON.parse(row.config || '{}') });
                else resolve(null);
            });
        });
    }
    static delete(id) {
        return new Promise((resolve, reject) => {
            db.run(`DELETE FROM properties WHERE id = ?`, [id], function (err) {
                if (err) reject(err);
                else resolve(this.changes);
            });
        });
    }
}

module.exports = Property;
