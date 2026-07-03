const express = require('express');
const http = require('http');
const cors = require('cors');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
const winston = require('winston');
const multer = require('multer');
const path = require('path');
const cookieParser = require('cookie-parser');
const compression = require('compression');
require('dotenv').config();

const { validateEnv } = require('./utils/env');
const { ensureDemoUsers } = require('./utils/demoUsers');
try {
  validateEnv({ strict: process.env.NODE_ENV === 'production' });
} catch (e) {
  console.error(e.message);
  if (process.env.NODE_ENV === 'production') process.exit(1);
}

const { csrfTokenMiddleware, validateCsrfMiddleware } = require('./middleware/csrf');
const { sanitizeParams } = require('./middleware/sanitization');
const { startQueueProcessor } = require('./services/notificationQueue');
const { startSlaScheduler } = require('./services/slaService');
const { initSocket } = require('./services/socketService');

// Import route modules
const vehicleRoutes = require('./routes/vehicles'); // Routes for vehicle operations
const authRoutes = require('./routes/auth'); // Routes for authentication
const exportRoutes = require('./routes/exports'); // Routes for data exports

// Create Express application instance
const app = express();
const server = http.createServer(app);

// Initialize Socket.io
initSocket(server);

const PORT = process.env.PORT || 7000;

// Configure Winston logger
const logger = winston.createLogger({
  level: 'info',
  format: winston.format.combine(
    winston.format.timestamp(),
    winston.format.errors({ stack: true }),
    winston.format.json()
  ),
  defaultMeta: { service: 'vnr-parking-api' },
  transports: [
    new winston.transports.File({ filename: 'logs/error.log', level: 'error' }),
    new winston.transports.File({ filename: 'logs/combined.log' }),
  ],
});

// If we're not in production then log to the console with a simple format
if (process.env.NODE_ENV !== 'production') {
  logger.add(new winston.transports.Console({
    format: winston.format.combine(
      winston.format.colorize(),
      winston.format.simple()
    )
  }));
}

// Configure multer for file uploads
const storage = multer.diskStorage({
  destination: function (req, file, cb) {
    cb(null, 'uploads/')
  },
  filename: function (req, file, cb) {
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
    cb(null, uniqueSuffix + path.extname(file.originalname));
  }
});

const upload = multer({
  storage: storage,
  limits: {
    fileSize: 10 * 1024 * 1024, // 10MB limit
  },
  fileFilter: (req, file, cb) => {
    const allowedMime = ['image/jpeg', 'image/png', 'image/gif', 'image/webp'];
    const ext = path.extname(file.originalname).toLowerCase();
    const allowedExt = ['.jpg', '.jpeg', '.png', '.gif', '.webp'];
    if (allowedMime.includes(file.mimetype) && allowedExt.includes(ext)) {
      cb(null, true);
    } else {
      cb(new Error('Only image files (jpg, png, gif, webp) are allowed'), false);
    }
  },
});

const hpp = require('hpp'); // HTTP Parameter Pollution protection

// Rate limiting configuration
const limiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 100, // limit each IP to 100 requests per windowMs
  message: 'Too many requests from this IP, please try again later.',
  standardHeaders: true,
  legacyHeaders: false,
});

// Stricter rate limiting for authentication
const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 50, // Relaxed for development/demo
  message: 'Too many login attempts, please try again later.',
  standardHeaders: true,
  legacyHeaders: false,
  skip: () => process.env.NODE_ENV === 'development', // Skip rate limit in dev
});

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 500, // Increased for development
  message: 'Too many authentication attempts, please try again later.',
  standardHeaders: true,
  legacyHeaders: false,
  skip: () => process.env.NODE_ENV === 'development', // Skip in dev
});

// Middleware setup
app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      styleSrc: ["'self'", "'unsafe-inline'"],
      scriptSrc: ["'self'"],
      imgSrc: ["'self'", "data:", "https:"],
      connectSrc: ["'self'", "https://accounts.google.com", process.env.FRONTEND_URL || "http://localhost:3202"],
      frameSrc: ["'self'", "https://accounts.google.com", process.env.FRONTEND_URL || "http://localhost:3202"],
    },
  },
  crossOriginEmbedderPolicy: false,
  crossOriginOpenerPolicy: { policy: "same-origin-allow-popups" },
  crossOriginResourcePolicy: { policy: "cross-origin" },
  hsts: {
    maxAge: 31536000, // 1 year
    includeSubDomains: true,
    preload: true
  },
  hidePoweredBy: true // Explicitly hide X-Powered-By
})); // Apply security headers with enhanced protections

// Additional security headers
app.use((req, res, next) => {
  // Prevent clickjacking
  res.setHeader('X-Frame-Options', 'DENY');
  // Prevent MIME type sniffing
  res.setHeader('X-Content-Type-Options', 'nosniff');
  // Referrer policy
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  // Permissions policy
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
  // XSS Protection (legacy but still useful)
  res.setHeader('X-XSS-Protection', '1; mode=block');
  next();
});

app.use(compression());
app.use(limiter);
app.use(cors({
  origin: process.env.CORS_ORIGIN ? process.env.CORS_ORIGIN.split(',') : ['http://localhost:3202', 'http://localhost:5173'],
  credentials: true, // Allow cookies and authentication headers
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization', 'X-CSRF-Token'],
  credentials: true,
  maxAge: 86400, // Cache preflight requests for 24 hours
  preflightContinue: false,
  optionsSuccessStatus: 204
})); // Enable Cross-Origin Resource Sharing with credentials
app.use(cookieParser());

// Production cookie security
if (process.env.NODE_ENV === 'production') {
  app.set('trust proxy', 1); // Trust first proxy (necessary for Vercel/Heroku)
}

// Body parsing with route-specific limits
// Allow larger body ONLY for profile update (image upload via Base64)
app.use('/api/auth/profile', express.json({ limit: '10mb' }));
// Strict limit for all other routes to prevent DoS
app.use(express.json({ limit: '10kb' }));
app.use(express.urlencoded({ extended: true, limit: '10kb' })); // Parse URL-encoded request bodies with size limit
app.use(hpp()); // HTTP Parameter Pollution protection

// Import sanitization middleware
const { sanitizeBody, sanitizeQuery, sanitizeSensitiveFields } = require('./middleware/sanitization');

app.use(sanitizeBody);
app.use(sanitizeQuery);
app.use(sanitizeParams);
app.use(sanitizeSensitiveFields);

// Make logger available in routes
app.use((req, res, next) => {
  req.logger = logger;
  next();
});

const { authenticateToken } = require('./middleware/auth');

app.get('/api/health', (req, res) => {
  const db = require('./database');
  db.get('SELECT 1 as ok', [], (err) => {
    res.status(err ? 503 : 200).json({
      status: err ? 'DEGRADED' : 'OK',
      message: 'VNR Parking API is running',
      database: err ? 'unavailable' : 'connected',
      uptime: process.uptime(),
      timestamp: new Date().toISOString(),
    });
  });
});

app.get('/api/csrf-token', authenticateToken, csrfTokenMiddleware, (req, res) => {
  res.json({ csrfToken: res.locals.csrfToken || null });
});

app.use('/uploads', express.static(path.join(__dirname, 'uploads')));

app.use('/api/auth/login', loginLimiter);
app.use('/api/auth', authLimiter, authRoutes);
app.use(authenticateToken, csrfTokenMiddleware, validateCsrfMiddleware);
app.use('/api/users', require('./routes/users'));
app.use('/api/vehicles', vehicleRoutes(upload)); // Mount vehicle routes at /api/vehicles
app.use('/api/parking', require('./routes/parking')); // Mount parking routes

app.use('/api/settings', require('./routes/settings')); // Mount settings routes
app.use('/api/exports', exportRoutes); // Mount export routes at /api/exports
app.use('/api/analytics', require('./routes/analytics')); // Mount analytics routes
app.use('/api/notifications', require('./routes/notifications')); // Mount notification routes
app.use('/api/slots', require('./routes/slots')); // Mount slot management routes
app.use('/api/tickets', require('./routes/tickets')); // Mount ticket management routes

// Global error handling middleware
app.use((err, req, res, next) => {
  // Log error with Winston (req.logger may be missing for some early failures)
  if (req.logger?.error) {
    req.logger.error('Unhandled error:', {
      error: err.message,
      stack: err.stack,
      url: req.url,
      method: req.method,
      userAgent: req.get('User-Agent')
    });
  }

  // Handle multer errors
  if (err instanceof multer.MulterError) {
    if (err.code === 'LIMIT_FILE_SIZE') {
      return res.status(400).json({ error: 'File too large. Maximum size is 5MB.' });
    }
    if (err.code === 'LIMIT_UNEXPECTED_FILE') {
      return res.status(400).json({ error: 'Unexpected file field.' });
    }
  }

  // Handle custom errors
  if (err.message && err.message.includes('Only image files')) {
    return res.status(400).json({ error: err.message });
  }

  // Handle rate limiting errors
  if (err.status === 429) {
    return res.status(429).json({ error: 'Too many requests. Please try again later.' });
  }

  // Default error response
  res.status(500).json({ error: 'Something went wrong!' });
});

// Serve static files from the React frontend app
if (process.env.NODE_ENV === 'production') {
  app.use(express.static(path.join(__dirname, '../frontend/dist')));

  // Handle React routing for non-API routes
  app.get('*', (req, res, next) => {
    // If it's an API request that wasn't handled, next() to 404 handler
    if (req.path.startsWith('/api')) {
      return next();
    }
    res.sendFile(path.join(__dirname, '../frontend/dist', 'index.html'));
  });
}

// 404 handler for unmatched routes
app.use('*', (req, res) => {
  res.status(404).json({ error: 'Route not found' });
});

// Export the app
module.exports = app;

// Start the server if running directly
if (require.main === module) {
  ensureDemoUsers()
    .catch((err) => console.warn('[demoUsers] Seed warning:', err.message))
    .finally(() => {
      startQueueProcessor();
      startSlaScheduler();
      server.listen(PORT, '0.0.0.0', () => {
        console.log(`VNR Parking API server is running on port ${PORT} (0.0.0.0)`);
      });
    });
}
