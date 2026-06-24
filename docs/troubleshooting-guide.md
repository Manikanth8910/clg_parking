# Troubleshooting Guide

## Frontend / Mobile App

### App Shows Blank White Screen
1. **Check Vite Config**: Ensure `base: './'` is set in `vite.config.ts` so Capacitor can find the built assets.
2. **Check Cleartext Traffic**: If connecting to a local backend over Wi-Fi (`http://192.168.x.x`), ensure `android:usesCleartextTraffic="true"` is enabled in `AndroidManifest.xml`.
3. **Verify IP Address**: Make sure the phone and development machine are on the exact same Wi-Fi network.

## Backend

### 400 Bad Request on Valid UI Actions
1. **Check Role Permissions**: Verify the token role matches the route guards.
2. **Check State Machine Validation**: Ensure the requested status transition (e.g. OPENED -> VERIFIED) isn't strictly prohibited by backend logic in `vehicles.js`.
