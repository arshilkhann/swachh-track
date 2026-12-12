# DECISIONS.md

## DEC-001
- **Decision**: Implement the backend in **TypeScript** on Node.js 24 + Express.js + Prisma ORM + Zod.
- **Why**: Matches the `frontend/` TypeScript ecosystem, provides compile-time safety with Prisma-generated types and `z.infer`, and builds cleanly to `dist/` via `tsc`.
- **Alternatives considered**: Plain JavaScript (`src/*.js`).
- **Impact**: `backend/tsconfig.json`, `tsx` for dev, `tsc` build for production.
- **Date**: 2026-12-09

## DEC-002
- **Decision**: Use a single shared PostgreSQL 16 schema with `tenantId` on all tenant-owned tables and transaction-scoped `app.current_tenant_id` for PostgreSQL RLS, seeded with default tenant `nmc-nashik` (`Nashik Municipal Corporation`).
- **Why**: Directly aligns with Architecture Handoff §1 & §4 while avoiding premature microservices or multi-database complexity.
- **Alternatives considered**: Single-tenant schema without `tenantId`, or schema-per-tenant.
- **Impact**: Every repository operates inside `runWithTenant(tenantId, ...)`.
- **Date**: 2026-12-09

## DEC-003
- **Decision**: Use short-lived JWT access tokens (15m) + opaque rotating refresh tokens stored as SHA-256 hashes in `refresh_sessions`.
- **Why**: Satisfies Architecture Handoff §8 and PRD `FR-AUTH-02..04` (revocable logout, role changes reflected immediately via DB lookup).
- **Alternatives considered**: Stateless long-lived JWT without refresh revocation; cookie-only server sessions.
- **Impact**: `/auth/login`, `/auth/refresh`, `/auth/logout` endpoints and `authenticate` middleware querying current DB user.
- **Date**: 2026-12-09

## DEC-004
- **Decision**: Store uploaded evidence photos in a private local directory (`backend/storage/evidence/`) abstracted behind a `StorageProvider` interface, served exclusively through `GET /api/v1/evidence/:id/file` after RBAC/ownership verification.
- **Why**: Satisfies PRD `NFR-PRIV-01` & `NFR-UPL-01` ("direct file URLs are not public") without requiring cloud S3 credentials for local MVP verification, while remaining S3-ready.
- **Alternatives considered**: Public `express.static('/uploads')` (rejected for privacy violation) or hardcoding AWS S3.
- **Impact**: Multer memory/temp validation + magic-byte signature verification + private file streaming.
- **Date**: 2026-12-09

## DEC-005
- **Decision**: Keep complaint intake `beforePhoto` optional on the backend (`FR-CMP-02`), while supporting Multer upload (`POST /evidence/upload`) and returning structured photo metadata compatible with the frontend.
- **Why**: PRD `FR-CMP-02` specifies an optional photograph, whereas the frontend UI currently prompts for geotagged photo. Keeping it optional on the backend supports both without blocking PRD acceptance tests.
- **Alternatives considered**: Requiring photo on backend API.
- **Impact**: `beforeEvidenceId` is optional in `POST /complaints`.
- **Date**: 2026-12-09

## DEC-006
- **Decision**: Include modular backend endpoints for frontend-implemented features (`VehicleRoute`/QR check-ins and `EventPickupRequest`) and citizen `SUBMITTED`-only complaint withdrawal (`DELETE /complaints/:id` soft-delete), clearly marked as frontend-aligned extensions.
- **Why**: Existing `frontend/src` screens actively implement these workflows; providing real backend endpoints ensures full frontend compatibility while keeping PRD P0 complaint lifecycle pure.
- **Alternatives considered**: Omitting routes/events/withdrawal and leaving frontend screens disconnected.
- **Impact**: Additional `routes` and `events` domain modules and `deletedAt` soft-delete on `Complaint`.
- **Date**: 2026-12-09

## DEC-007
- **Decision**: Driver/vehicle availability rule for MVP assignment: a vehicle in `MAINTENANCE` or `INACTIVE` status and an `INACTIVE` driver cannot be assigned; concurrent assignment requests on the same complaint use atomic optimistic/status-guarded transactions (`SUBMITTED|UNDER_REVIEW|ASSIGNED|IN_PROGRESS`) so two supervisors cannot silently overwrite each other, and vehicles/drivers can hold multiple assigned tasks across a shift unless explicitly blocked by maintenance/deactivation.
- **Why**: PRD §22 Question 11 notes fleet availability rules are pending municipal policy; this provides safe transactional concurrency and active-resource validation without blocking normal multi-task driver queues (`FR-DRV-01` shows a list of tasks).
- **Alternatives considered**: Restricting a driver/vehicle to strictly 1 active complaint at a time (would break seed data where Santosh Pawar holds multiple active complaints).
- **Impact**: `operations.service.ts` checks `driver.status === 'ACTIVE'`, `vehicle.status === 'ACTIVE'`, and verifies complaint state atomically inside transaction.
- **Date**: 2026-12-09
