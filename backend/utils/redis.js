const Redis = require('ioredis');

const REDIS_URL = process.env.REDIS_URL;
const isProduction = process.env.NODE_ENV === 'production';

let redisClient;
let redisEnabled = false;

if (REDIS_URL) {
  redisClient = new Redis(REDIS_URL, {
    maxRetriesPerRequest: null,
    enableReadyCheck: false,
  });

  redisClient.on('error', (error) => {
    console.error('Redis connection error:', error.message);
  });

  redisClient.on('connect', () => {
    redisEnabled = true;
    console.log('Connected to Redis server successfully.');
  });
} else {
  const warningMessage = isProduction
    ? '[redis] REDIS_URL is not configured. Redis-dependent features are disabled.'
    : '[redis] No REDIS_URL configured. Redis is disabled for local development.';
  console.warn(warningMessage);

  redisClient = {
    isMock: true,
    on: () => {},
    get: async () => null,
    setex: async () => null,
    del: async () => null,
    quit: async () => null,
  };
}

redisClient.isMock = redisClient.isMock || !REDIS_URL;
redisClient.isEnabled = () => Boolean(REDIS_URL && redisEnabled);

module.exports = redisClient;
