# Repository Guidelines for AI Assistants & Contributors

This repository implements the **TDD Kata: Event Ticket Booking System**. All contributors and AI coding agents (Antigravity, OpenCode, etc.) must follow these rules strictly.

## 1. Test-Driven Development (Red-Green-Refactor)
- Write failing tests first and run `pytest` (or `vitest`) to verify the expected failure (`test(red): ...`).
- Write the minimum clean implementation to pass and verify green (`feat(green): ...`).
- Refactor only after tests are green, then re-verify (`refactor: ...`).
- Never commit tests and their production implementation in the same commit.
- Never weaken assertions or bypass validation to force a test pass.

## 2. Git & Honest AI Attribution
- Commit frequently with clear Conventional Commits (`test(red):`, `feat(green):`, `refactor:`, `chore:`, `ci:`, `docs:`).
- Whenever an AI assistant wrote or materially edited code, end the commit message with **two blank lines** followed by:
  `Co-authored-by: <AI Tool Name> <AI@users.noreply.github.com>`
- Never rewrite history, amend timestamps, or commit in a human's hand-written lane.
- Never modify, trim, or delete files inside `prompts/`.

## 3. Architecture & Coding Standards
- **Backend (`backend/`):** Python, FastAPI, Pydantic v2, SQLAlchemy 2.0, `PyJWT` (HS256), `bcrypt`.
  - Layered separation: `api/routers/` (HTTP) -> `services/` (business rules) -> `repositories/` (SQLAlchemy queries) -> `models/` (ORM + constraints).
  - Databases: file-based SQLite locally & in tests (temp file per test with `PRAGMA foreign_keys=ON` and `WAL`, never `:memory:`); PostgreSQL in production (`DATABASE_URL`).
  - Timezones: store UTC; normalize all DB datetimes through `ensure_utc()` in `app/core/clock.py`. Use an injectable clock for deterministic tests.
  - Route ordering: mount `GET /api/events/search` BEFORE `GET /api/events/{event_id}`.
  - Error contract: every error (`400`, `401`, `403`, `404`, `409`, `422`) must return `{"error": {"code": "...", "message": "...", "details": [...]}}`.
  - Concurrency safety: perform seat decrements (`WHERE seats_available >= :tickets`) and booking cancellations (`WHERE id = :id AND status = 'confirmed'`) atomically in SQL inside the transaction.
- **Frontend (`frontend/`):** React 18, TypeScript, Vite, Tailwind CSS, React Router v6, Axios, Lucide React, Vitest + React Testing Library.

## 4. Security & Repo Hygiene
- Never commit `.env`, secrets, credentials, or `.db` files.
- Keep `.env.example` up to date whenever new environment variables are introduced.
