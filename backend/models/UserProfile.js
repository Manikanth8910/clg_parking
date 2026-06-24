// Enhanced User Profile Model for comprehensive member data storage
const sqlite3 = require('sqlite3').verbose();
const path = require('path');

class UserProfile {
    constructor(dbPath = './database.sqlite') {
        this.db = new sqlite3.Database(dbPath);
        this.initTables();
    }

    // Initialize all necessary tables for comprehensive profiles
    async initTables() {
        return new Promise((resolve, reject) => {
            this.db.serialize(() => {
                // Enhanced users table with additional profile fields
                this.db.run(`
                    CREATE TABLE IF NOT EXISTS users (
                        id INTEGER PRIMARY KEY AUTOINCREMENT,
                        username TEXT NOT NULL,
                        email TEXT UNIQUE NOT NULL,
                        password TEXT,
                        role TEXT DEFAULT 'user',
                        phone_number TEXT,
                        member_id TEXT UNIQUE,
                        department TEXT,
                        profile_picture TEXT,
                        
                        -- Additional Profile Information
                        first_name TEXT,
                        last_name TEXT,
                        date_of_birth DATE,
                        gender TEXT,
                        address TEXT,
                        city TEXT,
                        state TEXT,
                        postal_code TEXT,
                        country TEXT DEFAULT 'India',
                        emergency_contact_name TEXT,
                        emergency_contact_phone TEXT,
                        emergency_contact_relation TEXT,
                        
                        -- Academic/Professional Information
                        academic_year TEXT,
                        batch TEXT,
                        section TEXT,
                        roll_number TEXT,
                        employee_id TEXT,
                        designation TEXT,
                        work_department TEXT,
                        
                        -- System Information
                        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
                        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
                        last_login DATETIME,
                        login_count INTEGER DEFAULT 0,
                        is_active BOOLEAN DEFAULT 1,
                        email_verified BOOLEAN DEFAULT 0,
                        phone_verified BOOLEAN DEFAULT 0,
                        
                        -- Profile Completion
                        profile_completion_percentage INTEGER DEFAULT 0,
                        profile_status TEXT DEFAULT 'incomplete'
                    )
                `);

                // Enhanced vehicles table with more detailed information
                this.db.run(`
                    CREATE TABLE IF NOT EXISTS vehicles (
                        id INTEGER PRIMARY KEY AUTOINCREMENT,
                        user_id INTEGER NOT NULL,
                        vehicle_number TEXT UNIQUE NOT NULL,
                        vehicle_type TEXT NOT NULL,
                        owner_name TEXT NOT NULL,
                        model TEXT,
                        color TEXT,
                        is_ev BOOLEAN DEFAULT 0,
                        status TEXT DEFAULT 'active',
                        
                        -- Additional Vehicle Information
                        make TEXT,
                        year INTEGER,
                        fuel_type TEXT,
                        engine_number TEXT,
                        chassis_number TEXT,
                        registration_date DATE,
                        registration_expiry DATE,
                        insurance_provider TEXT,
                        insurance_policy_number TEXT,
                        insurance_expiry DATE,
                        pollution_certificate_expiry DATE,
                        parking_permit_number TEXT,
                        parking_permit_expiry DATE,
                        
                        -- Documents
                        rc_book_image TEXT,
                        insurance_image TEXT,
                        pollution_certificate_image TEXT,
                        parking_permit_image TEXT,
                        
                        -- System Information
                        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
                        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
                        is_verified BOOLEAN DEFAULT 0,
                        verification_date DATETIME,
                        verified_by INTEGER,
                        
                        FOREIGN KEY (user_id) REFERENCES users (id),
                        FOREIGN KEY (verified_by) REFERENCES users (id)
                    )
                `);

                // Vehicle documents table for multiple documents
                this.db.run(`
                    CREATE TABLE IF NOT EXISTS vehicle_documents (
                        id INTEGER PRIMARY KEY AUTOINCREMENT,
                        vehicle_id INTEGER NOT NULL,
                        document_type TEXT NOT NULL,
                        document_name TEXT,
                        document_url TEXT,
                        document_number TEXT,
                        issue_date DATE,
                        expiry_date DATE,
                        issuing_authority TEXT,
                        is_verified BOOLEAN DEFAULT 0,
                        verification_date DATETIME,
                        verified_by INTEGER,
                        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
                        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
                        
                        FOREIGN KEY (vehicle_id) REFERENCES vehicles (id),
                        FOREIGN KEY (verified_by) REFERENCES users (id)
                    )
                `);

                // User preferences table
                this.db.run(`
                    CREATE TABLE IF NOT EXISTS user_preferences (
                        id INTEGER PRIMARY KEY AUTOINCREMENT,
                        user_id INTEGER NOT NULL,
                        notification_email BOOLEAN DEFAULT 1,
                        notification_sms BOOLEAN DEFAULT 0,
                        notification_whatsapp BOOLEAN DEFAULT 1,
                        language TEXT DEFAULT 'en',
                        timezone TEXT DEFAULT 'Asia/Kolkata',
                        theme TEXT DEFAULT 'light',
                        email_frequency TEXT DEFAULT 'daily',
                        parking_reminder BOOLEAN DEFAULT 1,
                        violation_alert BOOLEAN DEFAULT 1,
                        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
                        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
                        
                        FOREIGN KEY (user_id) REFERENCES users (id)
                    )
                `);

                // User activity log
                this.db.run(`
                    CREATE TABLE IF NOT EXISTS user_activity_log (
                        id INTEGER PRIMARY KEY AUTOINCREMENT,
                        user_id INTEGER NOT NULL,
                        activity_type TEXT NOT NULL,
                        activity_description TEXT,
                        ip_address TEXT,
                        user_agent TEXT,
                        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
                        
                        FOREIGN KEY (user_id) REFERENCES users (id)
                    )
                `);

                // Profile verification queue
                this.db.run(`
                    CREATE TABLE IF NOT EXISTS profile_verification_queue (
                        id INTEGER PRIMARY KEY AUTOINCREMENT,
                        user_id INTEGER NOT NULL,
                        verification_type TEXT NOT NULL,
                        verification_data TEXT,
                        status TEXT DEFAULT 'pending',
                        submitted_at DATETIME DEFAULT CURRENT_TIMESTAMP,
                        reviewed_at DATETIME,
                        reviewed_by INTEGER,
                        review_notes TEXT,
                        
                        FOREIGN KEY (user_id) REFERENCES users (id),
                        FOREIGN KEY (reviewed_by) REFERENCES users (id)
                    )
                `);

                resolve();
            });
        });
    }

    // Create or update comprehensive user profile
    async createUpdateProfile(userData) {
        return new Promise((resolve, reject) => {
            const {
                id, username, email, password, role, phoneNumber, memberId, department,
                firstName, lastName, dateOfBirth, gender, address, city, state, postalCode,
                emergencyContactName, emergencyContactPhone, emergencyContactRelation,
                academicYear, batch, section, rollNumber, employeeId, designation, workDepartment
            } = userData;

            // Calculate profile completion percentage
            const completionFields = [
                firstName, lastName, phoneNumber, address, city, state, 
                emergencyContactName, emergencyContactPhone
            ].filter(field => field && field.trim()).length;
            
            const completionPercentage = Math.min(100, (completionFields / 8) * 100);

            const query = id ? 
                `UPDATE users SET 
                    username = ?, email = ?, role = ?, phone_number = ?, member_id = ?, department = ?,
                    first_name = ?, last_name = ?, date_of_birth = ?, gender = ?, address = ?, 
                    city = ?, state = ?, postal_code = ?, emergency_contact_name = ?, 
                    emergency_contact_phone = ?, emergency_contact_relation = ?, 
                    academic_year = ?, batch = ?, section = ?, roll_number = ?, 
                    employee_id = ?, designation = ?, work_department = ?,
                    updated_at = CURRENT_TIMESTAMP, profile_completion_percentage = ?,
                    profile_status = CASE WHEN ? >= 80 THEN 'complete' ELSE 'incomplete' END
                WHERE id = ?` :
                `INSERT INTO users (
                    username, email, password, role, phone_number, member_id, department,
                    first_name, last_name, date_of_birth, gender, address, city, state, 
                    postal_code, emergency_contact_name, emergency_contact_phone, 
                    emergency_contact_relation, academic_year, batch, section, roll_number, 
                    employee_id, designation, work_department, profile_completion_percentage,
                    profile_status
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`;

            const params = [
                username, email, password, role, phoneNumber, memberId, department,
                firstName, lastName, dateOfBirth, gender, address, city, state, postalCode,
                emergencyContactName, emergencyContactPhone, emergencyContactRelation,
                academicYear, batch, section, rollNumber, employeeId, designation, workDepartment,
                completionPercentage, completionPercentage
            ];

            if (id) {
                params.push(id);
            }

            this.db.run(query, params, function(err) {
                if (err) {
                    reject(err);
                } else {
                    resolve({
                        success: true,
                        userId: id || this.lastID,
                        profileCompletion: completionPercentage,
                        profileStatus: completionPercentage >= 80 ? 'complete' : 'incomplete'
                    });
                }
            });
        });
    }

    // Get comprehensive user profile with all related data
    async getCompleteProfile(userId) {
        return new Promise((resolve, reject) => {
            const query = `
                SELECT 
                    u.*,
                    GROUP_CONCAT(
                        JSON_OBJECT(
                            'id', v.id,
                            'vehicleNumber', v.vehicle_number,
                            'vehicleType', v.vehicle_type,
                            'ownerName', v.owner_name,
                            'model', v.model,
                            'color', v.color,
                            'isEv', v.is_ev,
                            'createdAt', v.created_at
                        )
                    ) as vehicles
                FROM users u
                LEFT JOIN vehicles v ON u.email = v.email
                WHERE u.id = ?
                GROUP BY u.id
            `;

            this.db.get(query, [userId], (err, row) => {
                if (err) {
                    reject(err);
                } else {
                    // Parse vehicles JSON
                    if (row && row.vehicles) {
                        row.vehicles = row.vehicles.split('},{').map((vehicle, index, array) => {
                            if (index === 0) vehicle = vehicle.replace('[{', '{');
                            if (index === array.length - 1) vehicle = vehicle.replace('}]', '}');
                            return JSON.parse(vehicle);
                        });
                    } else if (row) {
                        row.vehicles = [];
                    }
                    resolve(row);
                }
            });
        });
    }

    // Log user activity
    async logActivity(userId, activityType, description, ipAddress, userAgent) {
        return new Promise((resolve, reject) => {
            const query = `
                INSERT INTO user_activity_log (user_id, activity_type, activity_description, ip_address, user_agent)
                VALUES (?, ?, ?, ?, ?)
            `;

            this.db.run(query, [userId, activityType, description, ipAddress, userAgent], function(err) {
                if (err) {
                    reject(err);
                } else {
                    resolve({ success: true, activityId: this.lastID });
                }
            });
        });
    }

    // Update login information
    async updateLoginInfo(userId, ipAddress, userAgent) {
        return new Promise((resolve, reject) => {
            const query = `
                UPDATE users 
                SET last_login = CURRENT_TIMESTAMP, 
                    login_count = login_count + 1 
                WHERE id = ?
            `;

            this.db.run(query, [userId], function(err) {
                if (err) {
                    reject(err);
                } else {
                    resolve({ success: true });
                }
            });
        });
    }

    // Get user preferences
    async getUserPreferences(userId) {
        return new Promise((resolve, reject) => {
            const query = `SELECT * FROM user_preferences WHERE user_id = ?`;
            
            this.db.get(query, [userId], (err, row) => {
                if (err) {
                    reject(err);
                } else {
                    resolve(row || {
                        notificationEmail: true,
                        notificationSms: false,
                        notificationWhatsapp: true,
                        language: 'en',
                        timezone: 'Asia/Kolkata',
                        theme: 'light',
                        emailFrequency: 'daily',
                        parkingReminder: true,
                        violationAlert: true
                    });
                }
            });
        });
    }

    // Update user preferences
    async updatePreferences(userId, preferences) {
        return new Promise((resolve, reject) => {
            const {
                notificationEmail, notificationSms, notificationWhatsapp,
                language, timezone, theme, emailFrequency, parkingReminder, violationAlert
            } = preferences;

            const query = `
                INSERT OR REPLACE INTO user_preferences (
                    user_id, notification_email, notification_sms, notification_whatsapp,
                    language, timezone, theme, email_frequency, parking_reminder, violation_alert,
                    updated_at
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP)
            `;

            this.db.run(query, [
                userId, notificationEmail, notificationSms, notificationWhatsapp,
                language, timezone, theme, emailFrequency, parkingReminder, violationAlert
            ], function(err) {
                if (err) {
                    reject(err);
                } else {
                    resolve({ success: true });
                }
            });
        });
    }

    // Import user data from production database
    async importProductionData(userData) {
        return new Promise((resolve, reject) => {
            const transaction = this.db;
            
            transaction.serialize(() => {
                transaction.run('BEGIN TRANSACTION');

                // Import user profile
                const userQuery = `
                    INSERT OR REPLACE INTO users (
                        username, email, password, role, phone_number, member_id, department,
                        first_name, last_name, date_of_birth, gender, address, city, state,
                        postal_code, emergency_contact_name, emergency_contact_phone,
                        academic_year, batch, section, roll_number, employee_id, designation,
                        work_department, profile_completion_percentage, profile_status
                    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 100, 'complete')
                `;

                transaction.run(userQuery, [
                    userData.username || userData.name,
                    userData.email,
                    userData.password || null,
                    userData.role || 'user',
                    userData.phoneNumber || userData.phone,
                    userData.memberId || userData.member_id,
                    userData.department,
                    userData.firstName || userData.first_name,
                    userData.lastName || userData.last_name,
                    userData.dateOfBirth || userData.date_of_birth,
                    userData.gender,
                    userData.address,
                    userData.city,
                    userData.state,
                    userData.postalCode || userData.postal_code,
                    userData.emergencyContactName || userData.emergency_contact_name,
                    userData.emergencyContactPhone || userData.emergency_contact_phone,
                    userData.academicYear || userData.academic_year,
                    userData.batch,
                    userData.section,
                    userData.rollNumber || userData.roll_number,
                    userData.employeeId || userData.employee_id,
                    userData.designation,
                    userData.workDepartment || userData.work_department
                ]);

                // Import vehicles if provided
                if (userData.vehicles && userData.vehicles.length > 0) {
                    const vehicleQuery = `
                        INSERT OR REPLACE INTO vehicles (
                            user_id, vehicle_number, vehicle_type, owner_name, model, color,
                            make, year, fuel_type, engine_number, chassis_number,
                            registration_date, registration_expiry, insurance_provider,
                            insurance_policy_number, insurance_expiry, is_verified, status
                        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                    `;

                    userData.vehicles.forEach(vehicle => {
                        transaction.run(vehicleQuery, [
                            userData.userId,
                            vehicle.vehicleNumber || vehicle.vehicle_number,
                            vehicle.vehicleType || vehicle.vehicle_type,
                            vehicle.ownerName || vehicle.owner_name,
                            vehicle.model,
                            vehicle.color,
                            vehicle.make,
                            vehicle.year,
                            vehicle.fuelType || vehicle.fuel_type,
                            vehicle.engineNumber || vehicle.engine_number,
                            vehicle.chassisNumber || vehicle.chassis_number,
                            vehicle.registrationDate || vehicle.registration_date,
                            vehicle.registrationExpiry || vehicle.registration_expiry,
                            vehicle.insuranceProvider || vehicle.insurance_provider,
                            vehicle.insurancePolicyNumber || vehicle.insurance_policy_number,
                            vehicle.insuranceExpiry || vehicle.insurance_expiry,
                            vehicle.isVerified || vehicle.is_verified || 1,
                            vehicle.status || 'active'
                        ]);
                    });
                }

                transaction.run('COMMIT', (err) => {
                    if (err) {
                        transaction.run('ROLLBACK');
                        reject(err);
                    } else {
                        resolve({ success: true, imported: true });
                    }
                });
            });
        });
    }

    // Export user data for backup or migration
    async exportUserData(userId) {
        return new Promise((resolve, reject) => {
            this.getCompleteProfile(userId)
                .then(profile => {
                    this.getUserPreferences(userId)
                        .then(preferences => {
                            resolve({
                                profile,
                                preferences,
                                exportDate: new Date().toISOString()
                            });
                        })
                        .catch(reject);
                })
                .catch(reject);
        });
    }

    // Close database connection
    close() {
        this.db.close();
    }
}

module.exports = UserProfile;
