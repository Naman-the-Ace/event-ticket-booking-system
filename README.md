# EventHub — Event Ticket Booking System

EventHub is a full-stack Event Ticket Booking System built with strict **Test-Driven Development (Red-Green-Refactor)**, clean layered architecture, concurrency-safe inventory management, and a modern React + Tailwind CSS single-page application.

---

## Key Features & Business Rules

- **JWT Authentication & Role-Based Access Control (RBAC)**
  - User registration (`POST /api/auth/register`) and login (`POST /api/auth/login`) using `bcrypt` password hashing and HS256 `PyJWT` tokens.
  - Client registration always creates standard `user` accounts; administrative operations require the `admin` role.
- **Event Management, Sorting & Search (Protected)**
  - Admin-only creation (`POST /api/events`), updates (`PUT /api/events/:id`), deletion (`DELETE /api/events/:id`), seat additions (`POST /api/events/:id/add-seats`), and revenue/occupancy analytics (`GET /api/admin/analytics`).
  - Case-insensitive unique `event_code` enforcement (`409 Conflict` on duplicates).
  - Upcoming events listing (`GET /api/events`) and multi-criteria search (`GET /api/events/search`) by event `name`, `venue`, `category`, `date_from`/`date_to`, `min_price`/`max_price`, `available_only`, and `sort_by` (`soonest`, `price_asc`, `price_desc`, `seats_desc`), mounted before `GET /api/events/:id` to avoid path collision.
- **Concurrency-Safe Ticket Booking, Digital Pass & Cancellation**
  - Strict whole-number ticket count (`>= 1`), rejecting floats, booleans, zero, negative counts, and sold-out/insufficient inventory without mutating `seats_available`.
  - Digital Event Pass modal (`EH-00001` reference, SVG QR matrix, and print/PDF view) for confirmed bookings, low-stock urgency badges (`<= 10` seats), and automatic seat refresh on `409` booking conflicts.
  - Past-event guard preventing bookings or cancellations once `starts_at <= now` (verified deterministically via an injectable `Clock`).
  - Price snapshotting (`total_price = ticket_price * tickets` at booking time) so future ticket price edits never alter historical booking totals.
  - **Atomic SQL updates** inside transactions (`UPDATE events SET seats_available = seats_available - :tickets WHERE id = :id AND seats_available >= :tickets` and `UPDATE bookings SET status = 'cancelled' WHERE id = :id AND status = 'confirmed'`) prevent overselling and double-refunds under concurrent requests.
- **Uniform JSON Error Contract**
  - All `400`, `401`, `403`, `404`, `409`, and `422` responses follow `{"error": {"code": "...", "message": "...", "details": [...]}}`.

---

## Architecture Overview

```text
backend/
  app/
    api/
      dependencies.py        # Auth/admin guards & service wiring
      routers/               # HTTP controllers (auth, events, bookings, health)
    core/
      clock.py               # Injectable Clock & ensure_utc() normalization
      config.py              # Pydantic Settings (.env)
      exceptions.py          # AppError & uniform JSON exception handlers
      security.py            # bcrypt hashing & PyJWT HS256 helpers
    db/
      base.py                # SQLAlchemy DeclarativeBase
      session.py             # SQLite WAL + FK + busy_timeout / PostgreSQL engine
    models/                  # ORM models + DB CHECK constraints (User, Event, Booking)
    repositories/            # SQLAlchemy queries & atomic SQL updates
    schemas/                 # Pydantic v2 request/response contracts
    services/                # Business rules & idempotent startup seeder
  tests/
    api/                     # End-to-end API, RBAC, and concurrency tests
    unit/                    # Clock, security, DB pragma, and seeding unit tests
frontend/
  src/
    api/                     # Axios client, bearer interceptor, typed endpoints
    components/              # Navbar, EventCard (inline ticket selector)
    context/                 # AuthContext (JWT persistence & session validation)
    pages/                   # Login, Register, Dashboard, MyBookings, Admin Studio
    test/                    # Vitest + React Testing Library component tests
docs/
  ASSIGNMENT.md              # Verbatim assignment specification
  DECISIONS.md               # Architectural decisions & tradeoffs
  screenshots/               # Live application screenshots
```

---

## Local Setup & Running the Project

### Prerequisites

- **Python 3.12+** (verified on Python 3.13.5)
- **Node.js 20+** and **npm 10+** (verified on Node v22.17.0 / npm 10.9.2)

### 1. Backend Setup (`backend/`)

```bash
cd backend
python -m venv .venv
```

Activate the virtual environment:

- **Windows (PowerShell):** `.\.venv\Scripts\Activate.ps1`
- **macOS / Linux:** `source .venv/bin/activate`

Install dependencies and configure environment variables:

```bash
pip install -r requirements.txt -r requirements-dev.txt
cp .env.example .env
```

Start the FastAPI server (automatically initializes SQLite tables with WAL & foreign keys and seeds the default admin account plus sample upcoming events on first boot). Note: there is no migration tooling — if you have an old local `event_booking.db` from before the `bookings.unit_price` column was added, delete the file and let it re-create:

```bash
rm -f event_booking.db event_booking.db-wal event_booking.db-shm
```

```bash
uvicorn app.main:app --reload --port 8000
```

- API Base URL: `http://localhost:8000`
- Interactive OpenAPI Docs: `http://localhost:8000/docs`
- Default Seeded Admin Credentials (from `.env.example`): `admin@eventhub.demo` / `Admin@123`
- Default Seeded Demo Attendee Credentials (from `.env.example`): `user@eventhub.demo` / `User@123`

> **Demo accounts on the live deployment:** the Render deployment (`render.yaml`) intentionally keeps
> `admin@eventhub.demo` / `Admin@123` and `user@eventhub.demo` / `User@123` as **public demo accounts**
> so anyone can explore the admin studio and attendee flows. Do not use them for anything sensitive, and
> set strong `ADMIN_PASSWORD` / `DEMO_USER_PASSWORD` values (via Render secrets / env vars) in any real deployment.

### 2. Frontend Setup (`frontend/`)

Open a second terminal:

```bash
cd frontend
cp .env.example .env
npm install
npm run dev
```

- Frontend URL: `http://localhost:5173`

---

## API Endpoints Summary

| Method | Endpoint | Access | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/health` | Public | Service health check |
| `POST` | `/api/auth/register` | Public | Register a new standard user (`201`) |
| `POST` | `/api/auth/login` | Public | Authenticate user/admin and return JWT |
| `GET` | `/api/auth/me` | Authenticated | Return current authenticated user |
| `GET` | `/api/events` | Authenticated | List upcoming events ordered by `starts_at` |
| `GET` | `/api/events/search` | Authenticated | Filter by `name`, `venue`, `category`, `date_from`, `date_to`, `min_price`, `max_price` |
| `GET` | `/api/events/{event_id}` | Authenticated | Retrieve single event details |
| `POST` | `/api/events` | Admin only | Create a new event (`201`) |
| `PUT` | `/api/events/{event_id}` | Admin only | Update event details |
| `DELETE` | `/api/events/{event_id}` | Admin only | Delete an event |
| `POST` | `/api/events/{event_id}/book` | Authenticated | Book `{"tickets": N}` atomically (`201`) |
| `POST` | `/api/events/{event_id}/add-seats` | Admin only | Add `{"seats": N}` to available inventory |
| `GET` | `/api/bookings/me` | Authenticated | List logged-in user's bookings |
| `POST` | `/api/bookings/{booking_id}/cancel` | Owner only | Cancel confirmed booking before start & refund seats |
| `GET` | `/api/admin/analytics` | Admin only | Aggregate confirmed revenue, tickets sold, and occupancy rate |

---

## Screenshots

### Sign In
![Sign In Screen](docs/screenshots/login.png)

### Upcoming Events Dashboard & Search Filters
![Upcoming Events Dashboard](docs/screenshots/dashboard.png)

### My Bookings & Cancellation
![My Bookings Page](docs/screenshots/bookings.png)

### Admin Studio (Create, Edit, Delete & Add Seats)
![Admin Studio](docs/screenshots/admin.png)

---

## Test Report

### Backend (`pytest` & `ruff`)

```text
> ruff check .
All checks passed!

> pytest --cov=app --cov-report=term-missing
35 passed in 31.49s

TOTAL statements: 854 | Missed: 37 | Coverage: 96%
```

Test coverage highlights:
- `tests/api/test_admin_analytics.py` — Admin RBAC, confirmed revenue aggregation preserving historical price snapshots, cancelled booking exclusion, and occupancy percentages (`2 passed`).
- `tests/api/test_auth.py` — Registration, duplicate email `409`, role escalation prevention, login errors, expired/invalid JWT checks (`5 passed`).
- `tests/api/test_events.py` — Auth guards, admin RBAC, unique `event_code` conflicts on create/update, strict integer validation (`StrictInt`) on `seats_available`, upcoming filtering, `/search` route precedence, multi-filter queries, `available_only`, `sort_by`, and CRUD lifecycle (`7 passed`).
- `tests/api/test_bookings.py` — Price snapshotting, invalid ticket/seat counts (`0`, `-2`, `1.5`, `true`, `"2"`), insufficient seats `409`, past-event rejection via `TestClock`, admin-only `add-seats`, owner-only cancellation & double-cancel prevention, and multi-threaded SQLite concurrency tests preventing overselling and double refunds (`7 passed`).
- `tests/api/test_cors_and_lifespan.py`, `tests/api/test_error_contract.py`, `tests/api/test_health.py` — CORS headers, startup seeding lifespan (admin + demo user + events), uniform JSON error envelope, and health endpoint (`4 passed`).
- `tests/unit/` — `ensure_utc()` & `SystemClock`, bcrypt/JWT helpers, SQLite `PRAGMA foreign_keys=ON` & `WAL`, and idempotent seeders (`10 passed`).

### Frontend (`vitest` & `vite build`)

```text
> npx vitest run
Test Files  7 passed (7)
     Tests  13 passed (13)

> npm run build (tsc -b && vite build)
✓ 1651 modules transformed.
✓ built in 9.14s
```

Component suites covered:
- `client.test.ts` — `normalizeApiBaseUrl()` stripping trailing slashes and accidental `/api` suffixes.
- `AppRouting.test.tsx` — `ProtectedRoute` redirect to `/login` and `AdminRoute` non-admin guard.
- `LoginPage.test.tsx` — Form submission, uniform API error alert rendering, and one-click demo user login fill.
- `RegisterPage.test.tsx` — Registration submission and duplicate email error display.
- `DashboardPage.test.tsx` — Upcoming events rendering, sold-out/started button disabling, low-stock badges, `available_only` + `sort_by` search, inline ticket booking, and `409` inventory refresh.
- `MyBookingsPage.test.tsx` — Booking list display, cancellation flow, and Digital Event Pass modal (`EH-00011`).
- `AdminPage.test.tsx` — KPI analytics display, event creation/edit/delete flows, and `+ Add Seats` workflow.

---

## Deployment Architecture (Neon + Render + Vercel)

- **Database (Neon PostgreSQL):** Connection string configured via `DATABASE_URL=postgresql+psycopg://<user>:<pass>@<host>/<db>?sslmode=require` (driver `psycopg[binary]` included in `backend/requirements.txt`).
- **Backend (Render Web Service):** Root directory `backend`, build command `pip install -r requirements.txt`, start command `uvicorn app.main:app --host 0.0.0.0 --port $PORT`, with `JWT_SECRET`, `ADMIN_EMAIL`, `ADMIN_PASSWORD`, and `CORS_ORIGINS` set.
- **Frontend (Vercel):** Root directory `frontend` (Vite preset), `VITE_API_BASE_URL` pointing to the Render service URL, and `frontend/vercel.json` handling SPA rewrites.

---

## My AI Usage

### AI Tools Used
- **Gemini:** Used for initial planning, architectural review, deployment checklist verification, and edge-case auditing.
- **Antigravity:** Used interactively inside the workspace for Red-Green-Refactor TDD implementation, debugging, running tests, and capturing live UI screenshots.

### How AI Was Used
1. **Architecture & Edge-Case Analysis:** Collaborated with Gemini and Antigravity on `docs/DECISIONS.md` to establish file-based SQLite with `WAL` + `PRAGMA foreign_keys=ON`, an injectable `Clock` (`ensure_utc()`) for deterministic time-boundary tests, uniform error envelopes, and atomic conditional SQL updates for seat inventory and cancellations.
2. **Test-Driven Development (Red-Green-Refactor):** Authored failing tests (`test(red):`) first in separate commits before writing production modules (`feat(green):`) for core utilities, authentication, event management, booking concurrency, startup seeding, and React component suites.
3. **Implementation, Auditing & Debugging:** Generated initial boilerplate for SQLAlchemy repositories, FastAPI routers, and React + Tailwind pages, then iteratively caught and resolved specific edge cases:
   - PyJWT 2.10 `ImmatureSignatureError` when testing future `TestClock` timestamps (`verify_iat: False` with explicit `iat`/`exp` clock validation).
   - Pydantic v2 integer coercion on `EventCreate`/`EventUpdate.seats_available`, tightened to `StrictInt` so `"10"`, `true`, and `1.5` return `422`.
   - `email-validator` rejecting reserved `.test` TLD in `EmailStr` login payloads during lifespan testing.
   - `vite.config.ts` vs `vitest.config.ts` separation to resolve TypeScript type conflicts between Vite 6 and Vitest 2 during `tsc -b`.
   - `normalizeApiBaseUrl()` in `frontend/src/api/client.ts` so `VITE_API_BASE_URL` works cleanly with or without a trailing `/api`.
4. **Verification & Documentation:** Verified multi-threaded SQLite concurrency tests, captured live screenshots against running FastAPI and Vite servers, and documented observed test metrics.

### Reflection on Workflow Impact
Using AI inside a strict TDD loop kept velocity high without sacrificing correctness. Writing failing tests before implementation—and running real multi-threaded SQLite concurrency tests and full TypeScript builds—acted as an immediate guardrail whenever subtle library or validation quirks appeared. Every generated file was verified against actual tool output and committed with transparent `Co-authored-by` trailers, while raw AI conversation transcripts are preserved in `prompts/`.
