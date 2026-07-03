const { Queue, Worker } = require('bullmq');
const redisClient = require('../utils/redis');
const db = require('../database');
const { sendWhatsAppText, sendWhatsAppImage } = require('./whatsappService');
const emailService = require('./emailService');
const { sendSMS } = require('./smsService');

const MAX_ATTEMPTS = 3;
const redisEnabled = !redisClient.isMock;

let notificationQueue = null;
if (redisEnabled) {
  notificationQueue = new Queue('notifications', {
    connection: redisClient,
  });
} else {
  console.warn('[notificationQueue] Redis is disabled. Notification queue is inactive.');
}

async function enqueue({ ticketId, channel, recipient, payload }) {
  if (!notificationQueue) {
    console.warn('[notificationQueue] Skipping enqueue because Redis is unavailable.');
    return null;
  }

  const job = await notificationQueue.add('send_notification', {
    ticketId,
    channel,
    recipient,
    payload: payload || {}
  }, {
    attempts: MAX_ATTEMPTS,
    backoff: {
      type: 'exponential',
      delay: 60 * 1000 // 1 minute delay between retries
    }
  });
  return job.id;
}

async function deliverNotification(jobData) {
  const { channel, recipient, payload, ticketId } = jobData;
  switch (channel) {
    case 'whatsapp_text':
      return sendWhatsAppText(recipient, payload.message);
    case 'whatsapp_image':
      return sendWhatsAppImage(recipient, payload.imageUrl, payload.caption);
    case 'email':
      if (payload.type === 'violation') {
        await emailService.sendParkingViolationEmail(
          recipient,
          payload.ownerName,
          payload.vehicleNumber,
          payload.issueType,
          payload.message,
          payload.imageUrl
        );
        return { success: true };
      }
      return { success: false, error: 'Unknown email type' };
    case 'sms':
      await sendSMS(recipient, payload.template || 'generalNotification', payload.message);
      return { success: true };
    default:
      return { success: false, error: `Unknown channel: ${channel}` };
  }
}

function startQueueProcessor() {
  if (!redisEnabled) {
    console.warn('[notificationQueue] Redis is unavailable; queue processor will not start.');
    return null;
  }

  const worker = new Worker('notifications', async job => {
    console.log(`[BullMQ Worker] Processing job ${job.id} - ${job.data.channel}`);
    const result = await deliverNotification(job.data);
    
    if (result && result.success === false) {
      throw new Error(result.error || 'Delivery failed');
    }
    
    if (job.data.ticketId) {
      db.run(`UPDATE violation_logs SET status = 'sent' WHERE ticket_id = ?`, [job.data.ticketId]);
    }
    
    return result;
  }, { connection: redisClient });

  worker.on('completed', job => {
    console.log(`[BullMQ Worker] Job ${job.id} has completed!`);
  });

  worker.on('failed', (job, err) => {
    console.error(`[BullMQ Worker] Job ${job.id} has failed with ${err.message}`);
  });
  
  return worker;
}

async function processQueue() {
  return 0;
}

module.exports = { enqueue, processQueue, startQueueProcessor };
