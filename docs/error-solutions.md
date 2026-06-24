# Error Solutions Knowledge Base

## Backend

### 400 Bad Request on Status Transition
- **Symptoms**: UI allows status change, but backend rejects with 400 error.
- **Root Cause**: Desync between UI visibility logic and backend state machine constraints.
- **Resolution**: Removed overly restrictive backend check allowing Admins to force-verify spots.
- **Prevention**: Ensure frontend component disable/hide conditions perfectly mirror backend validation schema.

## Capacitor / Android

### Blank White Screen on App Launch
- **Symptoms**: Android APK launches but shows only a blank white screen. No UI is rendered.
- **Root Cause**: 
  1. Vite generated absolute asset paths (`/assets`) instead of relative paths (`./assets`).
  2. Android OS blocked HTTP (cleartext) network requests to local developer IPs.
- **Resolution**: 
  1. Add `base: './'` to `vite.config.ts`.
  2. Add `android:usesCleartextTraffic="true"` to `AndroidManifest.xml`.
- **Prevention**: Always use relative paths for Capacitor builds and configure network security for local Wi-Fi testing.
