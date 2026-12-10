from datetime import UTC, datetime
from typing import Protocol


def ensure_utc(dt: datetime) -> datetime:
    """Normalize a naive or offset-aware datetime to UTC."""
    if dt.tzinfo is None:
        return dt.replace(tzinfo=UTC)
    return dt.astimezone(UTC)


class Clock(Protocol):
    """Clock abstraction allowing deterministic time injection in tests."""

    def now(self) -> datetime:
        """Return the current UTC datetime."""
        ...


class SystemClock:
    """Production clock backed by the system UTC clock."""

    def now(self) -> datetime:
        """Return the current timezone-aware UTC datetime."""
        return datetime.now(UTC)


def get_clock() -> Clock:
    """FastAPI dependency returning the default system clock."""
    return SystemClock()

