# Project Lessons Learned

## Build Tools & Mobile
1. **Vite + Capacitor Routing**: Vite natively uses absolute root paths. Capacitor requires relative paths. Always set `base: './'` when building for mobile.
2. **Local Mobile Testing**: Android enforces HTTPS. When testing APIs over local Wi-Fi, Cleartext Traffic must be explicitly permitted.

## Architecture
1. **State Machine Consistency**: Frontend UI conditional rendering must never permit an action that the Backend explicitly rejects due to state constraints. Admin override permissions must be accounted for in the backend validation logic.
