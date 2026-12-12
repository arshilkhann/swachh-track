# CONTEXT.md

## Project Name
**Swachh Track** — Smart Waste Management & Municipal Complaint System

## Project Purpose
A role-based, tenant-ready municipal operations platform enabling citizens to submit geotagged waste complaints and track resolution timelines, supervisors to review, prioritize, assign, and verify field work, drivers to execute assigned tasks with completion evidence, and municipal administrators to govern master data, users, reports, and audit logs. Initial deployment targets **Nashik Municipal Corporation (NMC)**, Maharashtra, India.

## Target Users
- **Citizen** (`CITIZEN`): Register/sign in, submit complaints with location/photo, track timeline, withdraw `SUBMITTED` complaints, submit post-resolution feedback, track scheduled ward collection vans, request event bulk waste pickups.
- **Driver** (`DRIVER`): View assigned tasks, start work, upload completion photo evidence, report field blockers, scan ward stop QR codes, complete event pickups.
- **Supervisor** (`SUPERVISOR`): Review complaint queue, prioritize, assign/reassign drivers and vehicles, reject with reason, verify completion evidence or return work, approve/decline event vehicle dispatches, view reports.
- **Municipal Administrator** (`ADMIN`): Provision staff, manage roles/account status, manage wards/areas/categories/vehicles/schedules, inspect audit logs, view aggregate reports and CSV exports.

## Core Modules
1. **Auth & Sessions** (`auth`): Citizen registration, login, JWT access + rotating refresh tokens, logout.
2. **Users & RBAC** (`users`): Profile read/update, admin staff provisioning, role & status management.
3. **Tenants** (`tenants`): Municipality boundary (`Nashik Municipal Corporation`), tenant-context middleware.
4. **Master Data** (`master-data`): Wards, areas, waste categories, vehicles, collection schedules.
5. **Complaints & Lifecycle** (`complaints`): Submission, unique reference (`NMC-YYYY-NNNNN`), state machine, append-only status history, withdrawal (`SUBMITTED` only), citizen feedback.
6. **Evidence** (`evidence`): Private local/object storage upload (Multer), MIME/size validation, authorized streaming access.
7. **Operations & Driver Execution** (`operations`, `driver`): Queue filtering, transactional driver/vehicle assignment, driver task execution, blockers, verification/return.
8. **Routes & Event Pickups** (`routes`, `events`): Frontend-aligned scheduled route tracking, stop QR scan check-ins, and event bulk pickup workflow.
9. **Reporting, Audit & Notifications** (`reports`, `audit`, `notifications`): Filtered KPI aggregates, CSV export, append-only audit log, in-app notifications.

## Technology Stack
- **Frontend**: React 19, Vite, TypeScript, Tailwind CSS, Leaflet + OpenStreetMap (`frontend/`).
- **Backend**: Node.js (v24), TypeScript, Express.js REST API (`/api/v1`), Zod validation, Multer file upload.
- **Database**: PostgreSQL 16 + Prisma ORM + PostgreSQL Row-Level Security (RLS) defense in depth.
- **Auth & Security**: `bcrypt`, signed JWT access tokens + hashed revocable refresh tokens, Helmet, CORS, `express-rate-limit`.

## Backend Architecture
Tenant-aware **modular monolith** following strict layering:
`Routes -> Validation (Zod) -> Controllers -> Services -> Repositories -> Prisma/PostgreSQL`

## Database & Multi-Tenancy Strategy
Shared PostgreSQL 16 database and shared schema with `tenant_id` on every tenant-owned table, mandatory repository tenant filtering, composite foreign keys, and transaction-scoped `SET LOCAL app.current_tenant_id` for PostgreSQL RLS.

## Authentication & Authorization Strategy
- **Authentication**: Short-lived JWT access token (`Authorization: Bearer <token>`) + rotating revocable DB-backed refresh token.
- **Authorization**: Server-side RBAC + object-level ownership/scope checks using the **current database role and status** on every request (never trusting client-supplied role, `userId`, or `tenantId`).

## Important Integrations
- **Private File Storage**: Local private storage directory (abstracted behind a storage service interface so S3/GCS/MinIO can replace it for production).
- **Maps / Geolocation**: Leaflet/OSM and browser GPS handled on frontend; backend validates paired coordinates and stores them privately.
- **Email/SMS**: Out of MVP P0 scope (async notification interface stubbed for in-app records first).

## Current Implementation Status & Phase
- **Phase**: Phase 1 (MVP Backend Complete; ready for PostgreSQL 16 provisioning & frontend API wiring).
- **Status**: All `/docs` context files and `backend/` domain modules, Prisma schema, RLS SQL, seed script, and unit/integration tests implemented and verified via `tsc` and `vitest`.

## Important Constraints
- No payment gateways, citizen billing, subscriptions, KYC, AI classification, or external municipal ERP integrations in MVP.
- Photos, coordinates, and internal staff notes must remain private and access-controlled.
- Service timing metrics must not be labelled as binding SLA compliance.
- All business state transitions must update complaint status, append-only status history, and audit log atomically in a database transaction.
