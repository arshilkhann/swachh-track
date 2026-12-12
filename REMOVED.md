# Removed code

- `backend/src/utils/demoMode.ts` (`isDatabaseError` and `withDemoModeFallback`) and `backend/src/services/mockData.service.ts` (the full `mockDataService` object). Database failures should produce API errors instead of synthetic records or successful writes.
- Removed inline demo branches from the auth, complaint, driver, event, evidence, master data, notification, route and user controllers, the authentication middleware, the session repository and the auth service. These branches bypassed persisted identities, sessions and complaint state.
- Removed `enterPortalAsRole` from `frontend/src/context/AppContext.tsx`. It was unused and could set an authenticated-looking user without server authentication. Removed initial fixture data from the provider's authenticated data collections.

- Removed `SEED_USERS`, `SEED_WARDS`, `SEED_VEHICLES`, `SEED_SCHEDULES`, `SEED_COMPLAINTS`, `SEED_AUDIT_LOGS`, `SEED_VEHICLE_ROUTES`, `SEED_EVENT_REQUESTS` and `SEED_NOTIFICATIONS` from `frontend/src/data/seedData.ts`. The portal now reads these records through the API. The shared waste labels and ward coordinates remain in use.
- Removed the empty sandbox directory in `AuthPortalScreen` and the client-generated report CSV. The existing backend export handles the full filtered report and records the export in the audit log.
- Removed `@google/genai`, `dotenv`, `express`, `@types/express`, `lucide-react`, `motion` and `autoprefixer` from the Vite app. The dependency audit found no application references. Tailwind's Vite plugin and CSS imports still require Tailwind.

- Removed `frontend/bun.lock`. The build, CI commands and deployment use `package-lock.json` and `npm ci`.
- Removed the shared fallback password from `userService.createStaffUser`. Staff creation now requires an admin-supplied initial password.

Design prototypes and the legacy PowerShell script remain available as references. The PowerShell script was already untracked and the new test suite does not depend on it.
