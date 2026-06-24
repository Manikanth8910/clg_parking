# Smart Campus Vehicle Compliance System – Architecture

## Overview

Full-stack parking compliance platform: React (Vite) frontend, Express API, SQLite database (PostgreSQL-ready schema).

```mermaid
flowchart TB
  subgraph Client
    FE[React Frontend]
    Faculty[Faculty Ticket Portal]
    Security[Security Dashboard]
    Admin[Admin Analytics]
  end

  subgraph API[Express API :7000]
    Auth[Auth + Refresh Tokens]
    CSRF[CSRF Protection]
    Tickets[Ticket Service]
    Vehicles[Vehicle Service]
    SLA[SLA Scheduler]
    Queue[Notification Queue]
    Audit[Audit Logger]
  end

  subgraph Data
    DB[(SQLite)]
    Uploads[Uploads / Cloudinary]
  end

  subgraph External
    WA[WhatsApp API]
    Email[Gmail SMTP]
    SMS[Twilio SMS]
  end

  FE --> Auth
  Faculty --> Tickets
  Security --> Vehicles
  Admin --> Tickets
  Auth --> DB
  Tickets --> DB
  Vehicles --> Tickets
  Tickets --> Queue
  Queue --> WA
  Queue --> Email
  Queue --> SMS
  SLA --> Tickets
  Audit --> DB
  Vehicles --> Uploads
```

## Core Workflows

1. **Violation → Ticket**: Security reports violation → `createViolationTicket()` creates `tickets` + `violation_logs` + SLA + queues notifications.
2. **Faculty Response**: Owner views `/my-tickets` → acknowledges → messages security with read receipts.
3. **SLA**: Background job checks deadlines → warnings → auto-escalation to `ESCALATED`.
4. **Auth**: Short-lived JWT (15m) + rotating refresh tokens in `refresh_tokens` table.

## Security Layers

- Helmet security headers, rate limiting, HPP protection
- CSRF on authenticated mutating routes
- Input sanitization (XSS + SQL patterns)
- Separate `ENCRYPTION_KEY` from `JWT_SECRET`
- AES-256-GCM field encryption with legacy CBC fallback
- Role-based access on all sensitive routes
- Vehicle ownership checks on CRUD
