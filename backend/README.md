# Swachh Track — Backend API

Tenant-ready modular monolith REST API for **Swachh Track** (Smart Waste Management & Municipal Complaint System, initially deployed for Nashik Municipal Corporation).

## Tech Stack
- **Runtime**: Node.js (v22+/v24), TypeScript
- **Framework**: Express.js (`/api/v1`)
- **Database**: PostgreSQL 16 + Prisma ORM + PostgreSQL Row-Level Security (RLS)
- **Validation**: Zod
- **Security**: `bcrypt`, JWT access tokens + rotating SHA-256 hashed refresh sessions, Helmet, CORS, `express-rate-limit`, Multer + magic-byte validation
- **Testing**: Vitest + Supertest

## Project Structure
```text
backend/
├── prisma/
│   ├── schema.prisma      # Multi-tenant PostgreSQL schema
│   ├── rls.sql            # PostgreSQL RLS policies & append-only triggers
│   └── seed.ts            # Nashik Municipal Corporation seed data
├── src/
│   ├── config/            # env, database/RLS runner, structured logger
│   ├── constants/         # state transitions, IST formatters
│   ├── controllers/       # HTTP request/response handlers
│   ├── middlewares/       # auth, RBAC, Zod validation, rate limits, errors
│   ├── repositories/      # tenant-scoped Prisma data access
│   ├── routes/            # /api/v1 domain routers
│   ├── services/          # business rules, transactions, orchestration
│   ├── utils/             # JWT, bcrypt, pagination, private storage, serializers
│   ├── validators/        # Zod schemas
│   ├── app.ts             # Express app factory
│   └── server.ts          # HTTP server entrypoint
├── tests/
│   ├── unit/
│   ├── integration/
│   └── fixtures/
├── .env.example
└── package.json
```

## Setup & Running Locally
1. Install dependencies:
   ```bash
   npm install
   ```
2. Configure environment:
   Copy `.env.example` to `.env` and set `DATABASE_URL` (PostgreSQL 16) and a strong `JWT_ACCESS_SECRET`.
3. Generate Prisma Client & apply schema:
   ```bash
   npx prisma generate
   npx prisma db push
   ```
4. Apply PostgreSQL RLS & append-only triggers (`psql` or DB client):
   ```bash
   psql "$DATABASE_URL" -f prisma/rls.sql
   ```
5. Seed initial Nashik data:
   ```bash
   npm run db:seed
   ```
6. Run development server:
   ```bash
   npm run dev
   ```

## Build & Testing
```bash
npm run lint     # TypeScript check
npm run build    # Compile to dist/
npm test         # Run Vitest unit & HTTP security integration suite
npm start        # Run compiled production server
```

## Documentation
Full persistent architecture, API contract, database, security, and business-rules documentation lives in [`../docs/`](../docs/CONTEXT.md).
