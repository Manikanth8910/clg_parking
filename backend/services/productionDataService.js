// Production Data Service for importing user data from external sources
const UserProfile = require('../models/UserProfile');
const fs = require('fs');
const path = require('path');
const csv = require('csv-parser');
const xlsx = require('xlsx');

class ProductionDataService {
    constructor() {
        this.userProfile = new UserProfile();
    }

    // Import users from CSV file
    async importFromCSV(filePath, options = {}) {
        return new Promise((resolve, reject) => {
            const results = [];
            const errors = [];
            
            fs.createReadStream(filePath)
                .pipe(csv())
                .on('data', (data) => {
                    results.push(this.normalizeUserData(data));
                })
                .on('end', async () => {
                    try {
                        const importResults = await this.processUserImport(results, options);
                        resolve(importResults);
                    } catch (error) {
                        reject(error);
                    }
                })
                .on('error', (error) => {
                    reject(error);
                });
        });
    }

    // Import users from Excel file
    async importFromExcel(filePath, options = {}) {
        try {
            const workbook = xlsx.readFile(filePath);
            const sheetName = workbook.SheetNames[0];
            const worksheet = workbook.Sheets[sheetName];
            const data = xlsx.utils.sheet_to_json(worksheet);
            
            const normalizedData = data.map(row => this.normalizeUserData(row));
            const importResults = await this.processUserImport(normalizedData, options);
            
            return importResults;
        } catch (error) {
            throw new Error(`Failed to read Excel file: ${error.message}`);
        }
    }

    // Import users from JSON file
    async importFromJSON(filePath, options = {}) {
        try {
            const data = JSON.parse(fs.readFileSync(filePath, 'utf8'));
            const users = Array.isArray(data) ? data : [data];
            
            const normalizedData = users.map(user => this.normalizeUserData(user));
            const importResults = await this.processUserImport(normalizedData, options);
            
            return importResults;
        } catch (error) {
            throw new Error(`Failed to read JSON file: ${error.message}`);
        }
    }

    // Normalize user data from various formats
    normalizeUserData(data) {
        return {
            // Basic Information
            username: data.username || data.name || data.user_name || `${data.first_name}_${data.last_name}`.toLowerCase(),
            email: data.email || data.email_address || data.mail,
            password: data.password || null, // Will be hashed later
            role: data.role || data.user_role || 'user',
            phoneNumber: data.phone || data.phone_number || data.mobile || data.contact,
            memberId: data.member_id || data.member_id || data.student_id || data.employee_id,
            department: data.department || data.dept || data.branch,
            
            // Personal Information
            firstName: data.first_name || data.firstName || data.fname || data.given_name,
            lastName: data.last_name || data.lastName || data.lname || data.surname,
            dateOfBirth: data.date_of_birth || data.dob || data.birth_date,
            gender: data.gender || data.sex,
            address: data.address || data.full_address,
            city: data.city || data.town,
            state: data.state || data.region || data.province,
            postalCode: data.postal_code || data.zip_code || data.pincode,
            country: data.country || 'India',
            
            // Emergency Contact
            emergencyContactName: data.emergency_contact_name || data.emergency_name,
            emergencyContactPhone: data.emergency_contact_phone || data.emergency_phone,
            emergencyContactRelation: data.emergency_contact_relation || data.emergency_relation,
            
            // Academic Information
            academicYear: data.academic_year || data.year || data.batch_year,
            batch: data.batch || data.section_batch,
            section: data.section || data.class_section,
            rollNumber: data.roll_number || data.roll_no || data.registration_number,
            employeeId: data.employee_id || data.emp_id || data.staff_id,
            designation: data.designation || data.position || data.job_title,
            workDepartment: data.work_department || data.work_dept,
            
            // System Information
            profilePicture: data.profile_picture || data.photo_url || data.image_url,
            isActive: data.is_active !== undefined ? data.is_active : true,
            emailVerified: data.email_verified !== undefined ? data.email_verified : true,
            phoneVerified: data.phone_verified !== undefined ? data.phone_verified : false,
            
            // Vehicles (if provided)
            vehicles: data.vehicles ? (Array.isArray(data.vehicles) ? data.vehicles : [data.vehicles]) : [],
            
            // Preferences
            preferences: data.preferences || {
                notificationEmail: true,
                notificationSms: false,
                notificationWhatsapp: true,
                language: 'en',
                timezone: 'Asia/Kolkata',
                theme: 'light',
                emailFrequency: 'daily',
                parkingReminder: true,
                violationAlert: true
            }
        };
    }

    // Process bulk user import
    async processUserImport(users, options = {}) {
        const results = {
            total: users.length,
            successful: 0,
            failed: 0,
            errors: [],
            skipped: 0
        };

        for (let i = 0; i < users.length; i++) {
            const userData = users[i];
            
            try {
                // Validate required fields
                if (!userData.email) {
                    results.errors.push({
                        row: i + 1,
                        error: 'Email is required',
                        data: userData
                    });
                    results.failed++;
                    continue;
                }

                // Check if user already exists
                if (!options.overwrite) {
                    const existingUser = await this.checkUserExists(userData.email);
                    if (existingUser) {
                        results.skipped++;
                        continue;
                    }
                }

                // Generate password if not provided
                if (!userData.password) {
                    userData.password = this.generateRandomPassword();
                }

                // Import user data
                await this.userProfile.importProductionData(userData);
                results.successful++;

            } catch (error) {
                results.errors.push({
                    row: i + 1,
                    error: error.message,
                    data: userData
                });
                results.failed++;
            }
        }

        return results;
    }

    // Check if user exists
    async checkUserExists(email) {
        // This would need to be implemented based on your database structure
        // For now, return false (user doesn't exist)
        return false;
    }

    // Generate random password
    generateRandomPassword(length = 8) {
        const charset = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
        let password = '';
        for (let i = 0; i < length; i++) {
            password += charset.charAt(Math.floor(Math.random() * charset.length));
        }
        return password;
    }

    // Export user data to various formats
    async exportUserData(format = 'json', filters = {}) {
        try {
            const users = await this.getUsersWithFilters(filters);
            
            switch (format.toLowerCase()) {
                case 'csv':
                    return this.exportToCSV(users);
                case 'excel':
                    return this.exportToExcel(users);
                case 'json':
                default:
                    return this.exportToJSON(users);
            }
        } catch (error) {
            throw new Error(`Failed to export data: ${error.message}`);
        }
    }

    // Get users with filters
    async getUsersWithFilters(filters) {
        // This would need to be implemented based on your database structure
        // For now, return empty array
        return [];
    }

    // Export to CSV
    exportToCSV(users) {
        const csvHeaders = [
            'username', 'email', 'role', 'first_name', 'last_name', 'phone_number',
            'member_id', 'department', 'academic_year', 'batch', 'section',
            'roll_number', 'employee_id', 'designation', 'address', 'city', 'state',
            'postal_code', 'emergency_contact_name', 'emergency_contact_phone',
            'created_at', 'profile_completion_percentage', 'profile_status'
        ];

        const csvData = users.map(user => ({
            username: user.username,
            email: user.email,
            role: user.role,
            first_name: user.firstName,
            last_name: user.lastName,
            phone_number: user.phoneNumber,
            member_id: user.memberId,
            department: user.department,
            academic_year: user.academicYear,
            batch: user.batch,
            section: user.section,
            roll_number: user.rollNumber,
            employee_id: user.employeeId,
            designation: user.designation,
            address: user.address,
            city: user.city,
            state: user.state,
            postal_code: user.postalCode,
            emergency_contact_name: user.emergencyContactName,
            emergency_contact_phone: user.emergencyContactPhone,
            created_at: user.createdAt,
            profile_completion_percentage: user.profileCompletionPercentage,
            profile_status: user.profileStatus
        }));

        return {
            filename: `users_export_${new Date().toISOString().split('T')[0]}.csv`,
            data: csvData,
            headers: csvHeaders
        };
    }

    // Export to Excel
    exportToExcel(users) {
        const worksheet = xlsx.utils.json_to_sheet(users.map(user => ({
            Username: user.username,
            Email: user.email,
            Role: user.role,
            'First Name': user.firstName,
            'Last Name': user.lastName,
            'Phone Number': user.phoneNumber,
            'Member ID': user.memberId,
            Department: user.department,
            'Academic Year': user.academicYear,
            Batch: user.batch,
            Section: user.section,
            'Roll Number': user.rollNumber,
            'Employee ID': user.employeeId,
            Designation: user.designation,
            Address: user.address,
            City: user.city,
            State: user.state,
            'Postal Code': user.postalCode,
            'Emergency Contact': user.emergencyContactName,
            'Emergency Phone': user.emergencyContactPhone,
            'Created At': user.createdAt,
            'Profile Completion': user.profileCompletionPercentage,
            'Profile Status': user.profileStatus
        })));

        const workbook = xlsx.utils.book_new();
        xlsx.utils.book_append_sheet(workbook, worksheet, 'Users');

        return {
            filename: `users_export_${new Date().toISOString().split('T')[0]}.xlsx`,
            data: workbook
        };
    }

    // Export to JSON
    exportToJSON(users) {
        return {
            filename: `users_export_${new Date().toISOString().split('T')[0]}.json`,
            data: users.map(user => ({
                id: user.id,
                username: user.username,
                email: user.email,
                role: user.role,
                profile: {
                    firstName: user.firstName,
                    lastName: user.lastName,
                    phoneNumber: user.phoneNumber,
                    memberId: user.memberId,
                    department: user.department,
                    academicYear: user.academicYear,
                    batch: user.batch,
                    section: user.section,
                    rollNumber: user.rollNumber,
                    employeeId: user.employeeId,
                    designation: user.designation,
                    address: user.address,
                    city: user.city,
                    state: user.state,
                    postalCode: user.postalCode,
                    emergencyContactName: user.emergencyContactName,
                    emergencyContactPhone: user.emergencyContactPhone
                },
                system: {
                    createdAt: user.createdAt,
                    lastLogin: user.lastLogin,
                    profileCompletionPercentage: user.profileCompletionPercentage,
                    profileStatus: user.profileStatus,
                    isActive: user.isActive
                },
                vehicles: user.vehicles || []
            }))
        };
    }

    // Validate import file format
    validateImportFile(filePath) {
        const ext = path.extname(filePath).toLowerCase();
        const supportedFormats = ['.csv', '.xlsx', '.xls', '.json'];
        
        if (!supportedFormats.includes(ext)) {
            throw new Error(`Unsupported file format: ${ext}. Supported formats: ${supportedFormats.join(', ')}`);
        }
        
        if (!fs.existsSync(filePath)) {
            throw new Error('File does not exist');
        }
        
        return true;
    }

    // Create import template
    createImportTemplate(format = 'csv') {
        const templateData = [
            {
                username: 'john_doe',
                email: 'john.doe@example.com',
                role: 'user',
                first_name: 'John',
                last_name: 'Doe',
                phone_number: '+919876543210',
                member_id: 'STU001',
                department: 'Computer Science',
                academic_year: '2024',
                batch: 'A',
                section: '1',
                roll_number: 'CS2024001',
                address: '123 Main Street',
                city: 'Hyderabad',
                state: 'Telangana',
                postal_code: '500001',
                emergency_contact_name: 'Jane Doe',
                emergency_contact_phone: '+919876543211'
            }
        ];

        switch (format.toLowerCase()) {
            case 'excel':
                return this.createExcelTemplate(templateData);
            case 'json':
                return JSON.stringify(templateData, null, 2);
            case 'csv':
            default:
                return this.createCSVTemplate(templateData);
        }
    }

    createCSVTemplate(data) {
        const headers = Object.keys(data[0]).join(',');
        const rows = data.map(row => Object.values(row).join(',')).join('\n');
        return headers + '\n' + rows;
    }

    createExcelTemplate(data) {
        const worksheet = xlsx.utils.json_to_sheet(data);
        const workbook = xlsx.utils.book_new();
        xlsx.utils.book_append_sheet(workbook, worksheet, 'Template');
        return workbook;
    }
}

module.exports = ProductionDataService;
