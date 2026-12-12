# DATABASE.md

## Engine & ORM
- **Database**: PostgreSQL 16
- **ORM**: Prisma ORM (`prisma/schema.prisma`)
- **Tenancy Model**: Shared database, shared schema; every tenant-owned table includes `tenantId` (`tenant_id`) plus PostgreSQL Row-Level Security (RLS) policies checking `current_setting('app.current_tenant_id', true)`.

## Core Entities

1. **Tenant** (`tenants`) — Platform-level
   - `id` (UUID PK), `slug` (unique), `name`, `city`, `state`, `timezone` (`Asia/Kolkata`), `status` (`ACTIVE`/`INACTIVE`), `createdAt`, `updatedAt`.

2. **User** (`users`) — Tenant-scoped
   - `id` (UUID PK), `tenantId` (FK -> Tenant), `name`, `email`, `phone`, `passwordHash`, `role` (`CITIZEN|DRIVER|SUPERVISOR|ADMIN`), `scope`, `driverCode?`, `vehicleNumber?`, `status` (`ACTIVE|INACTIVE`), `createdAt`, `updatedAt`.
   - Unique: `(tenantId, email)`, `(tenantId, driverCode)` where not null.

3. **RefreshSession** (`refresh_sessions`) — Tenant-scoped
   - `id` (UUID PK), `tenantId`, `userId` (FK -> User), `tokenHash` (unique), `expiresAt`, `revokedAt?`, `createdAt`, `userAgent?`, `ipAddress?`.

4. **Ward** (`wards`) & **Area** (`areas`) — Tenant-scoped
   - `Ward`: `id`, `tenantId`, `code`, `name`, `zone`, `status` (`ACTIVE|INACTIVE`). Unique `(tenantId, code)`.
   - `Area`: `id`, `tenantId`, `wardId` (FK -> Ward), `name`, `status` (`ACTIVE|INACTIVE`). Unique `(tenantId, wardId, name)`.

5. **WasteCategory** (`waste_categories`) — Tenant-scoped
   - `id`, `tenantId`, `key` (`overflow|missed|dumping|drain|animal|debris`), `label`, `defaultWasteType` (`WET|DRY|E_WASTE|HOSPITAL|GREEN|CD_WASTE`), `status` (`ACTIVE|INACTIVE`). Unique `(tenantId, key)`.

6. **Vehicle** (`vehicles`) — Tenant-scoped
   - `id`, `tenantId`, `registration`, `type`, `zone`, `status` (`ACTIVE|MAINTENANCE|INACTIVE`). Unique `(tenantId, registration)`.

7. **CollectionSchedule** (`collection_schedules`) — Tenant-scoped
   - `id`, `tenantId`, `wardArea`, `windowIst`, `frequency`, `vehicleReg`, `effectiveFrom`, `status` (`ACTIVE|INACTIVE`).

8. **Complaint** (`complaints`) — Tenant-scoped
   - `id`, `tenantId`, `reference` (e.g. `NMC-2026-04182`), `citizenId` (FK -> User), `wardId?` (FK -> Ward), `areaId?` (FK -> Area), `wardLabel`, `areaLabel`, `zone`, `categoryId?` (FK -> WasteCategory), `categoryKey`, `categoryLabel`, `wasteType`, `title`, `description`, `latitude?`, `longitude?`, `priority` (`High|Medium|Low`), `status` (`ComplaintStatus`), `assignedDriverId?` (FK -> User), `assignedVehicleId?` (FK -> Vehicle), `assignedVehicleReg?`, `driverCompletionNote?`, `blockerNote?`, `returnReason?`, `rejectionReason?`, `internalNotes?`, `idempotencyKey?`, `deletedAt?` (soft delete only for citizen `SUBMITTED` withdrawal), `submittedAt`, `createdAt`, `updatedAt`.
   - Unique: `(tenantId, reference)`, `(tenantId, citizenId, idempotencyKey)` where not null.
   - Indexes: `(tenantId, status)`, `(tenantId, wardLabel)`, `(tenantId, createdAt DESC)`, `(tenantId, assignedDriverId, status)`, `(tenantId, citizenId, createdAt DESC)`.

9. **ComplaintStatusHistory** (`complaint_status_history`) — Append-only, Tenant-scoped
   - `id`, `tenantId`, `complaintId` (FK -> Complaint), `previousStatus?`, `newStatus`, `statusLabel`, `tone`, `description`, `reason?`, `actorId` (FK -> User), `actorName`, `actorRole`, `createdAt`.
   - Index: `(tenantId, complaintId, createdAt DESC)`.

10. **Assignment** (`assignments`) — Tenant-scoped
    - `id`, `tenantId`, `complaintId` (FK -> Complaint), `driverId` (FK -> User), `vehicleId` (FK -> Vehicle), `assignedById` (FK -> User), `status` (`ACTIVE|REASSIGNED|COMPLETED|CANCELLED`), `reason?`, `assignedAt`, `endedAt?`.
    - Index: `(tenantId, driverId, status)`, `(tenantId, vehicleId, status)`.

11. **EvidenceAttachment** (`evidence_attachments`) — Tenant-scoped
    - `id`, `tenantId`, `complaintId?` (FK -> Complaint), `uploadedById` (FK -> User), `kind` (`BEFORE|AFTER`), `storageKey`, `originalName`, `mimeType`, `sizeBytes`, `metaText?`, `createdAt`.

12. **ComplaintFeedback** (`complaint_feedback`) — Tenant-scoped
    - `id`, `tenantId`, `complaintId` (unique FK -> Complaint), `citizenId` (FK -> User), `rating` (`satisfied|neutral|unsatisfied`), `comment`, `submittedAt`.

13. **VehicleRoute**, **VehicleRouteStop**, **PinnedRouteStop** — Tenant-scoped (for frontend tracker & QR scan).
14. **EventPickupRequest** (`event_pickup_requests`) — Tenant-scoped (for frontend event bulk waste pickups).
15. **Notification** (`notifications`) — Tenant-scoped (`recipientRole`, `recipientUserId?`, `title`, `message`, `severity`, `category`, `read`, `actionRoute?`, `actionLabel?`, `relatedEntityId?`).
16. **AuditLog** (`audit_logs`) — Append-only, Tenant-scoped (`actorId?`, `actorLabel`, `action`, `targetEntity`, `summary`, `tone`, `reason?`, `requestId?`, `metadata?`, `createdAt`).

## Soft Deletion & Immutability Strategy
- **Never delete** `ComplaintStatusHistory` or `AuditLog` (append-only; enforced by repository design + DB trigger or lack of update/delete methods).
- Master data (`Ward`, `Area`, `WasteCategory`, `Vehicle`, `User`, `CollectionSchedule`) uses `status = INACTIVE` / `Maintenance` deactivation rather than hard deletion so historical complaints remain intact.
- Citizen withdrawal (`DELETE /complaints/:id` while `SUBMITTED`) sets `deletedAt` (soft delete) and writes an `AuditLog` entry.
