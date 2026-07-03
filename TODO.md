# TODO - Smart Parking Management System (QA verification)

## Step 1: Security fix
- [x] Lock down `PUT /api/users/:id/role` to `authenticateToken` + `authorizeRole('superadmin')`.

## Step 2: Validation
- [x] Run backend unit tests (pass).
- [x] Complete frontend production build (built successfully).

## Step 3: Runtime smoke tests
- [x] Smoke `/api/health` (OK).
- [x] Negative auth smoke: refresh with missing token returns 401.
- [x] Negative auth smoke: GET `/api/users` without token returns 401.
- [x] Smoke auth flows: login with demo accounts.
- [x] Smoke dashboard load after login.

## Step 4: Security audit
- [x] Confirm CORS allows browser login flow.
- [x] Confirm JWT secret + token verification works end-to-end.

## Step 5: Final report
- [x] Update `PRODUCTION_READINESS_REPORT.md` + produce final report JSON.

