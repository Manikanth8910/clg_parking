# VNR VJIET Parking System - Production Setup Guide

## Overview
This guide will help you deploy the VNR VJIET Parking Management System on a production server with full functionality, demo credentials, and Google OAuth integration.

## Prerequisites

### Server Requirements
- **OS**: Ubuntu 20.04 LTS or newer
- **RAM**: Minimum 2GB, Recommended 4GB
- **Storage**: Minimum 20GB SSD
- **CPU**: Minimum 2 cores
- **Network**: Static IP address recommended

### Software Requirements
- Node.js 18.x or higher
- Nginx web server
- SSL certificate (Let's Encrypt recommended)
- Domain name (optional but recommended)

## Quick Deployment

### 1. Clone the Repository
```bash
git clone https://github.com/your-username/Field_Project.git
cd Field_Project
```

### 2. Run Deployment Script
```bash
chmod +x deploy.sh
sudo ./deploy.sh
```

### 3. Configure Environment Variables
Edit `backend/.env.production` with your actual credentials:
```bash
nano backend/.env.production
```

### 4. Restart Services
```bash
sudo systemctl restart vnr-parking
sudo systemctl restart nginx
```

## Manual Deployment Steps

### 1. System Setup
```bash
# Update system
sudo apt update && sudo apt upgrade -y

# Install dependencies
sudo apt install -y curl wget git nginx certbot python3-certbot-nginx

# Install Node.js
curl -fsSL https://deb.nodesource.com/setup_18.x | sudo -E bash -
sudo apt install -y nodejs

# Install PM2
sudo npm install -g pm2
```

### 2. Application Setup
```bash
# Copy files to production directory
sudo mkdir -p /var/www/vnr-parking-system
sudo cp -r . /var/www/vnr-parking-system/
cd /var/www/vnr-parking-system

# Install dependencies
sudo npm install --production
cd frontend && sudo npm install --production && cd ..

# Build frontend
cd frontend
sudo npm run build
cd ..

# Setup database
cd backend
sudo node seed-database.js
cd ..
```

### 3. Environment Configuration

#### Backend Environment Variables
Create `backend/.env.production`:
```env
NODE_ENV=production
PORT=7000
DATABASE_PATH=./database.sqlite

# JWT Configuration
JWT_SECRET=your-secure-jwt-secret-key-here
JWT_EXPIRES_IN=7d

# Google OAuth (REQUIRED - Get from Google Cloud Console)
GOOGLE_CLIENT_ID=your-google-client-id.apps.googleusercontent.com
GOOGLE_CLIENT_SECRET=your-google-client-secret

# Email Service (REQUIRED - Use Gmail App Password)
ADMIN_EMAIL=your-admin-email@gmail.com
ADMIN_PASS=your-gmail-app-password

# WhatsApp API (OPTIONAL - Get from Meta for Business)
WHATSAPP_PHONE_NUMBER_ID=your-phone-number-id
WHATSAPP_ACCESS_TOKEN=your-access-token

# Cloudinary (REQUIRED for image uploads)
CLOUDINARY_CLOUD_NAME=your-cloud-name
CLOUDINARY_API_KEY=your-api-key
CLOUDINARY_API_SECRET=your-api-secret

# Frontend URL
FRONTEND_URL=https://your-domain.com
CORS_ORIGIN=https://your-domain.com
```

#### Frontend Environment Variables
Create `frontend/.env.production`:
```env
VITE_GOOGLE_CLIENT_ID=your-google-client-id.apps.googleusercontent.com
VITE_API_BASE_URL=/api
VITE_NODE_ENV=production
```

### 4. Service Configuration

#### Systemd Service
Create `/etc/systemd/system/vnr-parking.service`:
```ini
[Unit]
Description=VNR VJIET Parking System
After=network.target

[Service]
Type=simple
User=www-data
WorkingDirectory=/var/www/vnr-parking-system
Environment=NODE_ENV=production
ExecStart=/usr/bin/node /var/www/vnr-parking-system/production-server.js
Restart=always
RestartSec=10

[Install]
WantedBy=multi-user.target
```

#### Nginx Configuration
Create `/etc/nginx/sites-available/vnr-parking`:
```nginx
server {
    listen 80;
    server_name your-domain.com;

    # Security headers
    add_header X-Frame-Options "SAMEORIGIN" always;
    add_header X-XSS-Protection "1; mode=block" always;
    add_header X-Content-Type-Options "nosniff" always;

    # Frontend static files
    location / {
        root /var/www/vnr-parking-system/frontend/dist;
        try_files $uri $uri/ /index.html;
    }

    # API routes
    location /api/ {
        proxy_pass http://localhost:7000;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_cache_bypass $http_upgrade;
    }

    # File uploads
    location /uploads/ {
        alias /var/www/vnr-parking-system/uploads/;
    }
}
```

### 5. SSL Certificate Setup
```bash
# Get SSL certificate
sudo certbot --nginx -d your-domain.com

# Auto-renewal
sudo crontab -e
# Add: 0 12 * * * /usr/bin/certbot renew --quiet
```

### 6. Start Services
```bash
# Enable and start services
sudo systemctl enable vnr-parking
sudo systemctl start vnr-parking
sudo systemctl enable nginx
sudo systemctl restart nginx
```

## Google OAuth Setup

### 1. Google Cloud Console
1. Go to [Google Cloud Console](https://console.cloud.google.com/)
2. Create a new project or select existing
3. Enable Google+ API
4. Go to "Credentials" > "Create Credentials" > "OAuth 2.0 Client ID"
5. Select "Web application"
6. Add authorized origins:
   - `https://your-domain.com`
   - `http://localhost:3204` (for testing)
7. Add authorized redirect URIs:
   - `https://your-domain.com`
   - `http://localhost:3204`
8. Copy Client ID and Client Secret

### 2. Update Environment Variables
```env
GOOGLE_CLIENT_ID=your-client-id.apps.googleusercontent.com
GOOGLE_CLIENT_SECRET=your-client-secret
```

## Demo Credentials

The system comes with pre-configured demo accounts:

| Role | Email | Password | Access Level |
|------|-------|----------|--------------|
| Super Admin | superadmin@vnr.edu | SuperAdmin123! | Full system control |
| Admin | admin@vnr.edu | Admin123! | Operations & reports |
| Security | security@vnr.edu | Security123! | Ground operations |
| Faculty | faculty@vnr.edu | Faculty123! | Vehicle management |
| Student | student@vnr.edu | Student123! | Basic access |

## Functionality Checklist

### Authentication Features
- [x] User registration and login
- [x] Google OAuth integration
- [x] Role-based access control
- [x] JWT token authentication
- [x] Password hashing

### Vehicle Management
- [x] Vehicle registration
- [x] Vehicle search and filtering
- [x] Parking slot assignment
- [x] Real-time tracking
- [x] EV vehicle support

### Admin Features
- [x] User management
- [x] Role promotion/demotion
- [x] Analytics dashboard
- [x] Data export (CSV/PDF)
- [x] Violation management

### Security Features
- [x] Vehicle verification
- [x] Check-in/Check-out
- [x] Violation reporting
- [x] Photo evidence
- [x] WhatsApp/email alerts

### Notification Features
- [x] Email notifications
- [x] WhatsApp integration
- [x] Real-time alerts
- [x] Violation notices
- [x] Registration confirmations

## Testing the System

### 1. Health Check
```bash
curl http://localhost:7000/api/health
```

### 2. Demo Credentials
```bash
curl http://localhost:7000/api/demo-credentials
```

### 3. Test Authentication
```bash
# Login with demo credentials
curl -X POST http://localhost:7000/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"superadmin@vnr.edu","password":"SuperAdmin123!"}'
```

### 4. Test Google OAuth
1. Open browser to `https://your-domain.com`
2. Click "Login with Google"
3. Authenticate with Google account
4. Verify successful login

## Monitoring and Maintenance

### Service Status
```bash
# Check service status
sudo systemctl status vnr-parking

# View logs
sudo journalctl -u vnr-parking -f

# Restart service
sudo systemctl restart vnr-parking
```

### Database Backup
```bash
# Manual backup
sudo cp /var/www/vnr-parking-system/database.sqlite /path/to/backup/

# Automated backup (configured in deploy.sh)
/usr/local/bin/backup-vnr-parking-system.sh
```

### Log Management
```bash
# View application logs
sudo tail -f /var/www/vnr-parking-system/logs/production-combined.log

# Rotate logs
sudo logrotate -f /etc/logrotate.d/vnr-parking-system
```

## Troubleshooting

### Common Issues

#### Service Won't Start
```bash
# Check logs
sudo journalctl -u vnr-parking -n 50

# Check configuration
sudo node -c production-server.js
```

#### Database Issues
```bash
# Recreate database
cd /var/www/vnr-parking-system/backend
sudo node seed-database.js
```

#### SSL Certificate Issues
```bash
# Renew certificate
sudo certbot renew

# Check Nginx configuration
sudo nginx -t
```

#### Google OAuth Issues
1. Verify Client ID and Secret
2. Check authorized origins and redirect URIs
3. Ensure API is enabled in Google Cloud Console

### Performance Optimization

#### Enable Caching
```nginx
# Add to Nginx config
location ~* \.(js|css|png|jpg|jpeg|gif|ico|svg)$ {
    expires 1y;
    add_header Cache-Control "public, immutable";
}
```

#### Database Optimization
```bash
# Vacuum SQLite database
sqlite3 database.sqlite "VACUUM;"
```

## Security Considerations

### 1. Environment Variables
- Never commit `.env.production` to version control
- Use strong, unique secrets
- Rotate secrets regularly

### 2. File Permissions
```bash
# Secure application files
sudo chmod -R 755 /var/www/vnr-parking-system
sudo chown -R www-data:www-data /var/www/vnr-parking-system

# Secure uploads directory
sudo chmod -R 755 /var/www/vnr-parking-system/uploads
```

### 3. Firewall Configuration
```bash
# Configure UFW
sudo ufw allow 22/tcp
sudo ufw allow 80/tcp
sudo ufw allow 443/tcp
sudo ufw enable
```

### 4. Regular Updates
```bash
# Update system packages
sudo apt update && sudo apt upgrade -y

# Update Node.js dependencies
cd /var/www/vnr-parking-system
npm audit fix
```

## Support

### Health Endpoints
- `GET /api/health` - System health check
- `GET /api/demo-credentials` - Demo account information

### Log Files
- Application logs: `/var/www/vnr-parking-system/logs/`
- System logs: `journalctl -u vnr-parking`

### Emergency Commands
```bash
# Emergency restart
sudo systemctl restart vnr-parking

# Emergency stop
sudo systemctl stop vnr-parking

# Check all services
sudo systemctl status vnr-parking nginx
```

---

**Your VNR VJIET Parking System is now production-ready!**
