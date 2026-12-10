# Architectural Decisions & Tradeoffs

This document records key architectural choices made for the Event Ticket Booking System.

## 1. Backend Framework: Python + FastAPI + SQLAlchemy 2.0
- **Decision:** Use FastAPI with Pydantic v2, SQLAlchemy 2.0, `PyJWT` (HS256), and `bcrypt`.
- **Rationale:** FastAPI provides automatic OpenAPI documentation, strict request/response validation, and clean dependency injection (`Depends`) for auth and clock abstraction. Using `bcrypt` directly avoids `passlib` compatibility issues on Python 3.12+.

## 2. Database Strategy: File-Based SQLite Locally & PostgreSQL in Production
- **Decision:** Use file-based SQLite (`sqlite:///./event_booking.db` locally; isolated temp-file SQLite per Pytest test, never `:memory:`) with `PRAGMA foreign_keys=ON` and `PRAGMA journal_mode=WAL`, and PostgreSQL (`psycopg[binary]`) in production via `DATABASE_URL`.
- **Rationale:** Satisfies the requirement against in-memory databases, gives realistic transactional & multi-thread concurrency semantics during testing, and preserves production state across Render free-tier restarts via Neon PostgreSQL.

## 3. Atomic Conditional SQL Updates for Inventory & Cancellation
- **Decision:** Perform seat decrements (`UPDATE events SET seats_available = seats_available - :tickets WHERE id = :id AND seats_available >= :tickets`) and booking cancellations (`UPDATE bookings SET status = 'cancelled', cancelled_at = :now WHERE id = :id AND status = 'confirmed'`) atomically in SQL inside a single transaction.
- **Rationale:** Prevents check-then-act race conditions (overselling the last seat or double-refunding seats on concurrent cancellations).

## 4. UTC Time Normalization & Injectable Clock
- **Decision:** Store all timestamps in UTC, normalize DB datetimes via `ensure_utc()`, and inject a `Clock` interface (`SystemClock` in runtime, mutable `TestClock` in tests).
- **Rationale:** SQLite returns naive `datetime` objects while PostgreSQL returns timezone-aware `datetime` objects. Centralizing normalization avoids naive/aware comparison errors, and `TestClock` makes boundary tests (`starts_at <= now` vs `now + 1s`) deterministic without `time.sleep()`.

## 5. Uniform JSON Error Contract
- **Decision:** Override FastAPI `RequestValidationError` and `HTTPException` handlers alongside domain exceptions so all error responses (`400`, `401`, `403`, `404`, `409`, `422`) share the shape `{"error": {"code": "...", "message": "...", "details": [...]}}`.
- **Rationale:** Gives the React frontend and API consumers one predictable error parsing contract across validation, auth, and business-rule failures.

## 6. Route Ordering
- **Decision:** Register `GET /api/events/search` before `GET /api/events/{event_id}`.
- **Rationale:** Prevents FastAPI/Starlette from matching `"search"` as an integer `event_id` path parameter.
