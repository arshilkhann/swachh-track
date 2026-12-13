# Swachh Track

Swachh Track is a municipal waste service portal configured for Nashik. It connects citizen complaint reporting and pickup schedules with supervisor triage, driver fieldwork, and administrative oversight.

The React, TypeScript and Vite frontend calls an Express and TypeScript API under `/api/v1`. Prisma manages the PostgreSQL schema and data access. Evidence downloads require authorization. The backend uses bcrypt, signed JWT access tokens and rotating opaque refresh tokens whose hashes are stored in PostgreSQL.

## Live deployment

- [Swachh Track on Vercel](https://swachh-track-khaki.vercel.app/)
- [Render API health](https://swachh-track-api.onrender.com/api/v1/health)

## Portal roles

| Role | What they can do |
| --- | --- |
| Citizen | Register, report a waste issue with geotagged evidence, track complaint status, and browse published pickup schedules. |
| Supervisor | Review and prioritize complaints, assign fieldwork, and verify driver evidence. |
| Driver | Open assigned work, scan a stop QR code where required, and submit cleanup evidence. |
| Admin | Manage staff, vehicles and collection schedules, and review reports and audit history. |

## Nashik divisions and pickup schedules

Citizens select a division and enter a locality when filing a complaint. The six divisions are Nashik East, Nashik West, Nashik Road, Satpur, Cidco and Panchavati. The complaint categories include **Other waste issue** for reports outside the listed categories.

In the admin portal, open **Master Data → Schedules** to publish a Ghantagadi pickup schedule. Enter the service locality, division, route code, NMC or contractor source reference, active vehicle, collection frequency, and pickup window in IST. A schedule can cover any combination of wet, dry, sanitary and special-care waste. An optional effective date controls when the schedule can appear in the citizen portal.

The resident view shows active, effective schedules with a source reference and an active vehicle. Demo windows remain in the admin records as legacy data. The live resident view will show an empty state for each division until verified routes are entered. Citywide schedule coverage requires NMC or contractor records that identify the service localities, route and vehicle assignments, collection days, and pickup windows.

## Local setup

Use Node.js 22.16 or later, npm and PostgreSQL 16. Create an empty `swachh_track` database. Copy each app's `.env.example` to `.env` in the same folder. Set the backend database URL and a strong JWT secret. URL-encode special characters in the database username and password.

In `backend/`:

```sh
npm ci
npm run prisma:generate
npm run prisma:migrate
npm run db:seed
npm run dev
```

In `frontend/`:

```sh
npm ci
npm run dev
```

Open [the local portal](http://localhost:3000). The API listens on port 4000. Its readiness endpoint is [local API health](http://localhost:4000/api/v1/health).

If an existing database was created by `prisma db push`, use a fresh database for the easiest migration. To retain an existing database, back it up and compare its schema with the initial migration. After confirming they match, mark that migration applied with `npx prisma migrate resolve --applied 20261212000000_init`, then run `npm run prisma:migrate`.

## Environment variables

| App | Variable | Value or default |
| --- | --- | --- |
| Backend | `DATABASE_URL` | PostgreSQL URI such as `postgresql://USER:PASSWORD@HOST:5432/swachh_track?schema=public` |
| Backend | `NODE_ENV`, `PORT` | `development`, `4000`. Render supplies the service port. |
| Backend | `JWT_ACCESS_SECRET` | Use a unique secret at least 32 characters long in production. |
| Backend | `JWT_ACCESS_EXPIRES_IN`, `JWT_REFRESH_EXPIRES_DAYS` | `15m`, `7` |
| Backend | `BCRYPT_ROUNDS` | `12` |
| Backend | `FRONTEND_URL` | Exact frontend origin. For Vercel, use the production origin. |
| Backend | `CORS_ORIGINS` | Comma-separated fallback allowlist. Defaults to localhost and 127.0.0.1 on port 3000. |
| Backend | `TRUST_PROXY_HOPS` | `0` locally, `1` in the Render Blueprint. |
| Backend | `UPLOAD_STORAGE` | `local` by default or `database` for persistent uploads on Render free. |
| Backend | `UPLOAD_STORAGE_DIR`, `MAX_UPLOAD_BYTES` | `./storage/evidence`, `5242880` |
| Backend | `DEFAULT_TENANT_SLUG` | `nmc-nashik` |
| Backend | `RATE_LIMIT_WINDOW_MS`, `RATE_LIMIT_AUTH_MAX`, `RATE_LIMIT_API_MAX` | `900000`, `20`, `300` |
| Backend seed | `SEED_PASSWORD` | Required when seeding with `NODE_ENV=production`. Use a strong, private value for any shared deployment. |
| Frontend | `VITE_API_URL` | Backend URL including `/api/v1`, such as `http://localhost:4000/api/v1`. Set it before building. |
| Playwright | `PLAYWRIGHT_CHANNEL`, `SEED_PASSWORD` | Browser channel override and password used when seeding the test database. |

### Local seed accounts

The four main local accounts use the initial password `password123`. The database also seeds extra drivers for assignment scenarios. Seeding preserves passwords already stored for existing accounts.

| Role | Email |
| --- | --- |
| Citizen | `priya.deshmukh@nashik.example` |
| Supervisor | `rajesh.kulkarni@nmc.gov.in` |
| Driver | `santosh.pawar@nmc.gov.in` |
| Admin | `sunita.jadhav@nmc.gov.in` |

## Tests and builds

Run `npm run lint` and `npm run build` from each app. Run `npm test` from `backend/`.

For the Playwright suite, use a disposable migrated and seeded database. Start the backend with `FRONTEND_URL=http://localhost:3100`, `UPLOAD_STORAGE=database` and `RATE_LIMIT_AUTH_MAX=100`. Then run `npx playwright install chromium` and `npm run test:e2e` from `frontend/`. The suite starts Vite on 3100 and creates test accounts and complaints.

## Deploy

1. In Render, create a Blueprint from this repository and select the branch containing `render.yaml`. It provisions the API and PostgreSQL, sets `DATABASE_URL` and generates the JWT secret. Enter the intended Vercel production origin for `FRONTEND_URL`. The API generates Prisma and builds during Render's build, then applies committed migrations before it starts. [Render Blueprint reference](https://render.com/docs/blueprint-spec)
2. In Vercel, import the same repository, set Root Directory to `frontend`, select Vite and set `VITE_API_URL` to `https://YOUR-API.onrender.com/api/v1`. Deploy. If Vercel assigns a different hostname, update `FRONTEND_URL` on Render and redeploy the API. [Vercel Vite deployment guide](https://vercel.com/i/react-typescript-vite)
3. For a fresh deployment, seed once from a machine with access to the database. In `backend/`, set `NODE_ENV=production`, `SEED_PASSWORD` and `DATABASE_URL` to the external database URL, then run `npm ci --include=dev`, `npm run prisma:generate` and `npm run db:seed`. Manage access to the seeded staff accounts privately.
4. Open `https://YOUR-API.onrender.com/api/v1/health`. Confirm database readiness, then sign in on Vercel, check the division picker, and submit a test complaint with evidence. Verify that the complaint appears in the supervisor queue.

For Neon, create the API as a Render Node web service rooted at `backend`. Use the build and start commands from `render.yaml` and set `DATABASE_URL` to the Neon direct PostgreSQL connection string with SSL enabled. Supply the remaining production settings from the Blueprint and follow steps 2–4.

For updates, push to the deployment branch and verify that both platforms deploy the expected commit. If Render has automatic deployment disabled, use **Manual Deploy** on the API service. Verify that the Render startup logs report successful migrations before checking the live portal.

## Known limitations

Render's free web service can cold-start and uses ephemeral disk. The Blueprint stores new uploads in PostgreSQL. Back up old local evidence files separately when moving an existing deployment. Database-backed images consume the database's storage quota. Free Render Postgres has an expiration and no managed backups, so choose a database plan or provider that supports the project's required lifetime. [Render free tier limits](https://render.com/docs/free)
