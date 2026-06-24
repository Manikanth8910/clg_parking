// Import required modules
const express = require('express'); // Web framework for routing
const { body, param, query, validationResult } = require('express-validator'); // Validation middleware
const Vehicle = require('../models/Vehicle'); // Vehicle model for database operations
const { sendEmail, emailTemplates } = require('../services/emailService'); // Email service for notifications
const { sendVehicleRegistrationSMS, sendSMS, smsTemplates } = require('../services/smsService'); // SMS service for notifications
const { authenticateToken } = require('../middleware/auth'); // Authentication middleware
const { authorizeAdmin, authorizeRole } = require('../middleware/auth'); // Auth middleware
const contentAnalysisService = require('../services/contentAnalysisService'); // Content analysis service
const emailService = require('../services/emailService'); // Enhanced email service
const { sendWhatsAppMessage, sendWhatsAppImage } = require('../services/whatsappService'); // WhatsApp Service
const db = require('../database'); // Database for logging
const { uploadToCloudinary } = require('../services/cloudinaryService');
const { createViolationTicket, userOwnsVehicle } = require('../services/ticketService');
const path = require('path');

const ALLOWED_IMAGE_EXT = new Set(['.jpg', '.jpeg', '.png', '.gif', '.webp']);
const ALLOWED_IMAGE_MIME = new Set(['image/jpeg', 'image/png', 'image/gif', 'image/webp']);

function validateUploadedImage(file) {
  if (!file) return true;
  const ext = path.extname(file.originalname).toLowerCase();
  if (!ALLOWED_IMAGE_EXT.has(ext) || !ALLOWED_IMAGE_MIME.has(file.mimetype)) {
    throw new Error('Invalid image file type');
  }
  return true;
}

module.exports = (upload) => {
  // Create Express router instance
  const router = express.Router();

  // Apply authentication middleware to all vehicle routes
  router.use(authenticateToken);

  // Validation rules for vehicle data input
  const validateVehicleData = [
    body('vehicle_type').isIn(['car', 'bike']).withMessage('Vehicle type must be car or bike'),
    body('vehicle_number').isLength({ min: 1 }).trim().escape().withMessage('Vehicle number is required'),
    body('owner_name').isLength({ min: 2, max: 100 }).trim().escape().withMessage('Owner name must be between 2-100 characters'),
    body('phone_number').isLength({ min: 10, max: 15 }).trim().escape().withMessage('Phone number must be between 10-15 digits'),
    body('member_id').isLength({ min: 1 }).trim().escape().withMessage('Member ID is required'),
    body('user_type').optional().isIn(['regular', 'staff']).withMessage('User type must be regular or staff'),
    body('department').optional().isString().trim().escape(),
    body('model').optional().isString().trim().escape(),
    body('color').optional().isString().trim().escape(),
    body('is_ev').optional().isBoolean().withMessage('is_ev must be a boolean')
  ];

  // Validation rules for search queries
  const validateSearch = [
    query('q').isLength({ min: 1 }).withMessage('Search query is required')
  ];

  // Middleware to handle validation errors
  const handleValidationErrors = (req, res, next) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }
    next();
  };

  // GET /api/vehicles - Retrieve all vehicles with optional filtering
  router.get('/', async (req, res) => {
    try {
      // Extract pagination parameters from query
      const { limit = 50, offset = 0 } = req.query;
      // Filter by user email for non-admin users, null for admins to see all
      const userEmail = ['admin', 'superadmin', 'security'].includes(req.user.role) ? null : req.user.email;
      console.log('User email from token:', req.user.email);
      console.log('Filtering vehicles by email:', userEmail);
      // Fetch vehicles from database with pagination and filtering
      const vehicles = await Vehicle.findAll(parseInt(limit), parseInt(offset), userEmail);
      console.log('Vehicles fetched:', vehicles);
      res.json(vehicles);
    } catch (error) {
      console.error('Error fetching vehicles:', error);
      res.status(500).json({ error: 'Failed to fetch vehicles' });
    }
  });

  // Import admin authorization middleware
  const { authorizeAdmin, authorizeRole } = require('../middleware/auth');

  // GET /api/vehicles/search?q=query - Search vehicles (admin only)
  router.get('/search', authorizeRole(['admin', 'security', 'superadmin']), validateSearch, handleValidationErrors, async (req, res) => {
    try {
      const { q } = req.query; // Extract search query
      const vehicles = await Vehicle.search(q); // Perform search in database
      res.json(vehicles);
    } catch (error) {
      console.error('Error searching vehicles:', error);
      res.status(500).json({ error: 'Failed to search vehicles' });
    }
  });

  // GET /api/vehicles/stats - Retrieve vehicle statistics
  router.get('/stats', async (req, res) => {
    try {
      const stats = await Vehicle.getStats(); // Get aggregated statistics
      res.json(stats);
    } catch (error) {
      console.error('Error fetching stats:', error);
      res.status(500).json({ error: 'Failed to fetch statistics' });
    }
  });

  // GET /api/vehicles/:id - Retrieve specific vehicle by ID
  router.get('/:id', param('id').isInt().withMessage('ID must be a number'), handleValidationErrors, async (req, res) => {
    try {
      const { id } = req.params; // Extract vehicle ID from URL
      const vehicle = await Vehicle.findById(id); // Find vehicle in database

      if (!vehicle) {
        return res.status(404).json({ error: 'Vehicle not found' });
      }

      if (!userOwnsVehicle(req.user, vehicle) && !['admin', 'superadmin', 'security'].includes(req.user.role)) {
        return res.status(403).json({ error: 'Access denied' });
      }

      res.json(vehicle);
    } catch (error) {
      console.error('Error fetching vehicle:', error);
      res.status(500).json({ error: 'Failed to fetch vehicle' });
    }
  });

  // GET /api/vehicles/search - Search vehicles by multiple fields
  router.get('/search', authorizeRole(['admin', 'security', 'superadmin']), async (req, res) => {
    try {
      const { q } = req.query;
      if (!q) {
        return res.json([]);
      }
      console.log(`🔍 Searching for vehicles with query: "${q}"`);
      const results = await Vehicle.search(q);
      res.json(results);
    } catch (error) {
      console.error('❌ Search error:', error);
      res.status(500).json({ error: 'Search failed' });
    }
  });


  const { MODE, APP_CONFIG } = require('../config');

  // ... existing imports

  // POST /api/vehicles - Create a new vehicle record with enhanced validation and notifications
  router.post('/', validateVehicleData, handleValidationErrors, async (req, res) => {
    try {
      // Override email with authenticated user's email, or use demo email for testing
      const userEmail = req.user.email;
      const vehicleData = { ...req.body, email: userEmail };



      console.log('🚗 Vehicle registration attempt:', {
        vehicle_number: vehicleData.vehicle_number,
        vehicle_type: vehicleData.vehicle_type,
        owner_name: vehicleData.owner_name,
        email: userEmail,
        timestamp: new Date().toISOString()
      });

      const userVehicles = await Vehicle.findAll(1000, 0, userEmail);
      console.log('📊 Current vehicle count:', userVehicles.length);

      // Set limit based on user type (Faculty/Staff: 2, Regular/Student: 1)
      const isStaffOrAdmin = req.user.user_type === 'staff' || req.user.role === 'admin' || req.user.role === 'superadmin';
      const userLimit = isStaffOrAdmin ? 2 : 1;

      if (userVehicles.length >= userLimit) {
        const userGroup = isStaffOrAdmin ? 'Faculty/Staff' : 'Student/Regular';
        console.log(`❌ Max vehicles limit (${userLimit}) reached for ${userGroup}:`, userEmail);
        return res.status(400).json({ error: `Maximum of ${userLimit} vehicle(s) allowed for ${userGroup} users.` });
      }

      const existingVehicle = await Vehicle.findByVehicleNumber(vehicleData.vehicle_number);
      if (existingVehicle) {
        console.log('❌ Duplicate vehicle number:', vehicleData.vehicle_number);
        return res.status(409).json({ error: 'Vehicle number already registered' });
      }

      console.log('✅ All validations passed, creating vehicle...');
      const newVehicle = await Vehicle.create(vehicleData);
      console.log('✅ Vehicle registered successfully:', {
        id: newVehicle.id,
        vehicle_number: newVehicle.vehicle_number
      });

      try {
        await emailService.sendVehicleRegistrationEmail(userEmail, vehicleData.owner_name, vehicleData);
        console.log('✅ Confirmation email sent to:', userEmail);
      } catch (emailError) {
        console.error('⚠️ Failed to send confirmation email:', emailError.message);
      }

      try {
        await emailService.sendAdminNotification(vehicleData, userEmail);
        console.log('✅ Admin notification sent');
      } catch (adminEmailError) {
        console.error('⚠️ Failed to send admin notification:', adminEmailError.message);
      }

      if (vehicleData.phone_number) {
        try {
          await sendVehicleRegistrationSMS(vehicleData.phone_number, vehicleData.vehicle_number);
          console.log('✅ Confirmation SMS sent to:', vehicleData.phone_number);
        } catch (smsError) {
          console.error('⚠️ Failed to send confirmation SMS:', smsError.message);
        }
      }

      res.status(201).json(newVehicle);
    } catch (error) {
      console.error('❌ Vehicle registration error:', error);
      console.error('❌ Error stack:', error.stack);
      res.status(500).json({
        error: 'Failed to create vehicle.',
        details: error.message,
        stack: process.env.NODE_ENV === 'development' ? error.stack : undefined
      });
    }
  });

  // PUT /api/vehicles/:id - Update an existing vehicle record
  router.put('/:id', [
    param('id').isInt().withMessage('ID must be a number'), // Validate ID parameter
    ...validateVehicleData // Include vehicle data validation
  ], handleValidationErrors, async (req, res) => {
    try {
      console.log('🔄 Vehicle update attempt:', {
        id: req.params.id,
        user: req.user?.email,
        updateData: req.body,
        timestamp: new Date().toISOString()
      });

      const { id } = req.params; // Extract vehicle ID from URL
      const updateData = req.body; // Extract update data from request body

      // Verify vehicle exists before updating
      const existingVehicle = await Vehicle.findById(id);
      if (!existingVehicle) {
        console.log('❌ Vehicle not found for update:', id);
        return res.status(404).json({ error: 'Vehicle not found' });
      }

      if (!userOwnsVehicle(req.user, existingVehicle)) {
        return res.status(403).json({ error: 'You can only modify your own vehicles' });
      }

      // Check for duplicate vehicle number if being updated
      if (updateData.vehicle_number && updateData.vehicle_number !== existingVehicle.vehicle_number) {
        const duplicateVehicle = await Vehicle.findByVehicleNumber(updateData.vehicle_number);
        if (duplicateVehicle) {
          console.log('❌ Duplicate vehicle number on update:', updateData.vehicle_number);
          return res.status(409).json({ error: 'Vehicle number already registered' });
        }
      }

      console.log('✅ Update validations passed, updating vehicle...');
      // Update vehicle in database
      const updatedVehicle = await Vehicle.update(id, updateData);
      console.log('✅ Vehicle updated successfully:', id);
      res.json(updatedVehicle);
    } catch (error) {
      console.error('❌ Vehicle update error:', error);
      res.status(500).json({ error: 'Failed to update vehicle. Please try again.' });
    }
  });

  // DELETE /api/vehicles/:id - Remove a vehicle record
  router.delete('/:id', param('id').isInt().withMessage('ID must be a number'), handleValidationErrors, async (req, res) => {
    try {
      const { id } = req.params; // Extract vehicle ID from URL

      // Verify vehicle exists before deletion
      const existingVehicle = await Vehicle.findById(id);
      if (!existingVehicle) {
        return res.status(404).json({ error: 'Vehicle not found' });
      }

      if (!userOwnsVehicle(req.user, existingVehicle)) {
        return res.status(403).json({ error: 'You can only delete your own vehicles' });
      }

      // Delete vehicle from database
      await Vehicle.delete(id);
      res.json({ message: 'Vehicle deleted successfully' });
    } catch (error) {
      console.error('Error deleting vehicle:', error);
      res.status(500).json({ error: 'Failed to delete vehicle' });
    }
  });

  // POST /api/vehicles/notify-parking - Send parking violation notification (admin only)
  router.post('/notify-parking', authorizeAdmin, [
    body('vehicleId').isInt().withMessage('Vehicle ID is required'),
  ], handleValidationErrors, async (req, res) => {
    try {
      const { vehicleId } = req.body;

      const vehicle = await Vehicle.findById(vehicleId);
      if (!vehicle) {
        return res.status(404).json({ error: 'Vehicle not found' });
      }

      await emailService.sendParkingViolationEmail(
        vehicle.email,
        vehicle.owner_name,
        vehicle.vehicle_number,
        'Wrong Parking',
        'Your vehicle was flagged for wrong parking. Please move it immediately.'
      );

      // Also send SMS if phone is available
      if (vehicle.phone_number) {
        try {
          await sendSMS(vehicle.phone_number, smsTemplates.generalNotification, 'Your vehicle was flagged for wrong parking. Please move it immediately.');
        } catch (smsError) {
          console.error('Failed to send SMS from legacy endpoint:', smsError.message);
        }
      }

      console.log(`Parking violation notification sent for vehicle ${vehicle.vehicle_number}`);
      res.json({ message: 'Notification sent successfully' });
    } catch (error) {
      console.error('Parking notification error:', error);
      res.status(500).json({ error: 'Failed to send notification' });
    }
  });

  // GET /api/vehicles/violations/all - Retrieve all violation logs (Admin/Security/Superadmin)
  router.get('/violations/all', authorizeRole(['admin', 'security', 'superadmin']), async (req, res) => {
    try {
      const sql = `
        SELECT vl.*, u.username as reported_by
        FROM violation_logs vl
        LEFT JOIN users u ON vl.security_user_id = u.id
        ORDER BY vl.created_at DESC
      `;
      db.all(sql, [], (err, rows) => {
        if (err) {
          console.error('Error fetching violation logs:', err);
          return res.status(500).json({ error: 'Failed to fetch logs' });
        }
        res.json(rows);
      });
    } catch (error) {
      console.error('Violations fetch error:', error);
      res.status(500).json({ error: 'Server error' });
    }
  });

  // GET /api/vehicles/violations/active - Retrieve active violation logs (Ticket Status not CLOSED/VERIFIED)
  router.get('/violations/active', authorizeRole(['admin', 'security', 'superadmin']), async (req, res) => {
    try {
      const sql = `
        SELECT vl.*, v.model, v.color, v.owner_name as db_owner
        FROM violation_logs vl
        LEFT JOIN vehicles v ON vl.vehicle_number = v.vehicle_number
        WHERE vl.ticket_status NOT IN ('CLOSED', 'VERIFIED') OR vl.ticket_status IS NULL
        ORDER BY vl.created_at DESC
      `;
      db.all(sql, [], (err, rows) => {
        if (err) {
          console.error('Error fetching active violations:', err);
          return res.status(500).json({ error: 'Failed to fetch logs' });
        }
        res.json(rows);
      });
    } catch (error) {
      console.error('Violations fetch error:', error);
      res.status(500).json({ error: 'Server error' });
    }
  });

  // POST /api/vehicles/notify-owner - Send violation notification via WhatsApp (Admin/Security)
  router.post('/notify-owner', authorizeRole(['admin', 'security', 'superadmin']), upload.single('image'), async (req, res) => {
    try {
      const { vehicle_number, issue_type, message_text, location } = req.body;
      const imageFile = req.file;
      validateUploadedImage(imageFile);

      const vehicle = await Vehicle.findByVehicleNumber(vehicle_number);
      if (!vehicle) return res.status(404).json({ error: 'Vehicle not found' });

      let imageUrl = null;
      if (imageFile) {
        const cloudinaryResult = await uploadToCloudinary(imageFile.path);
        imageUrl = cloudinaryResult?.url || `${process.env.API_PUBLIC_URL || ''}/uploads/${imageFile.filename}`;
      }

      const ticketId = await createViolationTicket({
        vehicle,
        securityUserId: req.user.id,
        issueType: issue_type,
        message: message_text,
        imageUrl,
        location,
        channels: {
          whatsappImage: !!imageUrl,
          whatsappText: !imageUrl && !!vehicle.phone_number,
          email: !!vehicle.email,
          sms: !!vehicle.phone_number,
        },
      });

      res.json({
        success: true,
        message: 'Violation ticket created and notifications queued',
        ticketId,
      });
    } catch (error) {
      console.error('Notification Error:', error);
      res.status(500).json({ error: error.message || 'Failed to send notification' });
    }
  });

  // POST /api/vehicles/violations/:id/status - Update ticket status (Admin/Security only)
  router.post('/violations/:id/status', authorizeRole(['admin', 'security', 'superadmin']), [
    param('id').isInt().withMessage('ID must be a number'),
    body('status').isIn(['OPENED', 'ACKNOWLEDGED', 'CLOSED', 'VERIFIED']).withMessage('Invalid status')
  ], handleValidationErrors, async (req, res) => {
    try {
      const { id } = req.params;
      const { status } = req.body;

      // Fetch violation log before updating so we have owner details
      const violation = await new Promise((resolve, reject) => {
        db.get(`SELECT vl.*, v.email as owner_email FROM violation_logs vl LEFT JOIN vehicles v ON vl.vehicle_number = v.vehicle_number WHERE vl.id = ?`, [id], (err, row) => {
          if (err) reject(err); else resolve(row);
        });
      });

      if (!violation) return res.status(404).json({ error: 'Violation log not found' });



      const normalizedStatus = { OPENED: 'OPEN', VERIFIED: 'CLOSED' }[status] || status;
      const sql = `UPDATE violation_logs SET ticket_status = ? WHERE id = ?`;
      db.run(sql, [status, id], async function(err) {
        if (err) {
          console.error('Error updating status:', err);
          return res.status(500).json({ error: 'Failed to update status' });
        }

        if (violation.ticket_id) {
          db.run(`UPDATE tickets SET status = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?`, [normalizedStatus, violation.ticket_id]);
          db.run(`INSERT INTO ticket_transitions (ticket_id, from_status, to_status, performed_by) VALUES (?, ?, ?, ?)`,
            [violation.ticket_id, violation.ticket_status, normalizedStatus, req.user.id]);
        }

        // Send closure email when admin/superadmin closes or verifies a ticket
        if ((status === 'CLOSED' || status === 'VERIFIED') && violation.owner_email) {
          try {
            const recipientEmail = violation.owner_email;
            const isVerified = status === 'VERIFIED';
            const subject = isVerified
              ? `✅ Parking Violation Resolved — ${violation.vehicle_number}`
              : `🔒 Parking Ticket Closed — ${violation.vehicle_number}`;

            const htmlContent = `
              <!DOCTYPE html>
              <html>
              <head><meta name="viewport" content="width=device-width, initial-scale=1.0"></head>
              <body style="font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; background-color: #f4f7fa; margin: 0; padding: 0;">
                <div style="max-width: 600px; margin: 20px auto; background: #ffffff; border-radius: 16px; overflow: hidden; box-shadow: 0 4px 12px rgba(0,0,0,0.1);">
                  <div style="background-color: ${isVerified ? '#16a34a' : '#1d4ed8'}; color: #ffffff; padding: 30px; text-align: center;">
                    <h1 style="margin: 0; font-size: 22px;">${isVerified ? '✅ Issue Resolved' : '🔒 Ticket Closed'}</h1>
                    <p style="margin: 8px 0 0; opacity: 0.9;">Vehicle: ${violation.vehicle_number}</p>
                  </div>
                  <div style="padding: 36px 30px;">
                    <p style="font-size: 16px; color: #1e293b;">Dear <strong>${violation.owner_name}</strong>,</p>
                    <p style="color: #475569; line-height: 1.7;">
                      ${isVerified
                        ? 'We are pleased to inform you that the parking violation reported for your vehicle has been <strong>verified and resolved</strong> by our security team. No further action is required on your part.'
                        : 'This is to inform you that the parking violation ticket raised for your vehicle has been <strong>officially closed</strong> by the campus administration. Please ensure compliance with parking regulations going forward to avoid future notices.'}
                    </p>

                    <div style="background: #f8fafc; border-left: 4px solid ${isVerified ? '#16a34a' : '#1d4ed8'}; border-radius: 8px; padding: 20px; margin: 24px 0;">
                      <h3 style="margin: 0 0 12px; color: #1e293b; font-size: 15px;">Ticket Summary</h3>
                      <table style="width: 100%; font-size: 14px; color: #475569; border-collapse: collapse;">
                        <tr><td style="padding: 4px 0; width: 40%;">Vehicle Number:</td><td style="font-weight: 600; color: #1e293b;">${violation.vehicle_number}</td></tr>
                        <tr><td style="padding: 4px 0;">Violation Type:</td><td style="font-weight: 600; color: #1e293b;">${(violation.issue_type || '').replace(/_/g, ' ')}</td></tr>
                        <tr><td style="padding: 4px 0;">Location:</td><td style="font-weight: 600; color: #1e293b;">${violation.location || 'Campus'}</td></tr>
                        <tr><td style="padding: 4px 0;">Status:</td><td><span style="background: ${isVerified ? '#dcfce7' : '#dbeafe'}; color: ${isVerified ? '#16a34a' : '#1d4ed8'}; padding: 2px 10px; border-radius: 20px; font-weight: 600;">${status}</span></td></tr>
                        <tr><td style="padding: 4px 0;">Closed On:</td><td style="font-weight: 600; color: #1e293b;">${new Date().toLocaleDateString('en-IN', { day: '2-digit', month: 'long', year: 'numeric' })}</td></tr>
                      </table>
                    </div>

                    <p style="color: #475569; line-height: 1.7;">
                      Thank you for your cooperation. If you have any questions or concerns regarding this notice, please contact the campus security office.
                    </p>

                    <div style="text-align: center; margin-top: 28px;">
                      <a href="${process.env.FRONTEND_URL || 'http://localhost:3202'}/login"
                        style="display: inline-block; background-color: ${isVerified ? '#16a34a' : '#1d4ed8'}; color: #ffffff; padding: 12px 28px; border-radius: 8px; text-decoration: none; font-weight: 600; font-size: 15px;">
                        View My Vehicles
                      </a>
                    </div>
                  </div>
                  <div style="background: #f8fafc; padding: 20px; text-align: center; color: #94a3b8; font-size: 12px;">
                    <p style="margin: 0;">© ${new Date().getFullYear()} VNRVJIET Smart Parking System</p>
                    <p style="margin: 4px 0 0;">This is an automated message. Please do not reply to this email.</p>
                  </div>
                </div>
              </body>
              </html>
            `;

            const nodemailer = require('nodemailer');
            const transporter = nodemailer.createTransport({
              service: 'gmail',
              auth: { user: process.env.ADMIN_EMAIL, pass: process.env.ADMIN_PASS }
            });
            await transporter.sendMail({
              from: `VNR Parking <${process.env.ADMIN_EMAIL}>`,
              to: recipientEmail,
              subject,
              html: htmlContent
            });
            console.log(`✅ Closure email sent to ${recipientEmail} for ticket ${id}`);
          } catch (emailErr) {
            console.error('⚠️ Failed to send closure email:', emailErr.message);
          }
        }

        res.json({ message: 'Ticket status updated successfully', status });
      });
    } catch (error) {
      console.error('Status update error:', error);
      res.status(500).json({ error: 'Server error' });
    }
  });

  return router;
};
