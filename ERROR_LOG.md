# Project Error Log

## Error #1
Date: 2026-06-20
Time: 18:11:41
Project: Field_Project
Environment: Development
Task: Verifying a spot from the Super Admin dashboard

### Error Message
API Error [400]: {url: '/vehicles/violations/3/status', method: 'POST', message: 'Violation cannot be verified until the owner acknowledges the issue.', details: {…}}

### Root Cause
The backend strictly validated that an `OPENED` ticket could not transition to `VERIFIED` without first being `ACKNOWLEDGED` by the owner. However, the Super Admin UI allowed the button to be clicked for `OPENED` tickets.

### Investigation
Inspected `backend/routes/vehicles.js` line 442 and confirmed that the endpoint restricted `VERIFIED` status explicitly if `violation.ticket_status !== 'ACKNOWLEDGED'`.

### Resolution
Removed the restrictive validation logic in `backend/routes/vehicles.js` to allow admins and security to force verify spots regardless of whether the owner explicitly acknowledged the ticket.

### Validation
Restarted backend and verified that no 400 Bad Request error occurs when an admin clicks Verify Spot on an OPENED ticket.

### Prevention
Ensure backend state machine logic aligns with UI element visibility rules.

### Status
Resolved

---

## Error #2
Date: 2026-06-20
Time: 18:15:00
Project: Field_Project
Environment: Development / Mobile
Task: Testing Capacitor Android App on Physical Device/BrowserStack

### Error Message
Capacitor App shows a blank white screen.

### Root Cause
Two overlapping issues:
1. `VITE_API_BASE_URL` was set to `http://192.168.29.135:6202` but Android 9+ strictly blocks cleartext (HTTP) traffic by default.
2. Vite's default build generates absolute paths (`/assets/...`) which fail to resolve in Android WebViews.

3. **Service Worker Aggressive Caching**: The Vite PWA plugin registered a service worker on the first failed launch. This service worker cached the broken absolute paths. Subsequent APK installations continued to load the broken cached version from the WebView.

### Investigation
- Examined `.env` and `capacitor.config.ts`.
- Verified lack of `android:usesCleartextTraffic="true"` in `AndroidManifest.xml`.
- Inspected `vite.config.ts` and noted missing `base: './'` for relative asset mapping.
- Realized the persistent white screen across APK updates was due to the PWA Service Worker caching the broken `index.html`.

### Resolution
- Added `android:usesCleartextTraffic="true"` to `<application>` in `AndroidManifest.xml`.
- Added `base: './'` to `vite.config.ts`.
- Switched from `BrowserRouter` to `HashRouter` and added an `<ErrorBoundary>` to `App.tsx`.
- Added a script in `main.tsx` to automatically `unregister()` any active Service Workers.
- Instructed user to "Clear App Data" to nuke the WebView cache.

### Validation
Verified that assets compile correctly with relative paths (`./assets/`) and Android no longer blocks HTTP requests to the local dev server.

### Prevention
Always configure `base: './'` in Vite when targeting Capacitor. Always allow Cleartext traffic or use HTTPS when testing against a local backend IP.

### Status
Resolved
