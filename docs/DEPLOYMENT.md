# DEPLOYMENT.md

## Environment Variables
See `backend/.env.example`:
- `NODE_ENV`: `development | test | production`
- `PORT`: API port (default `4000`)
- `DATABASE_URL`: PostgreSQL 16 connection string (`postgresql://user:pass@host:5432/swachh_track?schema=public`)
- `JWT_ACCESS_SECRET`: 32+ char signing secret (required)
- `JWT_ACCESS_EXPIRES_IN`: e.g. `15m`
- `JWT_REFRESH_EXPIRES_DAYS`: e.g. `7`
- `BCRYPT_ROUNDS`: `12` (min 10 in production)
- `CORS_ORIGINS`: Comma-separated allowed frontend origins (e.g. `http://localhost:3000`)
- `UPLOAD_STORAGE_DIR`: Private directory path for evidence files (default `./storage/evidence`)
- `MAX_UPLOAD_BYTES`: `5242880` (5 MB)
- `DEFAULT_TENANT_SLUG`: `nmc-nashik`
- `RATE_LIMIT_WINDOW_MS`: `900000`
- `RATE_LIMIT_AUTH_MAX`: `20`
- `RATE_LIMIT_API_MAX`: `300`

## Development Setup
1. Provision PostgreSQL 16 database (`swachh_track`).
2. `cd backend && npm install`
3. Copy `.env.example` to `.env` and set `DATABASE_URL` and `JWT_ACCESS_SECRET`.
4. `npx prisma generate`
5. `npx prisma migrate deploy` (or `npx prisma db push` + apply `prisma/rls.sql`)
6. `npm run db:seed`
7. `npm run dev`

## Production Build & Start
- Build: `npm run build` (`tsc`)
- Migrate: `npx prisma migrate deploy`
- Start: `npm start` (`node dist/server.js`)

## Health & Monitoring
- `GET /api/v1/health`: Returns `200` when app & PostgreSQL `SELECT 1` succeed; `503` if database is unreachable.
- Structured JSON logs on stdout with `requestId`, `method`, `path`, `statusCode`, `durationMs`, `userId`, `tenantId`.
- Never commit `.env` or `storage/` files.
