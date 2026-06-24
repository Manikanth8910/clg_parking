# Google OAuth Configuration Fix

## Current Status
❌ Google Login: DISABLED (origin_mismatch error)
✅ Email/Password Login: WORKING (use demo accounts)

---

## Quick Fix: Use Demo Accounts (No Google Needed)

Google login has been temporarily disabled. Use these credentials instead:

| Email | Password |
|-------|----------|
| superadmin@demo.com | superadmin |
| security@demo.com | security |
| faculty@demo.com | faculty |
| admin@demo.com | admin |
| student@demo.com | student |

**Login URL:** http://localhost:3202/login

---

## To Re-Enable Google Login

### Step 1: Update Google Cloud Console

1. **Visit Google Cloud Console:**
   https://console.cloud.google.com/

2. **Select your project** (or create new one)

3. **Go to: APIs & Services → Credentials**

4. **Click on your OAuth 2.0 Client ID** 
   (Current ID: 493558551796-dk1psi1ctmvdildk5ujs8mqsqd7vf7tv)

5. **Add Authorized JavaScript origins:**
   ```
   http://localhost:3202
   http://127.0.0.1:3202
   ```

6. **Add Authorized redirect URIs:**
   ```
   http://localhost:3202
   http://localhost:3202/login
   http://localhost:3202/auth/google/callback
   http://127.0.0.1:3202
   http://127.0.0.1:3202/login
   ```

7. **Click Save**

8. **Wait 5-10 minutes** for changes to propagate

### Step 2: Enable Google Login in App

Edit `frontend/.env`:
```env
# Change this:
VITE_DISABLE_GOOGLE_LOGIN=true

# To this:
VITE_DISABLE_GOOGLE_LOGIN=false
```

### Step 3: Restart Frontend

```bash
cd frontend
npm run dev
```

---

## Common Google OAuth Errors

### Error: origin_mismatch
**Cause:** JavaScript origin not registered in Google Console
**Fix:** Add `http://localhost:3202` to Authorized JavaScript origins

### Error: redirect_uri_mismatch
**Cause:** Redirect URI not registered
**Fix:** Add redirect URIs to Google Console

### Error: invalid_client
**Cause:** Wrong Client ID or Client Secret
**Fix:** Verify VITE_GOOGLE_CLIENT_ID in frontend/.env

### Error: access_denied
**Cause:** User denied permission
**Fix:** User needs to click "Allow" in Google consent screen

---

## Production Setup

For production deployment, add your production domain:

**Authorized JavaScript origins:**
```
https://yourdomain.com
```

**Authorized redirect URIs:**
```
https://yourdomain.com
https://yourdomain.com/login
https://yourdomain.com/auth/google/callback
```

---

## Alternative: Create New OAuth Credentials

If you don't have access to the existing OAuth client:

1. **Go to Google Cloud Console**
2. **APIs & Services → Credentials**
3. **Click "Create Credentials" → OAuth client ID**
4. **Application type:** Web application
5. **Name:** VNR Parking System
6. **Authorized JavaScript origins:**
   - http://localhost:3202
   - http://127.0.0.1:3202
7. **Authorized redirect URIs:**
   - http://localhost:3202
   - http://localhost:3202/login
8. **Click Create**
9. **Copy the Client ID**
10. **Update frontend/.env:**
    ```env
    VITE_GOOGLE_CLIENT_ID=your-new-client-id
    ```

---

## Current Configuration

**Frontend .env:**
```env
VITE_GOOGLE_CLIENT_ID=493558551796-dk1psi1ctmvdildk5ujs8mqsqd7vf7tv.apps.googleusercontent.com
VITE_API_TARGET=http://127.0.0.1:6202
VITE_DEMO_MODE=true
VITE_DISABLE_GOOGLE_LOGIN=true  # Google login disabled
```

**Backend .env:**
```env
GOOGLE_CLIENT_ID=493558551796-dk1psi1ctmvdildk5ujs8mqsqd7vf7tv.apps.googleusercontent.com
GOOGLE_CLIENT_SECRET=(your-secret)
```

---

## Testing Google Login

After configuration:

1. **Restart frontend:** `npm run dev`
2. **Go to:** http://localhost:3202/login
3. **Click:** "Continue with Google"
4. **Should redirect to:** Google consent screen
5. **After approval:** Redirects back to app
6. **If new user:** Shows profile completion dialog
7. **If existing:** Logs in directly

---

## Notes

- Google login is **optional** - demo accounts work without it
- Email/password login is fully functional
- Google OAuth is only needed if you want Google Sign-In
- Demo accounts are sufficient for testing all features

---

**Status:** Google login temporarily disabled ✅
**Demo accounts:** Working perfectly ✅
**Email login:** Working perfectly ✅
