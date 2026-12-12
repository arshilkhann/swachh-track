# VALIDATION.md

All untrusted request inputs (`body`, `query`, `params`) are validated using **Zod** middleware prior to controller execution. Unknown/disallowed fields are stripped or rejected (`z.object(...).strict()` on sensitive mutations).

## Field Rules by Domain

### Auth & Profile
- `name`: string, trimmed, 2–100 chars.
- `email`: valid email, normalized lowercase, max 160 chars.
- `phone`: optional/required (registration), digits length 10–15 (`+91...` supported).
- `password`: string, 8–128 chars.
- `role` (admin only): enum `CITIZEN | DRIVER | SUPERVISOR | ADMIN`.
- `status` (admin only): enum `ACTIVE | INACTIVE`.

### Complaints & Feedback
- `categoryKey`: string (`overflow | missed | dumping | drain | animal | debris` or active master key), max 40 chars.
- `wasteType`: enum `WET | DRY | E_WASTE | HOSPITAL | GREEN | CD_WASTE`.
- `title`: string, trimmed, 3–160 chars.
- `description`: string, trimmed, 10–2000 chars.
- `ward` / `area`: non-empty strings (or valid active `wardId`/`areaId` within tenant).
- **Cross-field coordinate validation**: `latitude` and `longitude` must BOTH be present or BOTH omitted. When present: `-90 <= lat <= 90` and `-180 <= lng <= 180`.
- `feedback.rating`: enum `satisfied | neutral | unsatisfied`.
- `feedback.comment`: string, trimmed, max 1000 chars.

### Operations & Driver
- `priority`: enum `High | Medium | Low`.
- `reason` (reject, return, blocker, reassign, decline): string, trimmed, 3–500 chars (mandatory).
- `note` (completion): string, trimmed, 3–1000 chars.

### Evidence Upload
- Allowed MIME types: `image/jpeg`, `image/png`, `image/webp`.
- Magic-byte check required on buffer.
- Max file size: `5 * 1024 * 1024` bytes (5 MB).

### Master Data, Routes & Events
- `vehicle.registration`: uppercase alphanumeric + hyphen, 5–20 chars (e.g. `MH-15-GV-4821`).
- `vehicle.status`: enum `Active | Maintenance` (mapped cleanly to DB enum + frontend string).
- `qrCode`: string, non-empty, normalized uppercase.
- `reports` query: `fromDate` / `toDate` ISO date validation; reject `fromDate > toDate`.
- Pagination: `page` >= 1 (default 1), `limit` 1..100 (default 20).
