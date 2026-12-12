# SECURITY.md

## Authentication & Session Security
- **Password Hashing**: `bcrypt` with cost factor `12` (`BCRYPT_ROUNDS=12`, configurable `>=10` in prod, lower in fast unit tests if needed). Passwords are never returned in API responses or written to logs.
- **Access Token**: Short-lived signed HS256 JWT (`JWT_ACCESS_EXPIRES_IN=15m`) containing `{ sub: userId, tenantId }`. Role is intentionally re-verified from PostgreSQL on each request.
- **Refresh Token**: Cryptographically random opaque token (`crypto.randomBytes(48)`), stored hashed (`SHA-256`) in `refresh_sessions` with expiry (`7d`) and `revokedAt`. Rotation revokes the used token and issues a new pair; reuse of a revoked refresh token revokes all active sessions for that user.

## Authorization & Tenant Isolation
- **RBAC**: Explicit `requireRole(...roles)` per route.
- **Object-Level Authorization (IDOR Prevention)**:
  - Citizens may access only complaints/events/evidence where `citizenId === req.auth.userId`.
  - Drivers may access only tasks/events/evidence where `assignedDriverId === req.auth.userId`.
  - Unauthorized cross-account reads return `404` (to avoid revealing record existence) or `403` for explicit role mismatch.
- **Multi-Tenant Defense-in-Depth**: Tenant ID resolved from verified user/session; `runWithTenant` sets `app.current_tenant_id` inside the transaction for PostgreSQL RLS. Cross-tenant FK references are prevented by schema and service validation.

## Input Validation & Injection Prevention
- All request bodies, query params, and path params validated with **Zod** (`strict()` / stripped unknown keys).
- Prisma ORM parameterized queries prevent SQL injection; any raw SQL (`set_config`) uses parameterized `$1` bindings only.
- CSV export neutralizes formula injection (`=`, `+`, `-`, `@` prefix escaping) and omits sensitive personal contact data (`phone`, `email`, `passwordHash`).

## HTTP Hardening & Rate Limiting
- `helmet()` security headers applied globally.
- Strict CORS origin allowlist from `CORS_ORIGINS`.
- `express-rate-limit`:
  - Strict limit on `/api/v1/auth/login` & `/api/v1/auth/register` (e.g., 20 requests / 15 min per IP).
  - General API rate limit across `/api/v1/*`.
- Generic non-enumerating errors on login failure (`"Invalid email or password"`) and duplicate registration (`"Unable to complete registration with provided details"` or `"An account with this email already exists"` — wait: PRD §10 says "Reject duplicate identity using a non-enumerating response"; let's use a non-enumerating `409` message in `ERROR_HANDLING.md` / auth service!).

## File Upload Security
- Multer memory storage with strict `5 MB` size limit.
- Allowlist MIME types (`image/jpeg`, `image/png`, `image/webp`) **plus magic-byte header inspection** (`FFD8FF`, `89504E47`, `52494646...57454250`) so spoofed extensions/MIME headers are rejected.
- Files stored with generated UUID filenames in private non-public storage (`storage/evidence/<tenantId>/`), never served statically.
- Download requires authentication + complaint/task authorization and logs an `EVIDENCE_ACCESSED` audit event (for staff/evidence access).

## Secrets & Logging Hygiene
- Secrets loaded strictly from environment variables (`JWT_ACCESS_SECRET`, `DATABASE_URL`) validated at startup; application refuses to start in production with missing/weak secrets.
- Logger redacts `password`, `passwordHash`, `authorization`, `token`, `refreshToken`, `secret`, `cookie`.
