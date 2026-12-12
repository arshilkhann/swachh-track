# TODO.md

## Context & Architecture
- [x] Inspect PRD v1.0, Architecture Handoff v1.0, and `frontend/`
- [x] Create `/docs` persistent AI context system

## Backend Implementation
- [x] Backend project configuration (`package.json`, `tsconfig.json`, `.env.example`, `.gitignore`)
- [x] Prisma schema, PostgreSQL RLS SQL, and seed script (Nashik tenant + seed data)
- [x] Config, structured logger, error handling, and health endpoint
- [x] Authentication (`register`, `login`, `refresh`, `logout`) & RBAC/tenant middleware
- [x] Users & profile module + admin user governance
- [x] Master data module (wards, areas, waste categories, vehicles, schedules)
- [x] Evidence upload & private authorized retrieval module
- [x] Complaints intake, reference generation, withdrawal, status history & feedback
- [x] Supervisor operations queue, review, assignment, rejection, verification & return
- [x] Driver tasks, start, completion evidence & blocker reporting
- [x] Scheduled vehicle routes, QR stop scan & event bulk waste pickup workflows
- [x] Reporting summary, CSV export, audit log & notifications
- [x] Unit & API/security integration test suite (Vitest + Supertest)
- [x] Backend `README.md` & final doc synchronization

## Environment / Integration Follow-ups
- [ ] Apply Prisma schema (`prisma db push` / `prisma migrate deploy`) + `prisma/rls.sql` + `npm run db:seed` against live PostgreSQL 16 instance (sandboxed environment has no live DB port open)
- [ ] Wire `frontend/` `AppContext.tsx` from `localStorage` to `/api/v1/*` endpoints (when ready to connect frontend to backend)
