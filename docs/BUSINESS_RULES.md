# BUSINESS_RULES.md

## Authentication & Accounts
- **BR-001**: Public registration (`POST /auth/register`) MUST always create a `CITIZEN` account; any client-supplied `role` or `tenantId` is ignored.
- **BR-002**: Only an active `ADMIN` can create staff accounts (`DRIVER`, `SUPERVISOR`, `ADMIN`), change roles, or activate/deactivate accounts.
- **BR-003**: Inactive (`INACTIVE`) users cannot log in, refresh tokens, or access protected endpoints. An `ADMIN` cannot deactivate or demote their own currently authenticated account (prevents lockout).
- **BR-004**: Authorization always evaluates the **current** `role` and `status` in PostgreSQL, not stale JWT claims alone.

## Complaints & Lifecycle
- **BR-005**: Complaint state transitions must strictly follow:
  - `SUBMITTED` -> `UNDER_REVIEW` | `ASSIGNED` | `REJECTED`
  - `UNDER_REVIEW` -> `ASSIGNED` | `REJECTED`
  - `ASSIGNED` -> `IN_PROGRESS` | `ASSIGNED` (reassignment by Supervisor/Admin with reason)
  - `IN_PROGRESS` -> `PENDING_VERIFICATION` | `ASSIGNED` (reassignment by Supervisor/Admin with reason)
  - `PENDING_VERIFICATION` -> `RESOLVED` (Supervisor/Admin approval) | `IN_PROGRESS` (Supervisor/Admin return with mandatory reason)
  - `RESOLVED` and `REJECTED` are terminal states.
- **BR-006**: Every complaint status transition MUST atomically update `Complaint.status`, append a `ComplaintStatusHistory` record (actor, previous status, new status, timestamp, reason), and write an `AuditLog` entry in the same DB transaction.
- **BR-007**: Rejecting a complaint (`REJECTED`) or returning verification (`PENDING_VERIFICATION -> IN_PROGRESS`) requires a non-empty citizen/driver-visible `reason`.
- **BR-008**: Citizens can only read their own complaints (`citizenId === currentUser.id`) and can withdraw (`DELETE`) strictly while `status === 'SUBMITTED'`. Citizens can never view `internalNotes`.
- **BR-009**: Citizens can submit feedback strictly once per complaint and strictly when `status === 'RESOLVED'`.

## Operations & Driver Execution
- **BR-010**: Drivers can view and act ONLY on complaints/tasks assigned to `driverId === currentUser.id`. Drivers cannot assign, reassign, reject, verify, or resolve complaints.
- **BR-011**: Only `ACTIVE` drivers and `ACTIVE` (non-maintenance) vehicles belonging to the same tenant can be assigned to a complaint or event pickup.
- **BR-012**: Driver completion submission (`IN_PROGRESS -> PENDING_VERIFICATION`) requires completion evidence (uploaded evidence attachment or verified photo metadata) and a completion note.
- **BR-013**: Latitude and longitude must be supplied as a valid pair or omitted together; single-axis coordinates or out-of-range coordinates are rejected.

## Master Data, Audit & Reporting
- **BR-014**: Only `ACTIVE` waste categories, wards, and areas can be selected on new complaints; historical complaints retain their original category/ward labels even if later deactivated.
- **BR-015**: `ComplaintStatusHistory` and `AuditLog` are append-only; no API endpoint allows editing or deleting them.
- **BR-016**: Reporting metrics (`assignmentCoverage`, `timeToAssign`) must be computed from actual DB timestamps and disclose excluded/missing records rather than treating missing timestamps as zero.
- **BR-017**: `HOSPITAL` (biomedical) waste complaints and driver blockers/admin status changes automatically trigger critical `ADMIN` in-app notifications without rolling back the primary DB transaction if notification dispatch fails.
