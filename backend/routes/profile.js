// Profile Management Routes
const express = require('express');
const UserProfile = require('../models/UserProfile');
const { body, validationResult } = require('express-validator');
const multer = require('multer');
const path = require('path');
const fs = require('fs');

const router = express.Router();
const userProfile = new UserProfile();

// Configure multer for file uploads
const storage = multer.diskStorage({
    destination: function (req, file, cb) {
        const uploadDir = './uploads/profiles';
        if (!fs.existsSync(uploadDir)) {
            fs.mkdirSync(uploadDir, { recursive: true });
        }
        cb(null, uploadDir);
    },
    filename: function (req, file, cb) {
        const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
        cb(null, 'profile-' + req.user.id + '-' + uniqueSuffix + path.extname(file.originalname));
    }
});

const upload = multer({ 
    storage: storage,
    limits: { fileSize: 5 * 1024 * 1024 }, // 5MB limit
    fileFilter: (req, file, cb) => {
        const allowedTypes = /jpeg|jpg|png|gif/;
        const extname = allowedTypes.test(path.extname(file.originalname).toLowerCase());
        const mimetype = allowedTypes.test(file.mimetype);
        
        if (mimetype && extname) {
            return cb(null, true);
        } else {
            cb(new Error('Only image files are allowed'));
        }
    }
});

// Middleware to get user profile data
const getUserProfile = async (req, res, next) => {
    try {
        const profile = await userProfile.getCompleteProfile(req.user.id);
        if (!profile) {
            return res.status(404).json({ error: 'Profile not found' });
        }
        req.profile = profile;
        next();
    } catch (error) {
        res.status(500).json({ error: 'Failed to fetch profile' });
    }
};

// Get complete user profile
router.get('/complete', getUserProfile, async (req, res) => {
    try {
        const preferences = await userProfile.getUserPreferences(req.user.id);
        const activity = await userProfile.getUserActivity(req.user.id, 10); // Last 10 activities
        
        res.json({
            profile: req.profile,
            preferences,
            recentActivity: activity,
            profileCompletion: req.profile.profile_completion_percentage,
            profileStatus: req.profile.profile_status
        });
    } catch (error) {
        res.status(500).json({ error: 'Failed to fetch complete profile' });
    }
});

// Update user profile
router.put('/update', [
    body('username').optional().isLength({ min: 3 }).withMessage('Username must be at least 3 characters'),
    body('firstName').optional().isLength({ min: 2 }).withMessage('First name must be at least 2 characters'),
    body('lastName').optional().isLength({ min: 2 }).withMessage('Last name must be at least 2 characters'),
    body('phoneNumber').optional().isMobilePhone('any').withMessage('Please provide a valid phone number'),
    body('emergencyContactPhone').optional().isMobilePhone('any').withMessage('Please provide a valid emergency contact number'),
    body('dateOfBirth').optional().isISO8601().withMessage('Please provide a valid date of birth'),
    body('address').optional().isLength({ min: 5 }).withMessage('Address must be at least 5 characters'),
    body('city').optional().isLength({ min: 2 }).withMessage('City must be at least 2 characters'),
    body('state').optional().isLength({ min: 2 }).withMessage('State must be at least 2 characters'),
    body('postalCode').optional().isPostalCode('IN').withMessage('Please provide a valid postal code')
], async (req, res) => {
    try {
        const errors = validationResult(req);
        if (!errors.isEmpty()) {
            return res.status(400).json({ errors: errors.array() });
        }

        const profileData = {
            id: req.user.id,
            username: req.body.username,
            email: req.user.email,
            role: req.user.role,
            phoneNumber: req.body.phoneNumber,
            memberId: req.body.memberId,
            department: req.body.department,
            firstName: req.body.firstName,
            lastName: req.body.lastName,
            dateOfBirth: req.body.dateOfBirth,
            gender: req.body.gender,
            address: req.body.address,
            city: req.body.city,
            state: req.body.state,
            postalCode: req.body.postalCode,
            emergencyContactName: req.body.emergencyContactName,
            emergencyContactPhone: req.body.emergencyContactPhone,
            emergencyContactRelation: req.body.emergencyContactRelation,
            academicYear: req.body.academicYear,
            batch: req.body.batch,
            section: req.body.section,
            rollNumber: req.body.rollNumber,
            employeeId: req.body.employeeId,
            designation: req.body.designation,
            workDepartment: req.body.workDepartment
        };

        const result = await userProfile.createUpdateProfile(profileData);
        
        // Log activity
        await userProfile.logActivity(
            req.user.id,
            'profile_update',
            'Updated profile information',
            req.ip,
            req.get('User-Agent')
        );

        res.json({
            message: 'Profile updated successfully',
            profileCompletion: result.profileCompletion,
            profileStatus: result.profileStatus
        });
    } catch (error) {
        res.status(500).json({ error: 'Failed to update profile' });
    }
});

// Upload profile picture
router.post('/upload-picture', upload.single('profilePicture'), async (req, res) => {
    try {
        if (!req.file) {
            return res.status(400).json({ error: 'No file uploaded' });
        }

        const profilePictureUrl = `/uploads/profiles/${req.file.filename}`;
        
        // Update user profile with picture URL
        await userProfile.createUpdateProfile({
            id: req.user.id,
            profilePicture: profilePictureUrl
        });

        // Log activity
        await userProfile.logActivity(
            req.user.id,
            'profile_picture_upload',
            'Uploaded new profile picture',
            req.ip,
            req.get('User-Agent')
        );

        res.json({
            message: 'Profile picture uploaded successfully',
            profilePictureUrl
        });
    } catch (error) {
        res.status(500).json({ error: 'Failed to upload profile picture' });
    }
});

// Get user preferences
router.get('/preferences', async (req, res) => {
    try {
        const preferences = await userProfile.getUserPreferences(req.user.id);
        res.json(preferences);
    } catch (error) {
        res.status(500).json({ error: 'Failed to fetch preferences' });
    }
});

// Update user preferences
router.put('/preferences', [
    body('notificationEmail').optional().isBoolean(),
    body('notificationSms').optional().isBoolean(),
    body('notificationWhatsapp').optional().isBoolean(),
    body('language').optional().isIn(['en', 'hi', 'te', 'ta']),
    body('timezone').optional().isString(),
    body('theme').optional().isIn(['light', 'dark']),
    body('emailFrequency').optional().isIn(['immediate', 'daily', 'weekly']),
    body('parkingReminder').optional().isBoolean(),
    body('violationAlert').optional().isBoolean()
], async (req, res) => {
    try {
        const errors = validationResult(req);
        if (!errors.isEmpty()) {
            return res.status(400).json({ errors: errors.array() });
        }

        const preferences = {
            notificationEmail: req.body.notificationEmail,
            notificationSms: req.body.notificationSms,
            notificationWhatsapp: req.body.notificationWhatsapp,
            language: req.body.language,
            timezone: req.body.timezone,
            theme: req.body.theme,
            emailFrequency: req.body.emailFrequency,
            parkingReminder: req.body.parkingReminder,
            violationAlert: req.body.violationAlert
        };

        await userProfile.updatePreferences(req.user.id, preferences);

        // Log activity
        await userProfile.logActivity(
            req.user.id,
            'preferences_update',
            'Updated notification preferences',
            req.ip,
            req.get('User-Agent')
        );

        res.json({ message: 'Preferences updated successfully' });
    } catch (error) {
        res.status(500).json({ error: 'Failed to update preferences' });
    }
});

// Get user activity log
router.get('/activity', async (req, res) => {
    try {
        const limit = parseInt(req.query.limit) || 20;
        const offset = parseInt(req.query.offset) || 0;
        
        const activities = await userProfile.getUserActivity(req.user.id, limit, offset);
        res.json(activities);
    } catch (error) {
        res.status(500).json({ error: 'Failed to fetch activity log' });
    }
});

// Export user data
router.get('/export', async (req, res) => {
    try {
        const exportData = await userProfile.exportUserData(req.user.id);
        
        // Log activity
        await userProfile.logActivity(
            req.user.id,
            'data_export',
            'Exported personal data',
            req.ip,
            req.get('User-Agent')
        );

        res.json({
            message: 'Data exported successfully',
            data: exportData
        });
    } catch (error) {
        res.status(500).json({ error: 'Failed to export data' });
    }
});

// Import production data (admin only)
router.post('/import-production', [
    body('userData').notEmpty().withMessage('User data is required'),
    body('overwrite').optional().isBoolean()
], async (req, res) => {
    try {
        // Check if user is admin
        if (req.user.role !== 'admin' && req.user.role !== 'superadmin') {
            return res.status(403).json({ error: 'Admin access required' });
        }

        const errors = validationResult(req);
        if (!errors.isEmpty()) {
            return res.status(400).json({ errors: errors.array() });
        }

        const { userData, overwrite } = req.body;
        
        const result = await userProfile.importProductionData(userData);
        
        // Log activity
        await userProfile.logActivity(
            req.user.id,
            'data_import',
            `Imported production data for user: ${userData.email}`,
            req.ip,
            req.get('User-Agent')
        );

        res.json({
            message: 'Production data imported successfully',
            result
        });
    } catch (error) {
        res.status(500).json({ error: 'Failed to import production data' });
    }
});

// Get profile completion status
router.get('/completion-status', async (req, res) => {
    try {
        const profile = await userProfile.getCompleteProfile(req.user.id);
        
        const requiredFields = [
            { field: 'first_name', label: 'First Name', value: profile.first_name },
            { field: 'last_name', label: 'Last Name', value: profile.last_name },
            { field: 'phone_number', label: 'Phone Number', value: profile.phone_number },
            { field: 'address', label: 'Address', value: profile.address },
            { field: 'city', label: 'City', value: profile.city },
            { field: 'state', label: 'State', value: profile.state },
            { field: 'emergency_contact_name', label: 'Emergency Contact Name', value: profile.emergency_contact_name },
            { field: 'emergency_contact_phone', label: 'Emergency Contact Phone', value: profile.emergency_contact_phone }
        ];

        const completedFields = requiredFields.filter(field => field.value && field.value.trim());
        const completionPercentage = Math.min(100, (completedFields.length / requiredFields.length) * 100);

        res.json({
            completionPercentage,
            profileStatus: completionPercentage >= 80 ? 'complete' : 'incomplete',
            requiredFields: requiredFields.map(field => ({
                ...field,
                completed: field.value && field.value.trim()
            }))
        });
    } catch (error) {
        res.status(500).json({ error: 'Failed to fetch completion status' });
    }
});

module.exports = router;
