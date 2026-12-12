from datetime import timedelta
from decimal import Decimal

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.core.clock import Clock
from app.core.config import Settings
from app.core.security import hash_password
from app.models.event import Event
from app.models.user import User


def _seed_user_if_missing(
    session: Session,
    *,
    name: str,
    email: str,
    password: str,
    role: str,
    clock: Clock,
) -> bool:
    normalized_email = email.strip().lower()
    existing = session.scalar(select(User).where(User.email == normalized_email))
    if existing is not None:
        return False

    user = User(
        name=name.strip(),
        email=normalized_email,
        password_hash=hash_password(password),
        role=role,
        created_at=clock.now(),
    )
    session.add(user)
    session.commit()
    return True


def seed_admin_if_missing(session: Session, settings: Settings, clock: Clock) -> bool:
    """Create the initial admin account from settings if it does not already exist."""
    return _seed_user_if_missing(
        session,
        name=settings.admin_name,
        email=settings.admin_email,
        password=settings.admin_password,
        role="admin",
        clock=clock,
    )


def seed_demo_user_if_missing(session: Session, settings: Settings, clock: Clock) -> bool:
    """Create the initial demo attendee account from settings if missing."""
    return _seed_user_if_missing(
        session,
        name=settings.demo_user_name,
        email=settings.demo_user_email,
        password=settings.demo_user_password,
        role="user",
        clock=clock,
    )


def seed_sample_events_if_empty(session: Session, clock: Clock) -> int:
    """Populate initial demo events when the events table is empty."""
    existing_count = session.scalar(select(func.count(Event.id))) or 0
    if existing_count > 0:
        return 0

    now = clock.now()
    sample_specs = [
        (
            "CON-2026-01",
            "Midnight Synthwave Live",
            "Echo Chamber Arena",
            "concert",
            3,
            55.00,
            120,
        ),
        (
            "CNF-2026-02",
            "Cloud Native Builders Summit",
            "Metro Convention Center",
            "conference",
            7,
            149.00,
            85,
        ),
        (
            "SPT-2026-03",
            "Premier League City Derby",
            "National Olympic Stadium",
            "sports",
            12,
            95.00,
            200,
        ),
        (
            "THT-2026-04",
            "The Glass Menagerie Revival",
            "Royal Lyric Theatre",
            "theatre",
            16,
            68.50,
            60,
        ),
        (
            "CON-2026-05",
            "Acoustic Rooftop Sessions",
            "Skyline Pavilion",
            "concert",
            21,
            42.00,
            45,
        ),
        (
            "CNF-2026-06",
            "AI & Systems Engineering Forum",
            "Innovation Hub Auditorium",
            "conference",
            28,
            125.00,
            150,
        ),
    ]

    for code, name, venue, category, days_ahead, price, seats in sample_specs:
        session.add(
            Event(
                event_code=code,
                name=name,
                venue=venue,
                category=category,
                starts_at=now + timedelta(days=days_ahead),
                ticket_price=Decimal(f"{price:.2f}"),
                seats_available=seats,
                created_at=now,
                updated_at=now,
            )
        )

    session.commit()
    return len(sample_specs)

