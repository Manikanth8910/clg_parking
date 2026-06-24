const Redis = require('ioredis');

// Default to localhost, you can change this in your .env
const REDIS_URL = process.env.REDIS_URL || 'redis://localhost:6379';

const redisClient = new Redis(REDIS_URL, {
  maxRetriesPerRequest: null,
  enableReadyCheck: false,
});

redisClient.on('error', (error) => {
  console.error('Redis connection error:', error.message);
});

redisClient.on('connect', () => {
  console.log('Connected to Redis server successfully.');
});

module.exports = redisClient;
