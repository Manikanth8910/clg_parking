#!/bin/bash

# VNR VJIET Parking System - Production Deployment Script
# This script handles the complete deployment process

set -e  # Exit on any error

echo "=========================================="
echo "VNR VJIET Parking System - Production Deployment"
echo "=========================================="

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

# Configuration
APP_NAME="vnr-parking-system"
APP_DIR="/var/www/$APP_NAME"
BACKUP_DIR="/var/backups/$APP_NAME"
SERVICE_NAME="vnr-parking"
NODE_VERSION="18"

# Function to print colored output
print_status() {
    echo -e "${BLUE}[INFO]${NC} $1"
}

print_success() {
    echo -e "${GREEN}[SUCCESS]${NC} $1"
}

print_warning() {
    echo -e "${YELLOW}[WARNING]${NC} $1"
}

print_error() {
    echo -e "${RED}[ERROR]${NC} $1"
}

# Check if running as root
if [[ $EUID -ne 0 ]]; then
   print_error "This script must be run as root (use sudo)"
   exit 1
fi

# Create necessary directories
print_status "Creating directories..."
mkdir -p $APP_DIR
mkdir -p $BACKUP_DIR
mkdir -p /var/log/$APP_NAME
mkdir -p /etc/$APP_NAME

# Install dependencies
print_status "Installing system dependencies..."
apt-get update
apt-get install -y curl wget git nginx certbot python3-certbot-nginx postgresql postgresql-contrib redis-server

# Install Node.js
print_status "Installing Node.js $NODE_VERSION..."
curl -fsSL https://deb.nodesource.com/setup_${NODE_VERSION}.x | bash -
apt-get install -y nodejs

# Install PM2 (Process Manager)
print_status "Installing PM2..."
npm install -g pm2

# Copy application files
print_status "Copying application files..."
cp -r . $APP_DIR/
cd $APP_DIR

# Install Node.js dependencies
print_status "Installing Node.js dependencies..."
npm install --production
cd frontend && npm install --production && cd ..

# Build frontend
print_status "Building frontend..."
cd frontend
npm run build
cd ..

# Setup database
print_status "Setting up database..."
cd backend
node seed-database.js
cd ..

# Setup SSL certificate (if domain is provided)
if [ ! -z "$DOMAIN" ]; then
    print_status "Setting up SSL certificate for $DOMAIN..."
    certbot --nginx -d $DOMAIN --non-interactive --agree-tos --email admin@$DOMAIN
fi

# Create systemd service
print_status "Creating systemd service..."
cat > /etc/systemd/system/$SERVICE_NAME.service << EOF
[Unit]
Description=VNR VJIET Parking System
After=network.target

[Service]
Type=simple
User=www-data
WorkingDirectory=$APP_DIR
Environment=NODE_ENV=production
Environment=PATH=/usr/bin
ExecStart=/usr/bin/node $APP_DIR/production-server.js
Restart=always
RestartSec=10
StandardOutput=syslog
StandardError=syslog
SyslogIdentifier=$SERVICE_NAME

[Install]
WantedBy=multi-user.target
EOF

# Setup Nginx configuration
print_status "Setting up Nginx configuration..."
cat > /etc/nginx/sites-available/$APP_NAME << EOF
server {
    listen 80;
    server_name $DOMAIN localhost;

    # Security headers
    add_header X-Frame-Options "SAMEORIGIN" always;
    add_header X-XSS-Protection "1; mode=block" always;
    add_header X-Content-Type-Options "nosniff" always;
    add_header Referrer-Policy "no-referrer-when-downgrade" always;
    add_header Content-Security-Policy "default-src 'self' http: https: data: blob: 'unsafe-inline'" always;

    # Frontend static files
    location / {
        root $APP_DIR/frontend/dist;
        try_files \$uri \$uri/ /index.html;
        expires 1y;
        add_header Cache-Control "public, immutable";
    }

    # API routes
    location /api/ {
        proxy_pass http://localhost:7000;
        proxy_http_version 1.1;
        proxy_set_header Upgrade \$http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host \$host;
        proxy_set_header X-Real-IP \$remote_addr;
        proxy_set_header X-Forwarded-For \$proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto \$scheme;
        proxy_cache_bypass \$http_upgrade;
        proxy_read_timeout 86400;
    }

    # File uploads
    location /uploads/ {
        alias $APP_DIR/uploads/;
        expires 1y;
        add_header Cache-Control "public";
    }

    # Gzip compression
    gzip on;
    gzip_vary on;
    gzip_min_length 1024;
    gzip_proxied expired no-cache no-store private must-revalidate auth;
    gzip_types text/plain text/css text/xml text/javascript application/x-javascript application/xml+rss application/javascript;
}
EOF

# Enable Nginx site
ln -sf /etc/nginx/sites-available/$APP_NAME /etc/nginx/sites-enabled/
rm -f /etc/nginx/sites-enabled/default
nginx -t

# Setup log rotation
print_status "Setting up log rotation..."
cat > /etc/logrotate.d/$APP_NAME << EOF
/var/log/$APP_NAME/*.log {
    daily
    missingok
    rotate 52
    compress
    delaycompress
    notifempty
    create 644 www-data www-data
    postrotate
        systemctl reload $SERVICE_NAME
    endscript
}
EOF

# Setup backup script
print_status "Setting up backup script..."
cat > /usr/local/bin/backup-$APP_NAME.sh << EOF
#!/bin/bash
# Backup script for $APP_NAME

BACKUP_FILE="$BACKUP_DIR/\$(date +%Y%m%d_%H%M%S).tar.gz"
TEMP_DIR="/tmp/\$APP_NAME-backup-\$\$"

mkdir -p \$TEMP_DIR
cp -r $APP_DIR/database.sqlite \$TEMP_DIR/
cp -r $APP_DIR/uploads \$TEMP_DIR/
cp -r $APP_DIR/logs \$TEMP_DIR/

tar -czf \$BACKUP_FILE -C \$TEMP_DIR .
rm -rf \$TEMP_DIR

# Keep only last 30 days of backups
find $BACKUP_DIR -name "*.tar.gz" -mtime +30 -delete

echo "Backup completed: \$BACKUP_FILE"
EOF

chmod +x /usr/local/bin/backup-$APP_NAME.sh

# Add to crontab for daily backups
(crontab -l 2>/dev/null; echo "0 2 * * * /usr/local/bin/backup-$APP_NAME.sh") | crontab -

# Set permissions
print_status "Setting permissions..."
chown -R www-data:www-data $APP_DIR
chmod -R 755 $APP_DIR
chmod -R 777 $APP_DIR/uploads
chmod -R 777 $APP_DIR/logs

# Reload systemd and start service
print_status "Starting application service..."
systemctl daemon-reload
systemctl enable $SERVICE_NAME
systemctl start $SERVICE_NAME

# Restart Nginx
systemctl restart nginx

# Setup firewall
print_status "Setting up firewall..."
ufw allow 22/tcp
ufw allow 80/tcp
ufw allow 443/tcp
ufw --force enable

# Wait for service to start
sleep 5

# Check service status
if systemctl is-active --quiet $SERVICE_NAME; then
    print_success "Service started successfully!"
else
    print_error "Service failed to start!"
    systemctl status $SERVICE_NAME
    exit 1
fi

# Display deployment information
print_success "Deployment completed successfully!"
echo ""
echo "=========================================="
echo "Deployment Information"
echo "=========================================="
echo "Application URL: http://localhost"
if [ ! -z "$DOMAIN" ]; then
    echo "Domain URL: https://$DOMAIN"
fi
echo "Service Name: $SERVICE_NAME"
echo "Application Directory: $APP_DIR"
echo "Log Directory: /var/log/$APP_NAME"
echo "Backup Directory: $BACKUP_DIR"
echo ""
echo "Service Commands:"
echo "  Start: systemctl start $SERVICE_NAME"
echo "  Stop: systemctl stop $SERVICE_NAME"
echo "  Restart: systemctl restart $SERVICE_NAME"
echo "  Status: systemctl status $SERVICE_NAME"
echo "  Logs: journalctl -u $SERVICE_NAME -f"
echo ""
echo "Demo Credentials:"
echo "  Super Admin: superadmin@vnr.edu / SuperAdmin123!"
echo "  Admin: admin@vnr.edu / Admin123!"
echo "  Security: security@vnr.edu / Security123!"
echo "  Faculty: faculty@vnr.edu / Faculty123!"
echo "  Student: student@vnr.edu / Student123!"
echo "=========================================="

print_success "VNR VJIET Parking System is now live!"
