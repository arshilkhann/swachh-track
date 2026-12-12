# REQUIREMENTS.md

Structured backend requirements derived from `Swachh Track PRD v1.0`, `SaaS Architecture & Frontend Design Handoff v1.0`, and inspected `frontend/src` expectations.

## Authentication & Account Management
- **REQ-001** | Source: PRD FR-AUTH-01 | Priority: P0 (High) | Status: Implemented
  - Description: Public registration creates `CITIZEN` accounts only with validated name, email, phone, and password (>= 8 chars). Reject duplicate email without leaking internal details.
  - Backend impact: `POST /api/v1/auth/register`, Zod schema, `bcrypt` hashing, User model, AuditLog (`CITIZEN_REGISTERED`).
- **REQ-002** | Source: PRD FR-AUTH-02, Arch §8 | Priority: P0 (High) | Status: Implemented
  - Description: Authenticate registered users with email/password; reject inactive/suspended accounts; rate-limit repeated failures; issue short-lived JWT access token + rotating refresh token.
  - Backend impact: `POST /api/v1/auth/login`, `POST /api/v1/auth/refresh`, `RefreshSession` model, auth rate limiter, AuditLog (`LOGIN_SUCCEEDED` / `LOGIN_FAILED`).
- **REQ-003** | Source: PRD FR-AUTH-03 | Priority: P0 (High) | Status: Implemented
  - Description: Authorize every protected endpoint using the live database user record (`role`, `status`, `tenantId`, `scope`), ignoring any client-supplied role/tenant claims.
  - Backend impact: `authenticate` + `requireRole` + `tenantContext` middleware.
- **REQ-004** | Source: PRD FR-AUTH-04 | Priority: P0 (High) | Status: Implemented
  - Description: Support logout/session invalidation by revoking the active refresh session token.
  - Backend impact: `POST /api/v1/auth/logout`, `RefreshSession.revokedAt`.
- **REQ-005** | Source: PRD FR-AUTH-05, FR-AUTH-06 | Priority: P0/P1 (High) | Status: Implemented
  - Description: Only `ADMIN` can provision staff accounts (`DRIVER`, `SUPERVISOR`, `ADMIN`), change roles/scopes, or activate/suspend accounts (preventing self-demotion/self-lockout). Changes are audited and notify admin.
  - Backend impact: `GET/POST /api/v1/admin/users`, `PATCH /api/v1/admin/users/:id/role`, `PATCH /api/v1/admin/users/:id/status`, AuditLog.

## Citizen Profile
- **REQ-006** | Source: PRD FR-USER-01, FR-USER-02 | Priority: P0/P1 (Medium) | Status: Implemented
  - Description: Authenticated user can view and update permitted own profile fields (`name`, `phone`, `scope`, optional `password` change) without modifying `role` or `status`.
  - Backend impact: `GET /api/v1/users/me`, `PATCH /api/v1/users/me`.

## Master Data & Tenant Configuration
- **REQ-007** | Source: PRD FR-ADM-01..04, FR-ADM-06..07 | Priority: P0/P1 (High) | Status: Implemented
  - Description: `ADMIN` manages wards/areas, waste categories, vehicles, and collection schedules (create, list, update, activate/deactivate). Active master data is readable by authorized workflows; inactive records remain readable for historical complaints.
  - Backend impact: `/api/v1/master/*` (public/auth read) and `/api/v1/admin/*` (write), Ward, Area, WasteCategory, Vehicle, CollectionSchedule models, AuditLog.

## Complaint Intake & Citizen Access
- **REQ-008** | Source: PRD FR-CMP-01..06, FR-USER-03 | Priority: P0 (High) | Status: Implemented
  - Description: Citizen submits complaint (`categoryKey`, `wasteType`, `title`, `description`, `ward`/`area`, paired `latitude`/`longitude` or neither, optional/attached photo). System generates unique reference (`NMC-YYYY-NNNNN`), creates initial `SUBMITTED` status history, supports idempotency key, and prevents cross-citizen access (`FR-CMP-07`).
  - Backend impact: `POST /api/v1/complaints`, `GET /api/v1/complaints`, `GET /api/v1/complaints/:id`, `GET /api/v1/complaints/:id/history`.
- **REQ-009** | Source: Frontend `deleteCitizenComplaint` | Priority: P1 (Medium) | Status: Implemented | ASSUMPTION
  - Description: Allow citizen owner to withdraw/delete their own complaint strictly while `status === 'SUBMITTED'`, recording an audit log entry (`COMPLAINT_DELETED`) and preserving audit trail.
  - Backend impact: `DELETE /api/v1/complaints/:id` (owner-only, `SUBMITTED` status guard, soft-delete or delete with audit record).

## Evidence Upload & Private Access
- **REQ-010** | Source: PRD FR-CMP-02, NFR-PRIV-01, NFR-UPL-01 | Priority: P0 (High) | Status: Implemented
  - Description: Securely upload complaint ("before") and completion ("after") photos via Multer with MIME type (`image/jpeg`, `image/png`, `image/webp`) and size limits (<= 5 MB), stored in private directory outside webroot. Retrieval requires authorization (complaint owner, assigned driver, supervisor, or admin).
  - Backend impact: `POST /api/v1/evidence/upload`, `GET /api/v1/evidence/:id/file`, `EvidenceAttachment` model, AuditLog on sensitive evidence access.

## Complaint Lifecycle, Operations & Driver Execution
- **REQ-011** | Source: PRD FR-LIFE-01..07, FR-OPS-01..06 | Priority: P0 (High) | Status: Implemented
  - Description: Enforce state machine `SUBMITTED -> UNDER_REVIEW -> ASSIGNED -> IN_PROGRESS -> PENDING_VERIFICATION -> RESOLVED`, plus `REJECTED` (mandatory reason) and verification return (`PENDING_VERIFICATION -> IN_PROGRESS` with mandatory reason). Supervisor queue supports status, ward, category, priority, search, date filters, and pagination. Assignment checks active driver & vehicle availability transactionally (preventing concurrent double-assignment conflict / inactive resource assignment).
  - Backend impact: `/api/v1/operations/queue`, `PATCH /api/v1/operations/complaints/:id/review`, `POST /api/v1/operations/complaints/:id/assign`, `POST /api/v1/operations/complaints/:id/reject`, `POST /api/v1/operations/complaints/:id/verify`, `POST /api/v1/operations/complaints/:id/return`.
- **REQ-012** | Source: PRD FR-DRV-01..04 | Priority: P0/P1 (High) | Status: Implemented
  - Description: Driver views only own assigned tasks, starts assigned task (`ASSIGNED -> IN_PROGRESS`, idempotent), uploads completion evidence (`IN_PROGRESS -> PENDING_VERIFICATION`), and reports field blockers (`blockerNote` + admin/supervisor alert). Drivers cannot verify, resolve, assign, or reject.
  - Backend impact: `GET /api/v1/driver/tasks`, `POST /api/v1/driver/tasks/:id/start`, `POST /api/v1/driver/tasks/:id/evidence`, `POST /api/v1/driver/tasks/:id/blocker`.

## Citizen Feedback
- **REQ-013** | Source: PRD FR-FBK-01, FR-FBK-02 | Priority: P0 (Medium) | Status: Implemented
  - Description: Complaint owner can submit feedback (`rating`: `satisfied|neutral|unsatisfied`, `comment`) only when `status === 'RESOLVED'`. Reject duplicate submissions (`409 Conflict`).
  - Backend impact: `POST /api/v1/complaints/:id/feedback`, `Feedback` model.

## Frontend-Extended Operational Modules (Vehicle Routes, QR Check-ins & Event Pickups)
- **REQ-014** | Source: Frontend `CitizenVehicleTrackerScreen`, `DriverQrScannerScreen` | Priority: P1 (Medium) | Status: Implemented | ASSUMPTION
  - Description: Persist scheduled vehicle routes and stops, citizen stop pinning, driver QR stop check-ins (`STOP_QR_SCANNED`), and live GPS ping coordinate updates, generating proximity notifications.
  - Backend impact: `GET /api/v1/routes`, `POST /api/v1/routes/:id/pin`, `POST /api/v1/routes/:id/advance`, `POST /api/v1/routes/:id/gps`, `POST /api/v1/driver/routes/scan-qr`, `VehicleRoute` & `VehicleRouteStop` models.
- **REQ-015** | Source: Frontend `CitizenEventPickupScreen`, `SupervisorDashboardScreen`, `DriverTaskListScreen` | Priority: P1 (Medium) | Status: Implemented | ASSUMPTION
  - Description: Citizen requests event bulk waste pickup; supervisor approves/assigns vehicle & driver or declines with reason; driver marks completed.
  - Backend impact: `GET/POST /api/v1/events`, `POST /api/v1/events/:id/approve`, `POST /api/v1/events/:id/decline`, `POST /api/v1/events/:id/complete`, `EventPickupRequest` model.

## Reporting, Audit, Notifications & Platform Health
- **REQ-016** | Source: PRD FR-RPT-01..05 | Priority: P0/P1 (High) | Status: Implemented
  - Description: Authorized `SUPERVISOR` and `ADMIN` view aggregated dashboard counts by status, ward, and waste category, time-to-assignment/resolution metrics (with explicit disclosure of exclusions), and sanitized CSV export (audited).
  - Backend impact: `GET /api/v1/reports/summary`, `GET /api/v1/reports/export`.
- **REQ-017** | Source: PRD §18, FR-NOT-01 | Priority: P0/P1 (High) | Status: Implemented
  - Description: Append-only `AuditLog` searchable by `ADMIN` (never mutable/deletable via API). In-app `Notification` feed scoped by user/role with mark-read and clear actions.
  - Backend impact: `GET /api/v1/audit`, `GET /api/v1/notifications`, `PATCH /api/v1/notifications/:id/read`, `POST /api/v1/notifications/read-all`, `DELETE /api/v1/notifications`.
- **REQ-018** | Source: PRD FR-PLT-01..05 | Priority: P0 (High) | Status: Implemented
  - Description: Consistent JSON response/error contract, Zod request validation, structured logging with `X-Request-Id` correlation, idempotency support, and `/api/v1/health` distinguishing app liveness from DB readiness.
  - Backend impact: Central error handler, request-ID logger, `GET /api/v1/health`.
