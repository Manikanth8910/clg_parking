# VNR VJIET Smart Parking System

A comprehensive parking management system for VNR VJIET campus with real-time vehicle tracking, automated notifications, and multi-role user management.

## Overview

The VNR VJIET Smart Parking System provides a complete solution for managing campus parking with features including:
- Vehicle registration and tracking
- Real-time parking availability monitoring
- Multi-role user management (Super Admin, Admin, Security, Faculty, Students)
- Automated notifications via Email, SMS, and WhatsApp
- Violation reporting and evidence management
- Comprehensive user profiles with data import/export capabilities

## Features

### Core Functionality
- **Vehicle Management**: Register, track, and manage all campus vehicles
- **Real-time Monitoring**: Live parking slot availability and occupancy tracking
- **Multi-Role Access**: Role-based access control for different user types
- **Notification System**: Automated alerts via Email, SMS, and WhatsApp
- **Violation Management**: Report and track parking violations with evidence
- **User Profiles**: Comprehensive profile system with auto-fill capabilities

### User Roles
- **Super Admin**: Complete system management and user administration
- **Admin**: Vehicle management, reporting, and system configuration
- **Security**: Vehicle verification, check-in/check-out, violation reporting
- **Faculty**: Personal vehicle registration and parking status
- **Students**: Vehicle registration and parking information

### Advanced Features
- **Google OAuth Integration**: Seamless login with Google accounts
- **Data Import/Export**: Bulk user and vehicle data management
- **Profile Auto-fill**: Automatic profile population from Google data
- **Activity Logging**: Complete audit trail of all system activities
- **Document Management**: Upload and manage vehicle documents
- **Multi-tenant Support**: Configurable for different campus types

## Technology Stack

### Backend
- **Node.js** with Express.js framework
- **SQLite** database with comprehensive schema
- **JWT** for authentication and authorization
- **Multer** for file uploads
- **Bcrypt** for password hashing
- **Google Auth Library** for OAuth integration

### Frontend
- **React** with TypeScript
- **Vite** for development and build tooling
- **Tailwind CSS** for styling
- **Shadcn/ui** for UI components
- **React Router** for navigation
- **Axios** for API communication

### External Services
- **Gmail SMTP** for email notifications
- **WhatsApp Cloud API** for messaging
- **Cloudinary** for image storage
- **Google OAuth** for authentication

## Quick Start

### Prerequisites
- Node.js (v18 or higher)
- npm or yarn package manager
- Git for version control

### Installation

1. **Clone the repository**
   ```bash
   git clone <repository-url>
   cd Field_Project
   ```

2. **Install dependencies**
   ```bash
   npm run install-all
   ```

3. **Environment Setup**
   ```bash
   # Copy environment files
   cp backend/.env.production.example backend/.env.production
   cp frontend/.env.example frontend/.env
   ```

4. **Configure Environment Variables**
   
   **Backend (backend/.env.production):**
   ```env
   PORT=6202
   NODE_ENV=development
   DATABASE_PATH=./database.sqlite
   JWT_SECRET=your-jwt-secret-key
   
   # Google OAuth
   GOOGLE_CLIENT_ID=your-google-client-id
   GOOGLE_CLIENT_SECRET=your-google-client-secret
   
   # Email Service (Gmail)
   ADMIN_EMAIL=your-email@gmail.com
   ADMIN_PASS=your-app-password
   
   # WhatsApp API
   WHATSAPP_PHONE_NUMBER_ID=your-phone-number-id
   WHATSAPP_ACCESS_TOKEN=your-access-token
   
   # Cloudinary
   CLOUDINARY_CLOUD_NAME=your-cloud-name
   CLOUDINARY_API_KEY=your-api-key
   CLOUDINARY_API_SECRET=your-api-secret
   ```

   **Frontend (frontend/.env):**
   ```env
   VITE_GOOGLE_CLIENT_ID=your-google-client-id
   VITE_API_TARGET=http://localhost:6202
   ```

5. **Database Setup**
   ```bash
   cd backend
   node create-simple-users.js
   ```

6. **Start Development Servers**
   ```bash
   # Start both frontend and backend
   npm run dev
   ```

   Or start individually:
   ```bash
   # Backend
   cd backend && npm run dev
   
   # Frontend
   cd frontend && npm run dev
   ```

### Production Deployment

#### Using Production Server
```bash
# Build frontend
cd frontend && npm run build

# Start production server
cd .. && node production-server.js
```

#### Using PM2 (Recommended)
```bash
# Install PM2 globally
npm install -g pm2

# Start with PM2
pm2 start production-server.js --name "vnr-parking"

# View logs
pm2 logs vnr-parking

# Monitor
pm2 monit
```

## Demo Credentials

| Role | Email | Password |
|------|-------|----------|
| Super Admin | superadmin@demo.com | admin123 |
| Admin | admin@demo.com | admin123 |
| Security | security@demo.com | admin123 |
| Faculty | faculty@demo.com | admin123 |
| Student | student@demo.com | admin123 |

## API Documentation

### Authentication Endpoints

#### Login
```http
POST /api/auth/login
Content-Type: application/json

{
  "email": "superadmin@demo.com",
  "password": "admin123"
}
```

#### Google OAuth
```http
POST /api/auth/google-login
Content-Type: application/json

{
  "token": "google-oauth-token"
}
```

### Vehicle Management Endpoints

#### Register Vehicle
```http
POST /api/vehicles
Content-Type: application/json
Authorization: Bearer <token>

{
  "vehicle_type": "car",
  "vehicle_number": "TS09AB1234",
  "owner_name": "John Doe",
  "model": "Toyota Camry",
  "color": "Blue",
  "phone_number": "+919876543210",
  "member_id": "SUPER001",
  "department": "Computer Science"
}
```

#### Get All Vehicles
```http
GET /api/vehicles
Authorization: Bearer <token>
```

#### Search Vehicles
```http
GET /api/vehicles/search?q=TS09AB1234
Authorization: Bearer <token>
```

### Profile Management Endpoints

#### Get Complete Profile
```http
GET /api/profile/complete
Authorization: Bearer <token>
```

#### Update Profile
```http
PUT /api/profile/update
Content-Type: application/json
Authorization: Bearer <token>

{
  "firstName": "John",
  "lastName": "Doe",
  "phoneNumber": "+919876543210",
  "address": "123 Main St, Hyderabad"
}
```

#### Upload Profile Picture
```http
POST /api/profile/upload-picture
Content-Type: multipart/form-data
Authorization: Bearer <token>

profile_picture: <file>
```

## Database Schema

### Users Table
```sql
CREATE TABLE users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  username TEXT NOT NULL,
  email TEXT UNIQUE NOT NULL,
  password TEXT NOT NULL,
  role TEXT DEFAULT 'user',
  phone_number TEXT,
  member_id TEXT,
  department TEXT,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);
```

### Vehicles Table
```sql
CREATE TABLE vehicles (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL,
  vehicle_number TEXT UNIQUE NOT NULL,
  vehicle_type TEXT NOT NULL,
  owner_name TEXT NOT NULL,
  model TEXT,
  color TEXT,
  phone_number TEXT,
  member_id TEXT,
  department TEXT,
  status TEXT DEFAULT 'active',
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);
```

### User Profiles Table
```sql
CREATE TABLE user_profiles (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL,
  first_name TEXT,
  last_name TEXT,
  date_of_birth DATE,
  gender TEXT,
  address TEXT,
  city TEXT,
  state TEXT,
  postal_code TEXT,
  emergency_contact_name TEXT,
  emergency_contact_phone TEXT,
  profile_completion_percentage INTEGER DEFAULT 0,
  profile_status TEXT DEFAULT 'incomplete',
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);
```

## Configuration

### Google OAuth Setup

1. **Create Google Cloud Project**
   - Go to [Google Cloud Console](https://console.cloud.google.com/)
   - Create a new project or select existing one

2. **Enable Google+ API**
   - Go to APIs & Services > Library
   - Search and enable "Google+ API"

3. **Create OAuth Credentials**
   - Go to APIs & Services > Credentials
   - Click "Create Credentials" > "OAuth client ID"
   - Select "Web application"
   - Add authorized redirect URIs:
     - `http://localhost:3202/auth/google/callback`
     - `http://localhost:3202`

4. **Copy Client ID and Secret**
   - Add to your environment variables

### WhatsApp API Setup

1. **Create Meta Business Account**
   - Go to [Meta Business Suite](https://business.facebook.com/)
   - Create business account

2. **Set up WhatsApp Business API**
   - Create WhatsApp Business Account
   - Get Phone Number ID and Access Token
   - Add to environment variables

### Email Service Setup

1. **Gmail SMTP Configuration**
   - Enable 2-factor authentication on Gmail
   - Generate App Password (not regular password)
   - Add email and app password to environment variables

## Deployment Options

### Option 1: Local Development
- Use `npm run dev` for development
- Frontend runs on port 3202
- Backend runs on port 6202

### Option 2: Production Server
- Build frontend: `cd frontend && npm run build`
- Run production server: `node production-server.js`
- Uses PM2 for process management

### Option 3: Docker Deployment
```dockerfile
# Dockerfile example
FROM node:18-alpine
WORKDIR /app
COPY package*.json ./
RUN npm ci --only=production
COPY . .
RUN cd frontend && npm run build
EXPOSE 6202
CMD ["node", "production-server.js"]
```

### Option 4: Cloud Deployment
- **Vercel**: Frontend deployment
- **Heroku**: Full-stack deployment
- **AWS EC2**: Custom server deployment
- **DigitalOcean**: Droplet deployment

## Data Management

### Import Users from CSV
```javascript
const ProductionDataService = require('./backend/services/productionDataService');

const service = new ProductionDataService();
await service.importFromCSV('./users.csv');
```

### Export User Data
```javascript
const data = await service.exportUserData('json');
// Returns formatted user data for backup/migration
```

### Supported Import Formats
- CSV files with headers
- Excel (.xlsx) files
- JSON files with user objects

## Troubleshooting

### Common Issues

1. **Google OAuth Redirect URI Mismatch**
   - Ensure redirect URI in Google Console matches frontend URL
   - Use `http://localhost:3202` for development

2. **Database Connection Errors**
   - Check SQLite file permissions
   - Verify database path in environment variables

3. **Email/WhatsApp Not Working**
   - Verify API credentials in environment variables
   - Check network connectivity and firewall settings

4. **Vehicle Registration Fails**
   - Ensure all required fields are provided
   - Check authentication token validity

### Debug Mode
Enable debug logging:
```bash
DEBUG=vnr-parking:* node production-server.js
```

### Log Files
- Application logs: `logs/app.log`
- Error logs: `logs/error.log`
- Access logs: `logs/access.log`

## Security Considerations

- **Environment Variables**: Never commit `.env` files to version control
- **Password Hashing**: All passwords are hashed using bcrypt
- **JWT Tokens**: Use secure, randomly generated secrets
- **File Uploads**: All uploads are validated and scanned
- **Rate Limiting**: API endpoints have rate limiting protection
- **CORS**: Configured for allowed origins only

## Performance Optimization

### Database Optimization
- Use indexes for frequently queried columns
- Implement connection pooling for production
- Regular database maintenance and cleanup

### Frontend Optimization
- Code splitting with React.lazy()
- Image optimization and lazy loading
- Bundle size analysis and optimization

### Caching Strategy
- Redis for session storage (optional)
- Static file caching with appropriate headers
- API response caching where appropriate

## Monitoring and Maintenance

### Health Checks
```bash
# Backend health
curl http://localhost:6202/api/health

# Database status
curl http://localhost:6202/api/database/status
```

### Backup Strategy
- Daily database backups
- Configuration file backups
- User data export capabilities

### Monitoring Tools
- PM2 monitoring for process management
- Custom health check endpoints
- Error tracking and alerting

## Contributing

1. Fork the repository
2. Create a feature branch: `git checkout -b feature-name`
3. Make changes and commit: `git commit -m "Add feature"`
4. Push to branch: `git push origin feature-name`
5. Submit pull request

### Code Standards
- Use ESLint and Prettier for code formatting
- Follow TypeScript best practices
- Write unit tests for new features
- Update documentation for API changes

## License

This project is licensed under the MIT License - see the [LICENSE](LICENSE) file for details.

## Support

For support and questions:
- Email: support@vnrvjiet.edu
- Documentation: Check this README and API docs
- Issues: Create GitHub issues for bug reports
- Features: Submit feature requests via GitHub issues

## Version History

- **v1.0.0** - Initial release with core parking functionality
- **v1.1.0** - Added comprehensive user profiles and data import/export
- **v1.2.0** - Enhanced notification system with WhatsApp integration
- **v1.3.0** - Vehicle registration fixes and authentication improvements

---

**Developed by VNR VJIET Development Team**  
**Last Updated: April 2026**
