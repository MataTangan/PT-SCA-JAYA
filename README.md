# Hotel SCA (PT SCA JAYA) — Reservation & Operations System

Full-stack hotel reservation and operational management system for **SCA JAYA Hotel**,
combining a Next.js App Router frontend (`frontend/`) with a framework-independent
TypeScript backend and PostgreSQL/Supabase foundation (`src/`, `supabase/`).

## What is included

- **Frontend (`frontend/`)**: Public landing page, room catalog & availability search
  (`/rooms`, `/rooms/[code]`), auth flows (`/login`, `/register`, `/forgot-password`,
  `/reset-password`), and four role-protected portals for Guest, Receptionist,
  Housekeeping, and Admin/Super Admin (with dual-mode support: live Supabase or
  synchronized local demo mode).
- **Database & RLS (`supabase/`)**: Supabase/PostgreSQL migrations for roles, profiles,
  rooms, facilities, rates, reservations, room allocations, payments, stays, and
  housekeeping, protected by Row Level Security (RLS) and `SECURITY DEFINER` RPCs.
- **Backend Foundation (`src/`)**: Zod validation boundaries, shared contracts/types,
  and repository + service modules composed by `createBackend(client)`.
- **Tests**: Unit tests, mocked integration tests, gated live-RLS tests, and pgTAP SQL
  tests.

## Requirements

- Node.js 20 or newer.
- npm 10 or newer.
- Docker Desktop for local Supabase (`supabase start`).
- Supabase CLI, installed locally as a dev dependency.

## Quick start

```bash
npm install
npm run install:frontend
npm run dev
```

The frontend runs at `http://localhost:3000` in local demo mode automatically when
`frontend/.env.local` is omitted. To connect live Supabase instead:

```bash
cp .env.example .env
cp frontend/.env.example frontend/.env.local
npm run db:start
npm run db:reset
npm run test:db
npm run verify
```

`db:start` and `db:reset` need Docker. If Docker is unavailable, the TypeScript
checks, frontend build, and mocked tests still run, but database and RLS tests cannot
execute.

Copy the local URL and keys printed by `npx supabase status` into `.env` and
`frontend/.env.local`. The frontend may use only the URL and anon key. Keep
`SUPABASE_SERVICE_ROLE_KEY` on the server; it is deliberately not exported by
`src/backend/index.ts`.

## Verification status

| Check | Status |
| --- | --- |
| `npm --prefix frontend run lint` | Passed (0 errors, 0 warnings) |
| `npm --prefix frontend run build` | Passed |
| `npm run typecheck` | Passed |
| `npm run lint` | Passed |
| `npm test` (unit + mocked integration) | Passed: 138 passed, 11 skipped |
| `npm run build` | Passed |
| Live RLS tests | Skipped unless `TEST_SUPABASE_*` is configured |
| pgTAP database/RLS tests | Written, **not executed** in this environment (no Docker) |

Docker is unavailable in the environment where this foundation was produced.
No claim is made that the SQL migrations, seed, pgTAP tests, or live RLS tests
have passed against a running PostgreSQL instance. Run the database checks in a
Docker-capable environment before production use.

## Demo accounts (local seed only)

All demo accounts use the password `Demo1234!`.

| Role | Email |
| --- | --- |
| Guest | `guest1@hotel-sca.test` |
| Guest | `guest2@hotel-sca.test` |
| Guest | `guest3@hotel-sca.test` |
| Receptionist | `receptionist@hotel-sca.test` |
| Housekeeping | `housekeeping@hotel-sca.test` |
| Admin | `admin@hotel-sca.test` |

Never run `supabase/seed.sql` against production. The credentials are public.

## Repository layout

```text
frontend/
  src/
    app/                 Public pages + Guest/Receptionist/Housekeeping/Admin portals
    components/          Role guards, sidebars, topbars, Pagination, dropdowns
    lib/                 hotelService (dual-mode), rbac, supabaseClient, CSV export
src/
  backend/
    config/              Environment validation
    lib/supabase/        Browser, server, and admin clients
    modules/             auth, users, roles, rooms, room-types, facilities,
                         pricing, reservations, availability, room-allocation,
                         check-in-out, payments, housekeeping, reports
    shared/              errors, validators, dates, pagination, auth helpers
    index.ts             createBackend composition root
  shared/
    constants/           Roles, statuses, error codes
    schemas/             Zod input contracts
    types/               Database and domain types
supabase/
  migrations/            Ordered SQL migrations
  seed.sql               Deterministic development data
  tests/                 pgTAP schema, availability, lifecycle, and RLS tests
tests/
  unit/                  Pure logic and validation tests
  integration/           Mocked Supabase tests + gated live RLS tests
```

## Documentation

- [Architecture](docs/ARCHITECTURE.md)
- [Database](docs/DATABASE.md)
- [ERD](docs/DATABASE-ERD.md)
- [API contracts](docs/API-CONTRACTS.md)
- [Frontend integration](docs/FRONTEND-INTEGRATION.md)
- [Role permissions](docs/ROLE-PERMISSIONS.md)
- [Business rules](docs/BUSINESS-RULES.md)
- [Development guide](docs/DEVELOPMENT-GUIDE.md)

The original design documents, `Grand Design Hotel SCA.md` and
`PEMROGRAMAN WEB.md`, are retained unchanged.

## Important implementation notes

- **Deferred Physical Allocation**: Reservations target one room type and a `room_count`,
  starting as `pending` without a locked physical room until a receptionist allocates one
  via `reservation_rooms`. The UI validates live room-type availability before booking,
  and physical double-booking is blocked unconditionally at the database level with a GiST
  exclusion constraint (`reservation_rooms_no_overlap`) on active allocations.
- There is one payment record per reservation. Partial payments are out of
  scope for this version.
- The frontend must never write `profiles.role_id`, `profiles.is_active`, or
  `profiles.email` directly. Role writes are authorized by the database, not by
  client metadata; email changes go through Supabase Auth.

## License

Private coursework project. No license is granted.
