# API_CONTRACT.md

Base URL: `/api/v1`  
Content-Type: `application/json` (except `POST /evidence/upload` which uses `multipart/form-data`, and `GET /reports/export` which returns `text/csv`).  
Standard Success Envelope:
```json
{
  "success": true,
  "data": {}
}
```
Paginated list endpoints also include `meta: { page, limit, total, totalPages }`.

---

## 1. Health
### `GET /api/v1/health`
- **Auth**: Public
- **Response (200 / 503)**: `{ success: true, data: { status: "ok" | "degraded", uptimeSeconds, database: "connected" | "disconnected", timestamp } }`

---

## 2. Authentication (`/auth`)
### `POST /api/v1/auth/register`
- **Auth**: Public (Rate-limited)
- **Request**: `{ name, email, phone, password, scope? }` (role is always forced to `CITIZEN`)
- **Response (201)**: `{ success: true, data: { accessToken, refreshToken, user } }`
- **Errors**: `400 VALIDATION_ERROR`, `409 CONFLICT` (generic duplicate identity message)

### `POST /api/v1/auth/login`
- **Auth**: Public (Rate-limited)
- **Request**: `{ email, password, tenantSlug? }`
- **Response (200)**: `{ success: true, data: { accessToken, refreshToken, user } }`
- **Errors**: `401 UNAUTHORIZED` (generic invalid credentials), `403 ACCOUNT_INACTIVE`

### `POST /api/v1/auth/refresh`
- **Auth**: Public (requires valid refresh token)
- **Request**: `{ refreshToken }`
- **Response (200)**: `{ success: true, data: { accessToken, refreshToken, user } }`
- **Errors**: `401 INVALID_REFRESH_TOKEN`

### `POST /api/v1/auth/logout`
- **Auth**: Bearer JWT (or `{ refreshToken }`)
- **Request**: `{ refreshToken? }`
- **Response (200)**: `{ success: true, data: { message: "Logged out" } }`

---

## 3. Users & Profile (`/users`)
### `GET /api/v1/users/me`
- **Auth**: Authenticated (any active role)
- **Response (200)**: `{ success: true, data: { user } }` (never includes `passwordHash`)

### `PATCH /api/v1/users/me`
- **Auth**: Authenticated (any active role)
- **Request**: `{ name?, phone?, scope?, password? }` (ignores/rejects `role`, `status`, `tenantId`)
- **Response (200)**: `{ success: true, data: { user } }`

---

## 4. Master Data (`/master` & `/admin`)
### `GET /api/v1/master/bootstrap`
- **Auth**: Authenticated (or public read of active wards/categories for forms; staff/admin see full lists)
- **Response (200)**: `{ success: true, data: { wards, wasteCategories, vehicles, schedules } }`

### `GET /api/v1/master/wards` | `GET /api/v1/master/categories` | `GET /api/v1/master/vehicles` | `GET /api/v1/master/schedules`
- **Auth**: Authenticated (filterable by `activeOnly=true`)

### `GET /api/v1/admin/users`
- **Auth**: `ADMIN` (or `SUPERVISOR` read-only for `role=DRIVER` when assigning)
- **Response (200)**: `{ success: true, data: { users } }`

### `POST /api/v1/admin/users`
- **Auth**: `ADMIN`
- **Request**: `{ name, email, phone?, password?, role: "DRIVER"|"SUPERVISOR"|"ADMIN", scope, vehicleNumber? }`
- **Response (201)**: `{ success: true, data: { user } }`

### `PATCH /api/v1/admin/users/:id/role`
- **Auth**: `ADMIN`
- **Request**: `{ role, scope, vehicleNumber? }`
- **Response (200)**: `{ success: true, data: { user } }`

### `PATCH /api/v1/admin/users/:id/status`
- **Auth**: `ADMIN`
- **Request**: `{ status: "ACTIVE"|"INACTIVE", reason? }`
- **Response (200)**: `{ success: true, data: { user } }`

### `POST /api/v1/admin/wards` | `PATCH /api/v1/admin/wards/:id`
- **Auth**: `ADMIN`
- **Request**: `{ code, name, zone, areas: string[], status? }`

### `POST /api/v1/admin/categories` | `PATCH /api/v1/admin/categories/:id`
- **Auth**: `ADMIN`
- **Request**: `{ key, label, wasteType, description?, status? }`

### `POST /api/v1/admin/vehicles` | `PATCH /api/v1/admin/vehicles/:id/status`
- **Auth**: `ADMIN`
- **Request**: `{ registration, type, zone }` / `{ status: "Active"|"Maintenance" }`

### `POST /api/v1/admin/schedules` | `PATCH /api/v1/admin/schedules/:id/status`
- **Auth**: `ADMIN`
- **Request**: `{ wardArea, windowIst, frequency, vehicle, effectiveFrom? }` / `{ status: "ACTIVE"|"INACTIVE" }`

---

## 5. Complaints (`/complaints`)
### `POST /api/v1/complaints`
- **Auth**: `CITIZEN` (or `Idempotency-Key` header supported)
- **Request**:
  `{ categoryKey, categoryLabel?, wasteType, title, description, wardId? | ward, area, latitude?, longitude?, beforeEvidenceId?, beforePhotoName?, beforePhotoMeta? }`
- **Validation**: `latitude` and `longitude` must be provided together or neither; valid geographic bounds (`lat -90..90, lng -180..180`); active category & ward/area when referenced by ID.
- **Response (201)**: `{ success: true, data: { complaint } }`

### `GET /api/v1/complaints`
- **Auth**: `CITIZEN` (returns strictly own complaints; staff use `/operations/queue` or `/driver/tasks`)
- **Query**: `status?, categoryKey?, search?, page?, limit?`
- **Response (200)**: `{ success: true, data: { complaints }, meta }`

### `GET /api/v1/complaints/:id`
- **Auth**: `CITIZEN` (owner only), `DRIVER` (assigned only), `SUPERVISOR`, `ADMIN`
- **Response (200)**: `{ success: true, data: { complaint } }` (internal notes omitted for `CITIZEN`)
- **Errors**: `404 NOT_FOUND` (do not leak existence to unauthorized citizens)

### `GET /api/v1/complaints/:id/history`
- **Auth**: Same object-level authorization as `GET /api/v1/complaints/:id`
- **Response (200)**: `{ success: true, data: { history } }`

### `DELETE /api/v1/complaints/:id`
- **Auth**: `CITIZEN` (owner only)
- **Rule**: Allowed strictly when `status === 'SUBMITTED'`. Soft-deletes/withdraws and records `AuditLog`.
- **Response (200)**: `{ success: true, data: { deleted: true, reference } }`

### `POST /api/v1/complaints/:id/feedback`
- **Auth**: `CITIZEN` (owner only)
- **Request**: `{ rating: "satisfied"|"neutral"|"unsatisfied", comment }`
- **Rule**: Allowed strictly when `status === 'RESOLVED'` and no feedback exists yet (`409 CONFLICT` on duplicate).
- **Response (201)**: `{ success: true, data: { feedback } }`

---

## 6. Evidence (`/evidence`)
### `POST /api/v1/evidence/upload`
- **Auth**: `CITIZEN`, `DRIVER`, `SUPERVISOR`, `ADMIN`
- **Request**: `multipart/form-data` with field `file` (JPEG/PNG/WEBP, max 5 MB) + optional `kind` (`BEFORE` | `AFTER`), `complaintId?`, `meta?`
- **Response (201)**: `{ success: true, data: { evidence: { id, fileName, mimeType, sizeBytes, url } } }`

### `GET /api/v1/evidence/:id/file`
- **Auth**: Authenticated (owner of linked complaint, assigned driver, supervisor, admin, or uploader before linking)
- **Response (200)**: Binary image stream with `Content-Type` and `Cache-Control: private, no-store`.

---

## 7. Supervisor Operations (`/operations`)
### `GET /api/v1/operations/queue`
- **Auth**: `SUPERVISOR`, `ADMIN`
- **Query**: `status?, ward?, categoryKey?, priority?, fromDate?, toDate?, search?, page?, limit?`
- **Response (200)**: `{ success: true, data: { complaints, counts }, meta }`

### `PATCH /api/v1/operations/complaints/:id/review`
- **Auth**: `SUPERVISOR`, `ADMIN`
- **Request**: `{ priority?: "High"|"Medium"|"Low", moveToUnderReview?: boolean, internalNote?: string }`
- **Response (200)**: `{ success: true, data: { complaint } }`

### `POST /api/v1/operations/complaints/:id/assign`
- **Auth**: `SUPERVISOR`, `ADMIN`
- **Request**: `{ driverId, vehicleId? | vehicleReg, priority?, reason? }`
- **Rule**: Supports initial assignment (`SUBMITTED`/`UNDER_REVIEW` -> `ASSIGNED`) and reassignment (`ASSIGNED`/`IN_PROGRESS` -> `ASSIGNED` with mandatory `reason` if reassigning). Validates active driver & active vehicle transactionally.
- **Response (200)**: `{ success: true, data: { complaint } }`

### `POST /api/v1/operations/complaints/:id/reject`
- **Auth**: `SUPERVISOR`, `ADMIN`
- **Request**: `{ reason }` (mandatory)
- **Rule**: Allowed from `SUBMITTED` or `UNDER_REVIEW` -> `REJECTED`.
- **Response (200)**: `{ success: true, data: { complaint } }`

### `POST /api/v1/operations/complaints/:id/verify`
- **Auth**: `SUPERVISOR`, `ADMIN`
- **Request**: `{ note? }`
- **Rule**: Allowed strictly from `PENDING_VERIFICATION` -> `RESOLVED`.
- **Response (200)**: `{ success: true, data: { complaint } }`

### `POST /api/v1/operations/complaints/:id/return`
- **Auth**: `SUPERVISOR`, `ADMIN`
- **Request**: `{ reason }` (mandatory)
- **Rule**: Allowed strictly from `PENDING_VERIFICATION` -> `IN_PROGRESS`.
- **Response (200)**: `{ success: true, data: { complaint } }`

---

## 8. Driver Tasks (`/driver`)
### `GET /api/v1/driver/tasks`
- **Auth**: `DRIVER` (strictly assigned to `req.auth.userId`)
- **Response (200)**: `{ success: true, data: { tasks } }`

### `POST /api/v1/driver/tasks/:id/start`
- **Auth**: `DRIVER` (assigned only)
- **Rule**: `ASSIGNED` -> `IN_PROGRESS` (idempotent if already `IN_PROGRESS`).
- **Response (200)**: `{ success: true, data: { complaint } }`

### `POST /api/v1/driver/tasks/:id/evidence`
- **Auth**: `DRIVER` (assigned only)
- **Request**: `{ evidenceId? , photoName?, photoMeta?, note }`
- **Rule**: `IN_PROGRESS` -> `PENDING_VERIFICATION`. Requires completion evidence reference and note.
- **Response (200)**: `{ success: true, data: { complaint } }`

### `POST /api/v1/driver/tasks/:id/blocker`
- **Auth**: `DRIVER` (assigned only)
- **Request**: `{ reason }` (mandatory)
- **Response (200)**: `{ success: true, data: { complaint } }`

---

## 9. Vehicle Routes & QR Check-ins (`/routes`, `/driver/routes`)
### `GET /api/v1/routes`
- **Auth**: Authenticated
- **Response (200)**: `{ success: true, data: { routes, pinnedStopsByRoute } }`

### `POST /api/v1/routes/:id/pin`
- **Auth**: `CITIZEN` (or authenticated)
- **Request**: `{ stopId }`

### `POST /api/v1/routes/:id/gps`
- **Auth**: `DRIVER`, `SUPERVISOR`, `ADMIN`
- **Request**: `{ lat, lng }`

### `POST /api/v1/driver/routes/scan-qr`
- **Auth**: `DRIVER`, `SUPERVISOR`, `ADMIN`
- **Request**: `{ qrCode }`
- **Response (200)**: `{ success: true, data: { routeCode, stopName, visitedAtIst, route } }`

---

## 10. Event Bulk Waste Pickups (`/events`)
### `GET /api/v1/events`
- **Auth**: `CITIZEN` (own), `DRIVER` (assigned), `SUPERVISOR`/`ADMIN` (all tenant events)
### `POST /api/v1/events`
- **Auth**: `CITIZEN`
### `POST /api/v1/events/:id/approve`
- **Auth**: `SUPERVISOR`, `ADMIN`
### `POST /api/v1/events/:id/decline`
- **Auth**: `SUPERVISOR`, `ADMIN`
### `POST /api/v1/events/:id/complete`
- **Auth**: `DRIVER` (assigned) or `SUPERVISOR`/`ADMIN`

---

## 11. Reports, Audit & Notifications (`/reports`, `/audit`, `/notifications`)
### `GET /api/v1/reports/summary`
- **Auth**: `SUPERVISOR`, `ADMIN`
- **Query**: `fromDate?, toDate?, ward?, categoryKey?, status?`
- **Response (200)**: `{ success: true, data: { totalCount, resolvedCount, rejectedCount, assignmentCoveragePct, medianTimeToAssignMinutes, byStatus, byWard, byCategory, exclusionsDisclosed } }`

### `GET /api/v1/reports/export`
- **Auth**: `SUPERVISOR`, `ADMIN`
- **Response (200)**: `text/csv` attachment + `AuditLog` (`REPORT_EXPORTED`)

### `GET /api/v1/audit`
- **Auth**: `ADMIN`
- **Query**: `action?, actor?, target?, search?, page?, limit?`
- **Response (200)**: `{ success: true, data: { logs }, meta }`

### `GET /api/v1/notifications`
- **Auth**: Authenticated (scoped to user / role)
### `PATCH /api/v1/notifications/:id/read`
- **Auth**: Authenticated (recipient only)
### `POST /api/v1/notifications/read-all`
- **Auth**: Authenticated
### `DELETE /api/v1/notifications`
- **Auth**: Authenticated (clears current user/role feed)
