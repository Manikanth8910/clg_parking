# Google OAuth Fix Instructions

## Issue: redirect_uri_mismatch Error

You're getting this error because the redirect URI in your Google Cloud Console doesn't match what your application is sending.

## Quick Fix Steps

### 1. Go to Google Cloud Console
Visit: https://console.cloud.google.com/

### 2. Select Your Project
- Make sure you're in the correct project
- Your OAuth Client ID: `493558551796-dk1psi1ctmvdildk5ujs8mqsqd7vf7tv.apps.googleusercontent.com`

### 3. Update Authorized Redirect URIs
Go to: **APIs & Services** > **Credentials** > **OAuth 2.0 Client ID**

**Add these exact URIs:**
```
http://localhost:3204
http://localhost:3204/
http://localhost:3204/login
http://localhost:3204/signup
http://localhost:3204/select-role
```

### 4. Update Authorized JavaScript Origins
**Add these exact origins:**
```
http://localhost:3204
http://localhost:3204/
```

### 5. Save Changes
- Click "Save" at the bottom
- Wait a few minutes for changes to propagate

## Current Configuration Status

### Frontend Configuration
- **Client ID**: `493558551796-dk1psi1ctmvdildk5ujs8mqsqd7vf7tv.apps.googleusercontent.com` 
- **Frontend URL**: `http://localhost:3204`
- **Backend URL**: `http://localhost:6202`

### Backend Configuration
- **Google Client ID**: Configured in `.env.production`
- **Google Client Secret**: Needs to be set (currently placeholder)

## What I've Fixed

1. **Frontend Environment**: Updated vite.config.ts with your Google Client ID
2. **API Proxy**: Fixed to point to port 6202 (backend)
3. **Auto-restart**: Frontend automatically restarted with new config

## Next Steps

1. **Update Google Cloud Console** with the redirect URIs above
2. **Test Google OAuth** by refreshing http://localhost:3204
3. **Try login with Google** using your `24071a0586@vnrvjiet.in` account

## Alternative: Use Demo Credentials

If Google OAuth still doesn't work, you can test with demo accounts:

| Email | Password | Role |
|-------|----------|------|
| superadmin@vnr.edu | SuperAdmin123! | Super Admin |
| admin@vnr.edu | Admin123! | Admin |
| security@vnr.edu | Security123! | Security |
| faculty@vnr.edu | Faculty123! | Faculty |

## Troubleshooting

### If it still doesn't work:
1. **Clear browser cache** for localhost:3204
2. **Check Google Cloud Console** - make sure URIs match exactly
3. **Wait 5-10 minutes** after saving changes in Google Console
4. **Restart frontend** - it should auto-restart when vite.config.ts changes

### Common Mistakes:
- Missing trailing slash (/) in URIs
- Using https instead of http for localhost
- Forgetting to save changes in Google Console
- Using wrong OAuth client ID

## Current Status
- Backend: Running on http://localhost:6202
- Frontend: Running on http://localhost:3204  
- Google Client ID: Configured
- Redirect URIs: Need to be updated in Google Console

**After updating Google Cloud Console, your Google OAuth should work perfectly!**
