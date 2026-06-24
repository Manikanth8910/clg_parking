# VNR VJIET Parking System - Deployment Guide

## 🚀 Quick Start

### Localhost Development
```bash
# Start Backend (Port 7000)
cd backend
node server.js

# Start Frontend (Port 3204) 
cd frontend
npm run dev

# Access Application
http://localhost:3204
```

### Vercel Deployment
```bash
# Deploy to Vercel
vercel --prod
```

## 📋 Environment Variables Setup

### For Localhost Development

#### Backend (.env file)
Create `backend/.env`:
```env
# Server Configuration
PORT=7000
NODE_ENV=development

# Database
DATABASE_PATH=./database.sqlite

# JWT
JWT_SECRET=vnr_parking_jwt_secret_key_2024_development_mode
JWT_EXPIRES_IN=7d

# Google OAuth (Replace with actual credentials)
GOOGLE_CLIENT_ID=your-google-client-id.apps.googleusercontent.com
GOOGLE_CLIENT_SECRET=your-google-client-secret

# Email (Gmail)
ADMIN_EMAIL=your-email@gmail.com
ADMIN_PASS=your-app-password

# WhatsApp
WHATSAPP_PHONE_NUMBER_ID=your-phone-number-id
WHATSAPP_ACCESS_TOKEN=your-access-token

# Cloudinary (Image Storage)
CLOUDINARY_CLOUD_NAME=your-cloud-name
CLOUDINARY_API_KEY=your-api-key
CLOUDINARY_API_SECRET=your-api-secret

# Frontend URL
FRONTEND_URL=http://localhost:3204
```

#### Frontend (.env.local file)
Create `frontend/.env.local`:
```env
# Google OAuth Client ID
VITE_GOOGLE_CLIENT_ID=your-google-client-id.apps.googleusercontent.com

# API Configuration
VITE_API_BASE_URL=http://localhost:7000/api

# Application Environment
VITE_NODE_ENV=development
```

### For Vercel Production

#### Vercel Environment Variables (Set in Vercel Dashboard)
```env
# Backend Configuration
NODE_ENV=production
PORT=7000

# Database (Vercel uses file system)
DATABASE_PATH=/tmp/database.sqlite

# JWT
JWT_SECRET=your-production-jwt-secret
JWT_EXPIRES_IN=7d

# Google OAuth (Production)
GOOGLE_CLIENT_ID=your-production-google-client-id
GOOGLE_CLIENT_SECRET=your-production-google-client-secret

# Email (Production)
ADMIN_EMAIL=your-production-email@gmail.com
ADMIN_PASS=your-production-app-password

# WhatsApp (Production)
WHATSAPP_PHONE_NUMBER_ID=your-production-phone-number-id
WHATSAPP_ACCESS_TOKEN=your-production-access-token

# Cloudinary (Production)
CLOUDINARY_CLOUD_NAME=your-production-cloud-name
CLOUDINARY_API_KEY=your-production-api-key
CLOUDINARY_API_SECRET=your-production-api-secret

# Frontend URL (Your Vercel URL)
FRONTEND_URL=https://your-app-name.vercel.app
```

#### Frontend Environment Variables (Set in Vercel Dashboard)
```env
# Google OAuth Client ID
VITE_GOOGLE_CLIENT_ID=your-production-google-client-id

# API Configuration (Vercel uses relative paths)
VITE_API_BASE_URL=/api

# Application Environment
VITE_NODE_ENV=production
```

## 🔧 Configuration Files

### vercel.json
```json
{
  "version": 2,
  "builds": [
    {
      "src": "frontend/package.json",
      "use": "@vercel/static-build",
      "config": {
        "distDir": "dist"
      }
    },
    {
      "src": "api/index.js",
      "use": "@vercel/node"
    }
  ],
  "routes": [
    {
      "src": "/api/(.*)",
      "dest": "api/index.js"
    },
    {
      "src": "/(.*)",
      "dest": "frontend/dist/$1"
    }
  ],
  "env": {
    "NODE_ENV": "production"
  },
  "functions": {
    "api/index.js": {
      "maxDuration": 30
    }
  }
}
```

### frontend/vite.config.ts
```typescript
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  return {
    server: {
      host: "::",
      port: 3204,
      allowedHosts: ["parking.vjstartup.com", "localhost"],
      proxy: {
        '/api': {
          target: env.VITE_API_TARGET || 'http://127.0.0.1:7000',
          changeOrigin: true,
          secure: false,
        }
      }
    },
    // ... rest of config
  };
});
```

## 🌐 Access URLs

### Localhost
- **Frontend**: http://localhost:3204
- **Backend API**: http://localhost:7000/api
- **Admin Dashboard**: http://localhost:3204/admin
- **Super Admin**: http://localhost:3204/super-admin
- **Security**: http://localhost:3204/security

### Vercel Production
- **Frontend**: https://your-app-name.vercel.app
- **Backend API**: https://your-app-name.vercel.app/api
- **Admin Dashboard**: https://your-app-name.vercel.app/admin
- **Super Admin**: https://your-app-name.vercel.app/super-admin
- **Security**: https://your-app-name.vercel.app/security

## 📱 Features Status

### ✅ Working Features
- [x] User Authentication (Login/Signup)
- [x] Google OAuth Integration
- [x] Role-Based Access Control
- [x] Vehicle Registration & Management
- [x] Parking Slot Management
- [x] Violation Reporting System
- [x] Email Notifications
- [x] WhatsApp Integration
- [x] Image Upload & Storage
- [x] Data Export (CSV/PDF)
- [x] Real-time Analytics
- [x] Admin Dashboards

### 🔧 API Endpoints
- `POST /api/auth/login` - User Login
- `POST /api/auth/register` - User Registration
- `POST /api/auth/google-login` - Google OAuth
- `GET /api/vehicles` - Get Vehicles
- `POST /api/vehicles` - Register Vehicle
- `GET /api/parking/stats` - Parking Statistics
- `POST /api/parking/entry` - Vehicle Entry
- `POST /api/parking/exit` - Vehicle Exit
- `POST /api/exports/csv` - Export CSV
- `POST /api/exports/pdf` - Export PDF

## 🚨 Troubleshooting

### Common Issues
1. **Port Conflicts**: Kill existing processes on ports 7000/3204
2. **CORS Errors**: Check FRONTEND_URL environment variable
3. **Database Errors**: Ensure proper file permissions
4. **Auth Failures**: Verify JWT_SECRET and Google OAuth credentials
5. **Email/WhatsApp**: Check API keys and credentials

### Reset Commands
```bash
# Kill all Node processes
taskkill /F /IM node.exe

# Clear frontend cache
cd frontend
rm -rf node_modules package-lock.json
npm install

# Clear backend cache  
cd backend
rm -rf node_modules package-lock.json
npm install
```

## 📞 Support

### Health Checks
- **Localhost**: `curl http://localhost:7000/api/health`
- **Vercel**: `curl https://your-app-name.vercel.app/api/health`

### Logs
- **Localhost**: Check console output
- **Vercel**: Check Vercel Dashboard logs

---

**System is ready for both localhost development and Vercel production deployment!**
