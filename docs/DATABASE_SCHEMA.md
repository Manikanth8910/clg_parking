# Database Schema (v2)

## Entity Relationships

```mermaid
erDiagram
  users ||--o{ tickets : reports
  users ||--o{ refresh_tokens : has
  users ||--o{ audit_logs : performs
  vehicles ||--o{ tickets : receives
  vehicles ||--o| vehicle_violation_counts : tracks
  tickets ||--o{ ticket_transitions : history
  tickets ||--o{ ticket_messages : conversation
  tickets ||--o| ticket_sla : deadline
  tickets ||--o{ violation_logs : audit
  tickets ||--o{ notification_queue : notifies
```

## Key Tables

| Table | Purpose |
|-------|---------|
| `tickets` | Canonical violation ticket (status lifecycle) |
| `violation_logs` | Notification audit trail linked via `ticket_id` |
| `ticket_transitions` | Status change history |
| `ticket_messages` | Two-way messaging with `read_at` |
| `ticket_sla` | Response/resolution deadlines + warning flags |
| `vehicle_violation_counts` | Repeat offender tracking |
| `notification_queue` | Async delivery with retry |
| `refresh_tokens` | Secure refresh token rotation |
| `audit_logs` | Security audit trail |

## Ticket Status Lifecycle

`OPEN` → `ACKNOWLEDGED` → `IN_PROGRESS` → `RESOLVED` → `CLOSED`

Branches: `ESCALATED` from OPEN/ACKNOWLEDGED/IN_PROGRESS (manual or SLA breach).

## Indexes

- `idx_tickets_status`, `idx_tickets_vehicle`
- `idx_violation_logs_ticket`
- `idx_notification_queue_status`
- `idx_users_email_hash`
- `idx_vehicles_number`, `idx_vehicles_email`

## Migrations

Run: `cd backend && npm run migrate`
