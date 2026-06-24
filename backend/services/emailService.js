const nodemailer = require('nodemailer');
const fs = require('fs');
const path = require('path');

let cachedTransporter = null;

const createTransporter = () => {
  if (cachedTransporter) return cachedTransporter;
  cachedTransporter = nodemailer.createTransport({
    service: 'gmail',
    auth: {
      user: process.env.ADMIN_EMAIL,
      pass: process.env.ADMIN_PASS,
    },
    pool: true,
    maxConnections: 3,
  });
  return cachedTransporter;
};

// Helper to load and compile template
const loadTemplate = (templateName, data) => {
  try {
    const templatePath = path.join(__dirname, '../templates/email', `${templateName}.html`);
    let template = fs.readFileSync(templatePath, 'utf8');

    // Replace placeholders
    Object.keys(data).forEach(key => {
      const regex = new RegExp(`{{${key}}}`, 'g');
      template = template.replace(regex, data[key]);
    });

    return template;
  } catch (error) {
    console.error(`Error loading template ${templateName}:`, error);
    throw error;
  }
};

class EmailService {
  async sendRawEmail(email, subject, html) {
    try {
      const transporter = createTransporter();
      const result = await transporter.sendMail({
        from: process.env.ADMIN_EMAIL,
        to: email,
        subject,
        html,
      });
      return { success: true, messageId: result.messageId };
    } catch (error) {
      console.error('sendRawEmail error:', error);
      return { success: false, error: error.message };
    }
  }

  /**
   * Send welcome email to new user
   * @param {string} email - User's email
   * @param {string} name - User's name
   */
  async sendWelcomeEmail(email, name) {
    try {
      const transporter = createTransporter();

      const mailOptions = {
        from: process.env.ADMIN_EMAIL,
        to: email,
        subject: 'Welcome to VNR Parking System',
        html: `
          <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
            <h2 style="color: #2563eb;">Welcome to VNR Parking System, ${name}!</h2>
            <p>Thank you for registering with us. Your account has been successfully created.</p>
            <p>You can now:</p>
            <ul>
              <li>Register your vehicles for parking</li>
              <li>View your parking history</li>
              <li>Manage your vehicle information</li>
            </ul>
            <p>If you have any questions, please contact our support team.</p>
            <br>
            <p>Best regards,<br>VNR Parking Team</p>
          </div>
        `
      };

      const result = await transporter.sendMail(mailOptions);
      console.log('Welcome email sent successfully:', result.messageId);
      return { success: true, messageId: result.messageId };
    } catch (error) {
      console.error('Error sending welcome email:', error);
      return { success: false, error: error.message };
    }
  }

  /**
   * Send vehicle registration confirmation email
   * @param {string} email - User's email
   * @param {string} name - User's name
   * @param {Object} vehicleData - Vehicle information
   */
  async sendVehicleRegistrationEmail(email, name, vehicleData) {
    try {
      const transporter = createTransporter();

      const mailOptions = {
        from: process.env.ADMIN_EMAIL,
        to: email,
        subject: 'Vehicle Registration Confirmation - VNR Parking',
        html: `
          <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
            <h2 style="color: #2563eb;">Vehicle Registration Confirmed</h2>
            <p>Dear ${name},</p>
            <p>Your vehicle has been successfully registered in our parking system.</p>

            <div style="background-color: #f8f9fa; padding: 20px; border-radius: 8px; margin: 20px 0;">
              <h3 style="margin-top: 0; color: #2563eb;">Vehicle Details:</h3>
              <p><strong>Vehicle Type:</strong> ${vehicleData.vehicle_type}</p>
              <p><strong>Vehicle Number:</strong> ${vehicleData.vehicle_number}</p>
              <p><strong>Model:</strong> ${vehicleData.model || 'Not specified'}</p>
              <p><strong>Color:</strong> ${vehicleData.color || 'Not specified'}</p>
              <p><strong>Electric Vehicle:</strong> ${vehicleData.is_ev ? 'Yes' : 'No'}</p>
              <p><strong>Registration Date:</strong> ${new Date().toLocaleDateString()}</p>
            </div>

            <p>You will receive notifications about parking availability and important updates.</p>

            <br>
            <p>Best regards,<br>VNR Parking Team</p>
          </div>
        `
      };

      const result = await transporter.sendMail(mailOptions);
      console.log('Vehicle registration email sent successfully:', result.messageId);
      return { success: true, messageId: result.messageId };
    } catch (error) {
      console.error('Error sending vehicle registration email:', error);
      return { success: false, error: error.message };
    }
  }

  /**
   * Send admin notification for new vehicle registration
   * @param {Object} vehicleData - Vehicle information
   * @param {string} userEmail - User's email
   */
  async sendAdminNotification(vehicleData, userEmail) {
    try {
      const transporter = createTransporter();

      const mailOptions = {
        from: process.env.ADMIN_EMAIL,
        to: process.env.ADMIN_EMAIL, // Send to admin
        subject: 'New Vehicle Registration - Admin Notification',
        html: `
          <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
            <h2 style="color: #dc2626;">New Vehicle Registration</h2>
            <p>A new vehicle has been registered in the system.</p>

            <div style="background-color: #fef2f2; padding: 20px; border-radius: 8px; margin: 20px 0; border-left: 4px solid #dc2626;">
              <h3 style="margin-top: 0; color: #dc2626;">Registration Details:</h3>
              <p><strong>User Email:</strong> ${userEmail}</p>
              <p><strong>Vehicle Type:</strong> ${vehicleData.vehicle_type}</p>
              <p><strong>Vehicle Number:</strong> ${vehicleData.vehicle_number}</p>
              <p><strong>Owner Name:</strong> ${vehicleData.owner_name}</p>
              <p><strong>Model:</strong> ${vehicleData.model || 'Not specified'}</p>
              <p><strong>Color:</strong> ${vehicleData.color || 'Not specified'}</p>
              <p><strong>Electric Vehicle:</strong> ${vehicleData.is_ev ? 'Yes' : 'No'}</p>
              <p><strong>Employee/Student ID:</strong> ${vehicleData.employee_student_id}</p>
              <p><strong>Registration Date:</strong> ${new Date().toLocaleDateString()}</p>
            </div>

            <p>Please review and approve the registration if needed.</p>

            <br>
            <p>VNR Parking System</p>
          </div>
        `
      };

      const result = await transporter.sendMail(mailOptions);
      console.log('Admin notification sent successfully:', result.messageId);
      return { success: true, messageId: result.messageId };
    } catch (error) {
      console.error('Error sending admin notification:', error);
      return { success: false, error: error.message };
    }
  }

  /**
   * Send status update notification
   * @param {string} email - User's email
   * @param {string} name - User's name
   * @param {string} vehicleNumber - Vehicle number
   * @param {string} status - New status
   * @param {string} message - Additional message
   */
  async sendStatusUpdateEmail(email, name, vehicleNumber, status, message = '') {
    try {
      const transporter = createTransporter();

      const mailOptions = {
        from: process.env.ADMIN_EMAIL,
        to: email,
        subject: `Vehicle Status Update - ${vehicleNumber}`,
        html: `
          <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
            <h2 style="color: #2563eb;">Vehicle Status Update</h2>
            <p>Dear ${name},</p>
            <p>The status of your vehicle <strong>${vehicleNumber}</strong> has been updated.</p>

            <div style="background-color: #f0f9ff; padding: 20px; border-radius: 8px; margin: 20px 0; border-left: 4px solid #2563eb;">
              <h3 style="margin-top: 0; color: #2563eb;">Status Information:</h3>
              <p><strong>New Status:</strong> <span style="font-weight: bold; color: ${status === 'approved' ? '#16a34a' : status === 'rejected' ? '#dc2626' : '#ca8a04'};">${status.toUpperCase()}</span></p>
              <p><strong>Vehicle:</strong> ${vehicleNumber}</p>
              <p><strong>Update Date:</strong> ${new Date().toLocaleDateString()}</p>
              ${message ? `<p><strong>Message:</strong> ${message}</p>` : ''}
            </div>

            ${status === 'approved' ?
            '<p style="color: #16a34a; font-weight: bold;">Your vehicle is now eligible for parking services.</p>' :
            status === 'rejected' ?
              '<p style="color: #dc2626;">Please contact support if you have questions about this decision.</p>' :
              '<p>Your registration is being processed.</p>'
          }

            <br>
            <p>Best regards,<br>VNR Parking Team</p>
          </div>
        `
      };

      const result = await transporter.sendMail(mailOptions);
      console.log('Status update email sent successfully:', result.messageId);
      return { success: true, messageId: result.messageId };
    } catch (error) {
      console.error('Error sending status update email:', error);
      return { success: false, error: error.message };
    }
  }

  /**
   * Send password reset email
   * @param {string} email - User's email
   * @param {string} resetToken - Password reset token
   */
  async sendPasswordResetEmail(email, resetToken) {
    try {
      const transporter = createTransporter();
      const resetUrl = `${process.env.FRONTEND_URL}/reset-password?token=${resetToken}`;

      const htmlContent = loadTemplate('password-reset', {
        resetUrl // Replaces {{resetUrl}}
      });

      const mailOptions = {
        from: process.env.ADMIN_EMAIL,
        to: email,
        subject: 'Password Reset Request - VNR Parking',
        html: htmlContent
      };

      const result = await transporter.sendMail(mailOptions);
      console.log('Password reset email sent successfully:', result.messageId);
      return { success: true, messageId: result.messageId };
    } catch (error) {
      console.error('Error sending password reset email:', error);
      return { success: false, error: error.message };
    }
  }

  /**
   * Send parking violation notification
   * @param {string} email - User's email
   * @param {string} name - User's name
   * @param {string} vehicleNumber - Vehicle number
   */
  async sendParkingViolationEmail(email, name, vehicleNumber, issueType, messageText, imageUrl = null) {
    try {
      const transporter = createTransporter();
      
      const brandingColor = '#1d4ed8'; // VNR Blue
      const warningColor = '#dc2626'; // Alert Red

      const htmlContent = `
        <!DOCTYPE html>
        <html>
        <head>
          <meta name="viewport" content="width=device-width, initial-scale=1.0">
          <style>
            body { font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; background-color: #f4f7fa; margin: 0; padding: 0; }
            .container { max-width: 600px; margin: 20px auto; background-color: #ffffff; border-radius: 16px; overflow: hidden; box-shadow: 0 4px 12px rgba(0,0,0,0.1); }
            .header { background-color: ${brandingColor}; color: #ffffff; padding: 30px; text-align: center; }
            .content { padding: 40px 30px; }
            .alert-box { background-color: #fef2f2; border-left: 5px solid ${warningColor}; padding: 20px; border-radius: 8px; margin: 20px 0; }
            .vehicle-badge { display: inline-block; background-color: #e2e8f0; padding: 4px 12px; border-radius: 6px; font-family: monospace; font-weight: bold; color: #1e293b; font-size: 18px; border: 1px solid #cbd5e1; }
            .evidence-img { width: 100%; border-radius: 12px; margin-top: 20px; border: 1px solid #e2e8f0; }
            .footer { background-color: #f8fafc; padding: 20px; text-align: center; color: #64748b; font-size: 12px; }
            .button { display: inline-block; background-color: ${brandingColor}; color: #ffffff !important; padding: 12px 24px; border-radius: 8px; text-decoration: none; font-weight: bold; margin-top: 20px; }
          </style>
        </head>
        <body>
          <div class="container">
            <div class="header">
              <h1 style="margin:0; font-size: 24px;">Security Alert: ${vehicleNumber}</h1>
            </div>
            <div class="content">
              <p>Dear <strong>${name}</strong>,</p>
              <p>Our security team has flagged an issue regarding your vehicle.</p>
              
              <div class="alert-box">
                <h3 style="color: ${warningColor}; margin-top: 0;">Violation: ${issueType?.replace('_', ' ')}</h3>
                <p style="margin-bottom: 0;"><strong>Security Note:</strong> ${messageText}</p>
              </div>

              <p>Vehicle Details: <span class="vehicle-badge">${vehicleNumber}</span></p>

              ${imageUrl ? `
                <div style="margin-top: 30px;">
                  <p style="font-size: 14px; color: #64748b; margin-bottom: 8px;">Photo Evidence Attached:</p>
                  <img src="${imageUrl}" class="evidence-img" alt="Violation Evidence" />
                </div>
              ` : ''}

              <div style="text-align: center;">
                <a href="${process.env.FRONTEND_URL || 'http://localhost:3204'}/login" class="button">Log In to Resolve Ticket</a>
              </div>
            </div>
            <div class="footer">
              <p>© 2026 VNRVJIET Smart Parking System • Automatic Security Alert</p>
              <p>This is a system-generated message. Please do not reply.</p>
            </div>
          </div>
        </body>
        </html>
      `;

      const mailOptions = {
        from: `VNR Parking <${process.env.ADMIN_EMAIL}>`,
        to: email,
        subject: `🚨 [ALERT] Parking Issue: ${vehicleNumber}`,
        html: htmlContent
      };

      const result = await transporter.sendMail(mailOptions);
      console.log('✅ Premium violation email sent:', result.messageId);
      return { success: true, messageId: result.messageId };
    } catch (error) {
      console.error('❌ Error sending parking violation email:', error);
      return { success: false, error: error.message };
    }
  }
}

module.exports = new EmailService();
