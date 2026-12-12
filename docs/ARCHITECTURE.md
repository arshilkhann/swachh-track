# ARCHITECTURE.md

## High-Level System Architecture

```text
React + Vite Frontend (Citizen, Driver, Supervisor, Admin Portals)
        │  HTTPS / JSON + Multipart FormData (Bearer JWT)
        ▼
Express.js REST API (/api/v1) — Stateless Modular Monolith
  ├── Edge & Security Middleware (Helmet, CORS, Request-ID, Rate Limiter)
  ├── Auth & Tenant Context Middleware (JWT Verify -> Live DB User -> Tenant/RBAC)
  ├── Validation Middleware (Zod Schemas)
  └── Domain Modules (Routes -> Controllers -> Services -> Repositories)
        │
        ├──► Prisma ORM (Transaction-scoped `app.current_tenant_id`)
        │         └──► PostgreSQL 16 (Shared Schema + RLS + Composite FKs)
        │
        └──► Private File Storage (`storage/evidence/` via StorageService)
```

## Request Execution Flow
```text
HTTP Request
   ↓
Request ID + Structured Logger + Helmet + CORS + Rate Limit
   ↓
Route Match (`/api/v1/...`)
   ↓
Auth Middleware (Verify JWT -> Load DB User & Active Status -> Set req.auth)
   ↓
Role / Permission Guard (`requireRole(...)`)
   ↓
Zod Validation Middleware (`validate(schema)`)
   ↓
Controller (Extract validated payload + auth context -> call Service -> send JSON)
   ↓
Service (Business rules, state transitions, ownership checks, DB transaction)
   ↓
Repository (Mandatory `tenantId` filter + Prisma queries inside tenant transaction)
   ↓
PostgreSQL 16 (with RLS defense-in-depth)
```

## Domain Module Boundaries
1. **Auth Module**: Registration (`CITIZEN` only), login, token refresh, logout.
2. **Users Module**: Own profile read/update, admin user/role/status governance.
3. **Master Data Module**: Wards, areas, waste categories, vehicles, collection schedules.
4. **Complaints Module**: Intake, unique reference generation, citizen ownership queries, withdrawal (`SUBMITTED`), feedback, append-only `ComplaintStatusHistory`.
5. **Operations Module**: Supervisor queue, review/priority, transactional driver+vehicle assignment/reassignment, rejection, verification/return.
6. **Driver Module**: Assigned tasks list, start task, submit completion evidence, report blocker.
7. **Evidence Module**: Multipart upload validation, private persistence, authorized binary streaming.
8. **Routes & Events Module**: Scheduled vehicle route stop tracking, QR stop scan, event pickup workflow.
9. **Reporting & Audit Module**: Aggregated metrics, CSV export, immutable `AuditLog`, in-app `Notification`.

## Synchronous vs Asynchronous Boundaries
- **Synchronous (Transactional)**: Login/refresh, complaint creation, status transitions, assignments, evidence linking, feedback, master-data mutations, status history, and audit log writes.
- **Best-effort / Decoupled**: In-app notification generation and future external email/SMS hooks run after or alongside commits without rolling back valid complaint state transitions if external delivery fails.

## Multi-Tenancy Isolation
- Every tenant-scoped table includes `tenantId` (`tenant_id`).
- `runWithTenant(tenantId, fn)` executes inside `prisma.$transaction`, setting `SELECT set_config('app.current_tenant_id', $1, true)` so PostgreSQL RLS policies enforce isolation even if a repository query misses a filter.
- `Nashik Municipal Corporation` (`slug: "nmc-nashik"`) is seeded as the initial default tenant.
