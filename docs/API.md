# API Documentation

Base URL: `http://localhost:7000/api`

## Authentication

| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| POST | `/auth/register` | No | Register (email verification required) |
| POST | `/auth/login` | No | Login → JWT + refresh token |
| POST | `/auth/refresh` | Refresh cookie | Rotate tokens |
| POST | `/auth/logout` | Yes | Revoke refresh token |
| POST | `/auth/verify-email` | No | Verify email with token |
| POST | `/auth/resend-verification` | No | Resend verification email |
| GET | `/csrf-token` | Yes | Get CSRF token for mutations |

## Tickets

| Method | Endpoint | Roles | Description |
|--------|----------|-------|-------------|
| GET | `/tickets` | user, security, admin | List tickets (users see own) |
| GET | `/tickets/:id` | owner, security, admin | Ticket detail + history |
| POST | `/tickets` | security, admin | Create ticket |
| PATCH | `/tickets/:id/status` | security, admin | Update status |
| POST | `/tickets/:id/acknowledge` | user (owner) | Acknowledge violation |
| GET | `/tickets/:id/messages` | participant | Conversation history |
| POST | `/tickets/:id/messages` | participant | Send message |
| POST | `/tickets/:id/messages/read` | participant | Mark messages read |

## Violations (Security)

| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/vehicles/notify-owner` | Create ticket + queue notifications |
| GET | `/vehicles/violations/all` | All violation logs |
| GET | `/vehicles/violations/active` | Active violations |

## Analytics (admin, superadmin)

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/analytics/overview` | KPIs dashboard |
| GET | `/analytics/violations-by-area` | By location |
| GET | `/analytics/violations-by-department` | By department |
| GET | `/analytics/repeat-offenders` | Repeat offender list |
| GET | `/analytics/monthly-trends` | 12-month trends |
| GET | `/analytics/sla-dashboard` | SLA monitoring |

## System

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/health` | Health check with DB status |

All mutating authenticated requests require `X-CSRF-Token` header.
