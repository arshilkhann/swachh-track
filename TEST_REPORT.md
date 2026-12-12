# Test report

Verified on December 12, 2026 with Node.js 24.19.0, Prisma 6.19.3, Vite 8.4.2, PostgreSQL 16.14 and headless Microsoft Edge.

| Command | Observed output |
| --- | --- |
| `npm ci` in both apps | Completed after registry access was enabled. |
| `npm run prisma:generate` | `Generated Prisma Client (v6.19.3)` |
| `npm run prisma:migrate` | Applied `20261212000000_init` and `20261212000100_evidence_blobs`; both runs reported `All migrations have been successfully applied.` |
| `npx prisma migrate dev --skip-generate` | `Already in sync, no schema change or pending migration was found.` |
| `npm run db:seed` | `Seeded Swachh Track tenant "Nashik Municipal Corporation" (nmc-nashik).` |
| `npm run lint` and `npm run build` in both apps | Exit code 0 and zero TypeScript errors. Vite emitted its nonblocking bundle-size warning. |
| `npm test` in `backend/` | `Test Files 2 passed (2)` and `Tests 14 passed (14)` |
| `npm run test:e2e` in `frontend/` | `7 passed (20.9s)` with `PLAYWRIGHT_CHANNEL=msedge` |

The browser checks covered all four role home pages, session restore, logout, admin staff creation, reporting and audit, and citizen registration, camera submission and timeline. The crash regression restored the old mapper for one browser context and captured the original exception and the new recovery screen.

The Playwright API check used real PostgreSQL and verified role permissions, citizen registration and login, private before and after upload and download, review, assignment, driver start and completion, supervisor verification, complaint history, notifications, admin bootstrap, reports, audit and refresh revocation. Supervisor and driver transition buttons were exercised through their HTTP endpoints. The backend integration suite uses an in-memory database double and includes a database-outage regression.

Render and Vercel deployment files were prepared. Hosted infrastructure was not provisioned in this run.

The repository scan found no tracked private keys or environment files containing local secrets. The connection-string pattern matched only documented placeholders and local defaults.

## Supervisor and driver follow-up

Against a separate PostgreSQL database, the follow-up run passed 14 backend tests and 8 Playwright tests. The Playwright staff workflow used the actual browser controls to review, assign, start, upload evidence, approve completion and dispatch an event pickup. The QR test decoded the supplied Ramkund Gate PNG, rejected a non-QR image and a failed request, preserved the original visit on a repeat scan, and rejected a scan submitted by a driver assigned to another vehicle. Both TypeScript checks and builds passed.

## Camera-only task check-in and vehicle tracking

Applied `20261212000200_route_gps_timestamp` to the local and disposable test databases. Both apps passed lint and build. The backend passed 14 tests, including missing, mismatched and off-site task check-in requests. Playwright reported `8 passed (59.9s)`. Its browser supplied QR frames as a simulated camera stream and published simulated GPS readings, while the real API and PostgreSQL verified the assigned task and updated the citizen tracker from Ramkund Gate to Makhmalabad Naka. Physical devices and on-street GPS were outside this test run.
