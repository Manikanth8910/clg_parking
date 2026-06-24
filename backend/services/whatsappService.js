// backend/services/whatsappService.js
const axios = require('axios');

// Config from .env
const phoneNumberId = process.env.WHATSAPP_PHONE_NUMBER_ID;
const accessToken = process.env.WHATSAPP_ACCESS_TOKEN;
const version = 'v17.0'; // Graph API version

// Helper to ensure phone number format (e.g., adds 91 for India if missing)
const normalizePhone = (phone) => {
    if (!phone) return phone;
    // Remove any non-numeric characters
    const cleaned = phone.toString().replace(/\D/g, '');
    // If it's a 10-digit number, prepend 91 (India)
    if (cleaned.length === 10) return `91${cleaned}`;
    return cleaned;
};

// Function to send a template message (Required for business-initiated conversations)
const sendWhatsAppTemplate = async (toEmail, templateName, languageCode = 'en_US', components = []) => {
    const to = normalizePhone(toEmail);
    try {
        if (!phoneNumberId || !accessToken) {
            console.warn('⚠️ WhatsApp Cloud API credentials missing in .env');
            return { success: false, error: 'Missing credentials' };
        }

        const url = `https://graph.facebook.com/${version}/${phoneNumberId}/messages`;

        const data = {
            messaging_product: 'whatsapp',
            to: to, // Format: Country code + number (e.g., 919876543210)
            type: 'template',
            template: {
                name: templateName,
                language: {
                    code: languageCode
                },
                components: components // Variables for the template
            }
        };

        const response = await axios.post(url, data, {
            headers: {
                'Authorization': `Bearer ${accessToken}`,
                'Content-Type': 'application/json'
            }
        });

        console.log('✅ WhatsApp Sent:', response.data);
        return { success: true, data: response.data };

    } catch (error) {
        console.error('❌ WhatsApp Error:', error.response ? error.response.data : error.message);
        return { success: false, error: error.response ? error.response.data : error.message };
    }
};

// Function to send a free-form text message (ONLY allows if user messaged you first within 24h)
const sendWhatsAppText = async (toRaw, messageBody) => {
    const to = normalizePhone(toRaw);
    try {
        if (!phoneNumberId || !accessToken) {
            console.log('📱 [MOCK WHATSAPP TEXT] To:', to, 'Body:', messageBody);
            return { success: true, data: { id: 'mock_id_' + Date.now() }, mock: true };
        }

        const url = `https://graph.facebook.com/${version}/${phoneNumberId}/messages`;

        const data = {
            messaging_product: 'whatsapp',
            to: to,
            type: 'text',
            text: {
                preview_url: false,
                body: messageBody
            }
        };

        const response = await axios.post(url, data, {
            headers: {
                'Authorization': `Bearer ${accessToken}`,
                'Content-Type': 'application/json'
            }
        });

        return { success: true, data: response.data };

    } catch (error) {
        console.error('❌ WhatsApp Text Error:', error.response ? error.response.data : error.message);
        return { success: false, error: error.response ? error.response.data : error.message };
    }
};

// Function to send an image message
const sendWhatsAppImage = async (toRaw, imageSource, caption) => {
    const to = normalizePhone(toRaw);
    try {
        if (!phoneNumberId || !accessToken) {
            console.log('📱 [MOCK WHATSAPP IMAGE] To:', to, 'Image:', imageSource, 'Caption:', caption);
            return { success: true, data: { id: 'mock_img_id_' + Date.now() }, mock: true };
        }

        // Note: Real implementation requires uploading the image to Meta first to get a media_id
        // or providing a publicly accessible URL. For now, we'll provide a placeholder logic.
        // For simplicity, we'll assume the client wants to send a hosted URL in the future.
        
        const url = `https://graph.facebook.com/${version}/${phoneNumberId}/messages`;

        const data = {
            messaging_product: "whatsapp",
            recipient_type: "individual",
            to: to,
            type: "image",
            image: {
                link: imageSource, 
                caption: caption
            }
        };

        const response = await axios.post(url, data, {
            headers: {
                'Authorization': `Bearer ${accessToken}`,
                'Content-Type': 'application/json'
            }
        });

        return { success: true, data: response.data };
    } catch (error) {
        console.error('❌ WhatsApp Image Error:', error.response ? error.response.data : error.message);
        return { success: false, error: error.response ? error.response.data : error.message };
    }
};

// Aliases for compatibility with other files
const sendWhatsAppMessage = sendWhatsAppText;

module.exports = {
    sendWhatsAppTemplate,
    sendWhatsAppText,
    sendWhatsAppMessage,
    sendWhatsAppImage
};
