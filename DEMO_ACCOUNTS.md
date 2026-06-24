# Demo Accounts Feature

## Overview
The login page now displays demo account cards that allow quick testing of different user roles without manually typing credentials.

## Demo Accounts

### 1. Super Admin
- **Email**: superadmin@demo.com
- **Password**: superadmin
- **Access**: Full system management, user administration, all features
- **Icon**: Shield (Purple)

### 2. Security Staff
- **Email**: security@demo.com
- **Password**: security
- **Access**: Vehicle verification, check-in/check-out, violation reporting
- **Icon**: UserCheck (Blue)

### 3. Faculty
- **Email**: faculty@demo.com
- **Password**: faculty
- **Access**: Personal vehicle registration, parking status
- **Icon**: GraduationCap (Green)

## Additional Demo Accounts (Not shown in cards)

### Admin
- **Email**: admin@demo.com
- **Password**: admin
- **Access**: Vehicle management, reporting, system configuration

### Student
- **Email**: student@demo.com
- **Password**: student
- **Access**: Vehicle registration, parking information

## Features

### UI Components
- **Role Cards**: Each role displayed in a separate card with:
  - Role-specific icon with gradient background
  - Role name and description
  - Email and password display
  - Copy-to-clipboard buttons for credentials
  - "Use Demo Account" button

### User Experience
- **One-Click Login**: Click "Use Demo Account" to auto-fill credentials
- **Copy Functionality**: Hover over credentials to reveal copy button
- **Visual Feedback**: Toast notifications for actions
- **Responsive Design**: Works on desktop, tablet, and mobile
- **Smooth Animations**: Hover effects and transitions

### Security Features
- **No Auto-Login**: Demo accounts only prefill the form
- **Standard Authentication**: All security measures remain intact
- **Environment-Based**: Only visible in development mode
- **No Bypass**: Users must click "Sign In" to authenticate

## Environment Configuration

### Development Mode (Default)
Demo accounts are automatically shown when:
```env
NODE_ENV=development
```

### Explicit Demo Mode
Force demo accounts in any environment:
```env
VITE_DEMO_MODE=true
```

### Production Mode
Demo accounts are hidden when:
```env
NODE_ENV=production
VITE_DEMO_MODE=false  # or omitted
```

## Usage

### For Developers
1. Start the development server: `npm run dev`
2. Navigate to login page
3. Demo account cards appear above the login form
4. Click "Use Demo Account" on any card
5. Credentials auto-fill in the form
6. Click "Sign In" to authenticate

### For Testers
1. Access the login page
2. Choose a demo account based on the role you want to test
3. Click "Use Demo Account" or manually copy credentials
4. Complete login to access role-specific features

### For Production
- Demo accounts automatically hidden
- No configuration needed
- Standard login flow only

## Technical Implementation

### Components Used
- **Lucide Icons**: Shield, UserCheck, GraduationCap, Copy, Check
- **Shadcn/ui**: Card, Button, Toast
- **React Hooks**: useState for state management
- **Environment Variables**: import.meta.env for mode detection

### Code Structure
```typescript
// Demo accounts configuration
const demoAccounts = [
  {
    role: "Super Admin",
    email: "superadmin@demo.com",
    password: "superadmin",
    icon: Shield,
    color: "from-purple-500 to-purple-600",
    description: "Full system access"
  },
  // ... more accounts
];

// Environment check
const isDemoMode = import.meta.env.MODE === 'development' || 
                   import.meta.env.VITE_DEMO_MODE === 'true';
```

### Key Functions
- `handleUseDemoAccount()`: Prefills form with demo credentials
- `handleCopyToClipboard()`: Copies credentials to clipboard

## Styling

### Color Scheme
- **Super Admin**: Purple gradient (from-purple-500 to-purple-600)
- **Security Staff**: Blue gradient (from-blue-500 to-blue-600)
- **Faculty**: Green gradient (from-green-500 to-green-600)

### Responsive Breakpoints
- **Mobile**: Single column, stacked cards
- **Tablet**: 2 columns (md:grid-cols-2)
- **Desktop**: 3 columns (md:grid-cols-3)

### Accessibility
- Semantic HTML structure
- Keyboard navigation support
- ARIA labels for icons
- High contrast colors
- Clear visual hierarchy

## Security Considerations

### What's Protected
✅ Authentication flow unchanged
✅ JWT token validation intact
✅ Rate limiting still enforced
✅ Password hashing unchanged
✅ CSRF protection active
✅ Input validation maintained

### What's Added
- Demo credentials visible in development only
- Copy-to-clipboard convenience feature
- Auto-fill capability (no bypass)
- Environment-based visibility control

### What's NOT Done
❌ No authentication bypass
❌ No auto-login functionality
❌ No production credential exposure
❌ No security compromises

## Browser Compatibility
- Chrome 90+
- Firefox 88+
- Safari 14+
- Edge 90+

## Dependencies
- React 18+
- Lucide React (icons)
- Shadcn/ui components
- Tailwind CSS

## Troubleshooting

### Demo accounts not visible
**Solution**: Check environment variables
```bash
# Verify mode
echo %NODE_ENV%

# Or force demo mode
VITE_DEMO_MODE=true npm run dev
```

### Copy not working
**Solution**: Check browser permissions for clipboard API

### Styling issues
**Solution**: Ensure Tailwind CSS is properly configured

## Future Enhancements
- Add more demo accounts (Student, Admin)
- QR code for quick login
- Demo data reset button
- Role switching without logout
- Demo session indicator

## Support
For issues or questions:
- Check this documentation
- Review environment configuration
- Verify browser compatibility
- Contact development team

---

**Last Updated**: April 2026
**Version**: 1.0.0
**Feature Status**: Production Ready
