from datetime import UTC, datetime, timedelta, timezone

from app.core.clock import SystemClock, ensure_utc


def test_ensure_utc_attaches_utc_to_naive_datetime() -> None:
    naive = datetime(2026, 12, 11, 10, 30, 0)
    normalized = ensure_utc(naive)

    assert normalized.tzinfo == UTC
    assert normalized == datetime(2026, 12, 11, 10, 30, 0, tzinfo=UTC)


def test_ensure_utc_converts_offset_timezone_to_utc() -> None:
    ist = timezone(timedelta(hours=5, minutes=30))
    aware_ist = datetime(2026, 12, 11, 16, 0, 0, tzinfo=ist)
    normalized = ensure_utc(aware_ist)

    assert normalized.tzinfo == UTC
    assert normalized == datetime(2026, 12, 11, 10, 30, 0, tzinfo=UTC)


def test_system_clock_returns_utc_aware_datetime() -> None:
    clock = SystemClock()
    now = clock.now()

    assert now.tzinfo == UTC

