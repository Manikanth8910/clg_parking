# Performance Report

## Optimizations Applied

| Area | Change | Expected Impact |
|------|--------|-----------------|
| Database | 10 indexes on hot columns | Faster ticket/vehicle lookups |
| Email | Singleton transporter with connection pool | Reduced SMTP handshake overhead |
| API | `compression` middleware | ~60-70% smaller JSON responses |
| Notifications | Async queue vs inline send | Faster violation API response |
| Frontend | 30s polling on ticket list | Reduced load vs 5s polling |
| Pagination | Ticket list `limit`/`offset` | Bounded query results |
| SQLite | `PRAGMA foreign_keys` + indexes | Consistent joins |

## Query Patterns

- Ticket list: single JOIN query with SLA + violation counts
- Analytics: aggregated COUNT/GROUP BY with indexes
- Notification queue: indexed `(status, scheduled_at)` for worker scans

## Monitoring

- Health endpoint exposes uptime and DB connectivity
- Winston logs with rotation (5MB × 5 files in production-server)
- PM2 memory restart at 512MB

## Future Scaling Path

1. SQLite → PostgreSQL (schema compatible)
2. In-memory CSRF → Redis
3. Notification queue → dedicated worker service
4. CDN for static uploads / Cloudinary for all evidence images
