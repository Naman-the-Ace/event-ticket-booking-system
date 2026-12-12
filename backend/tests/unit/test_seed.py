from sqlalchemy.orm import Session

from app.core.config import Settings
from app.core.security import verify_password
from app.models.event import Event
from app.models.user import User
from app.services.seed import (
    seed_admin_if_missing,
    seed_demo_user_if_missing,
    seed_sample_events_if_empty,
)
from tests.conftest import TestClock


def test_seed_admin_is_idempotent(
    db_session: Session,
    test_settings: Settings,
    test_clock: TestClock,
) -> None:
    created = seed_admin_if_missing(db_session, test_settings, test_clock)
    assert created is True

    admins = db_session.query(User).filter(User.email == test_settings.admin_email.lower()).all()
    assert len(admins) == 1
    assert admins[0].role == "admin"
    assert verify_password(test_settings.admin_password, admins[0].password_hash)

    created_again = seed_admin_if_missing(db_session, test_settings, test_clock)
    assert created_again is False
    admins_after = (
        db_session.query(User).filter(User.email == test_settings.admin_email.lower()).all()
    )
    assert len(admins_after) == 1


def test_seed_sample_events_only_when_empty(
    db_session: Session,
    test_clock: TestClock,
) -> None:
    inserted = seed_sample_events_if_empty(db_session, test_clock)
    assert inserted >= 4

    count_after_first = db_session.query(Event).count()
    inserted_again = seed_sample_events_if_empty(db_session, test_clock)
    assert inserted_again == 0
    assert db_session.query(Event).count() == count_after_first


def test_seed_demo_user_is_idempotent(
    db_session: Session,
    test_settings: Settings,
    test_clock: TestClock,
) -> None:
    created = seed_demo_user_if_missing(db_session, test_settings, test_clock)
    assert created is True

    users = (
        db_session.query(User)
        .filter(User.email == test_settings.demo_user_email.lower())
        .all()
    )
    assert len(users) == 1
    assert users[0].role == "user"
    assert verify_password(test_settings.demo_user_password, users[0].password_hash)

    created_again = seed_demo_user_if_missing(db_session, test_settings, test_clock)
    assert created_again is False
