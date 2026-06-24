const express = require('express');
const router = express.Router();
const { sendWhatsAppTemplate, sendWhatsAppText } = require('../services/whatsappService');
const { authenticateToken, authorizeRole } = require('../middleware/auth');

// POST /api/notifications/whatsapp/send
// Protected: Security, Admin, SuperAdmin
router.post('/whatsapp/send', authenticateToken, authorizeRole(['security', 'admin', 'superadmin']), async (req, res) => {
    try {
        const { phoneNumber, templateName, language, components, messageBody } = req.body;

        if (!phoneNumber) {
            return res.status(400).json({ error: 'Phone number is required' });
        }

        // Determine if sending a Template (Initiating) or Text (Replying)
        // Note: To start a conversation, you MUST use a template.
        // 'messageBody' implies a free-form text, which only works if the session is open (24h window).

        let result;
        if (templateName) {
            // Sending a Template
            result = await sendWhatsAppTemplate(phoneNumber, templateName, language || 'en_US', components);
        } else if (messageBody) {
            // Sending Free Text (Only works if user messaged first)
            result = await sendWhatsAppText(phoneNumber, messageBody);
        } else {
            return res.status(400).json({ error: 'Either templateName or messageBody is required' });
        }

        if (result.success) {
            req.logger.info(`WhatsApp sent to ${phoneNumber} by ${req.user.username}`);
            res.json({ success: true, data: result.data });
        } else {
            req.logger.error(`Failed to send WhatsApp to ${phoneNumber}: ${JSON.stringify(result.error)}`);
            res.status(500).json({ error: result.error });
        }

    } catch (error) {
        req.logger.error('WhatsApp Route Error:', error);
        res.status(500).json({ error: 'Internal Server Error' });
    }
});

// GET /api/notifications/test
// Helper to verify credentials
router.get('/test', authenticateToken, authorizeRole(['superadmin']), async (req, res) => {
    // Check environment variables
    const configured = !!process.env.WHATSAPP_PHONE_NUMBER_ID && !!process.env.WHATSAPP_ACCESS_TOKEN;
    res.json({
        configured,
        phoneNumberId: process.env.WHATSAPP_PHONE_NUMBER_ID ? 'Set' : 'Missing',
        token: process.env.WHATSAPP_ACCESS_TOKEN ? 'Set' : 'Missing'
    });
});

module.exports = router;
