# Phase 8 — Database Performance Review (§4)

## Index audit result

Phase 2–6 already shipped a strong index set; Phase 8 verified coverage against real query paths and added the queue's own indexes. Highlights verified in `prisma/schema.prisma`:

| Query path | Index present |
| --- | --- |
| CRM lead pipeline/filters | `(institutionId, stage)`, `(institutionId, assignedToUserId)`, `(institutionId, createdAt)` |
| Lead duplicate detection | `(institutionId, email)`, `(institutionId, phone)` |
| Lead follow-up sweeps | `(followUpAt)` |
| Admission lists/decisions | `(institutionId, status)`, `(institutionId, counsellorUserId)`, `(createdAt)` |
| Appointment conflict checks | `(institutionId, counsellorUserId, scheduledStart)` — the exact conflict predicate |
| Task workload/overdue | `(institutionId, status, dueAt)`, `(institutionId, assignedToUserId, status)` |
| Communications dispatch | `(institutionId, channel, createdAt)`, `(institutionId, status)` |
| Documents | `(institutionId, category)`, `(verificationStatus)`, `(applicationId)`, access log `(documentId, createdAt)` |
| Billing | `(subscriptionId, createdAt)` payments, `(institutionId, issuedAt)` invoices, `(planId, status)`, `(currentPeriodEnd)` sweeps |
| Audit | `(institutionId, createdAt)`, `(action)` |
| Job queue (NEW) | `(status, runAt)` claim query; `(name, idempotencyKey)` unique; `(institutionId, name, status)` |

## Observations (honest, unfixed items documented)

- **No N+1s found in the hot CRM/admission list paths** — Phase 6 list routes use grouped queries/count selects; detail routes fetch relations in single queries.
- **Pagination** is implemented on leads, applications, tasks, audit logs, invoices, subscriptions (page/limit with caps). The tenant-health API caps at 100 institutions per request by design.
- **Aggregations** (analytics, revenue, health) run as SQL group-bys, not JS loops.
- **Connection pooling**: Prisma uses the Supabase pooled connection string in production (documented in env reference); local dev is a single SQLite file. Explicit pool sizing is a deploy-time knob, not code.
- **Query timeouts**: Prisma default; Supabase statement timeouts should be configured at the provider level (documented in deployment checklist as an ops task).
- **Transaction boundaries**: `withTenantTransaction` is used for institution registration and multi-row mutations (plans/payments); the broader RLS-related rewiring is tracked in phase8-rls-status.md, not silently skipped.
- **Reversibility**: the only Phase 8 schema change (`platform_jobs`) ships with an idempotent up-SQL and a clean down-SQL.

## Files

- `prisma/schema.prisma` (PlatformJob model), `db/sql/phase8-postgres-up.sql` / `phase8-postgres-down.sql`.
