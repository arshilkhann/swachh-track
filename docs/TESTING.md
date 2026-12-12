# TESTING.md

## Testing Stack
- **Test Runner**: Node.js built-in test runner (`node --test` via `tsx`) or **Vitest** + **Supertest** for HTTP integration tests. (Let's use Vitest + Supertest for fast, clean TypeScript unit + HTTP integration testing.)

## Test Priorities & Matrix
1. **Unit Tests (`tests/unit/`)**:
   - Complaint lifecycle state machine transitions & invalid-jump rejections (`SUBMITTED -> RESOLVED` blocked, driver cannot verify, mandatory rejection/return reasons).
   - Coordinate pair validation & magic-byte image verification.
   - Password hashing, JWT signing/verification, and CSV formula-injection neutralization.
2. **API / Security Integration Tests (`tests/integration/`)**:
   - Auth: Citizen registration forces `CITIZEN` even if `role: "ADMIN"` is passed; inactive user blocked; refresh token rotation & reuse revocation; logout invalidates refresh token.
   - IDOR / Ownership: Citizen B cannot read, delete, or submit feedback on Citizen A's complaint; Driver B cannot start/submit evidence/blocker on Driver A's task.
   - RBAC Matrix: Citizen/Driver blocked from `/operations/*`, `/admin/*`, `/reports/*`, `/audit/*`; Supervisor blocked from `/admin/users` mutations.
   - Concurrency & Integrity: Inactive driver/vehicle rejected at assignment; complaint transitions create `ComplaintStatusHistory` and `AuditLog` atomically; duplicate feedback rejected (`409`); idempotent complaint submission avoids duplicates; unauthorized evidence download rejected.
   - Tenant Isolation: Tenant B user cannot read or reference Tenant A records.
   - Health & Error Format: Consistent `{ success: false, code, message }` without stack traces in production mode.

## Test Execution Modes
- **Unit & Mocked-Repository HTTP Integration Tests**: Run everywhere (including sandboxed CI without a live DB socket) using an in-memory/mocked Prisma tenant runner or test repository adapter so every middleware, validator, controller, service, RBAC rule, and state machine is tested end-to-end over real Express HTTP (`supertest`).
- **PostgreSQL Integration Tests**: Run against `TEST_DATABASE_URL` when PostgreSQL 16 is reachable to verify Prisma queries, unique constraints, transactions, and RLS policies.
