from collections.abc import Generator
from datetime import UTC, datetime, timedelta
from pathlib import Path

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import Engine
from sqlalchemy.orm import Session, sessionmaker

from app.core.clock import get_clock
from app.core.config import Settings, get_settings
from app.core.security import create_access_token, hash_password
from app.db.base import Base
from app.db.session import create_db_engine, create_session_factory, get_db
from app.main import create_app
from app.models.user import User


class TestClock:
    """Mutable UTC clock for deterministic boundary testing."""

    __test__ = False

    def __init__(self, initial: datetime | None = None) -> None:
        self._now = initial or datetime(2026, 12, 15, 12, 0, 0, tzinfo=UTC)

    def now(self) -> datetime:
        return self._now

    def advance(self, **kwargs: int) -> datetime:
        self._now = self._now + timedelta(**kwargs)
        return self._now

    def set(self, value: datetime) -> None:
        self._now = value


@pytest.fixture
def test_clock() -> TestClock:
    return TestClock()


@pytest.fixture
def test_settings(tmp_path: Path) -> Settings:
    db_file = tmp_path / "test_event_booking.db"
    return Settings(
        database_url=f"sqlite:///{db_file}",
        jwt_secret="test-jwt-secret-key-minimum-32-bytes-long",
        jwt_algorithm="HS256",
        jwt_expire_minutes=60,
        admin_email="admin@eventhub.demo",
        admin_password="AdminPassword@123",
        admin_name="Test Admin",
        cors_origins="http://localhost:5173",
    )


@pytest.fixture
def db_engine(test_settings: Settings) -> Generator[Engine, None, None]:
    engine = create_db_engine(test_settings.database_url)
    Base.metadata.create_all(bind=engine)
    try:
        yield engine
    finally:
        Base.metadata.drop_all(bind=engine)
        engine.dispose()


@pytest.fixture
def session_factory(db_engine: Engine) -> sessionmaker[Session]:
    return create_session_factory(db_engine)


@pytest.fixture
def db_session(session_factory: sessionmaker[Session]) -> Generator[Session, None, None]:
    session = session_factory()
    try:
        yield session
    finally:
        session.close()


@pytest.fixture
def client(
    session_factory: sessionmaker[Session],
    test_clock: TestClock,
    test_settings: Settings,
) -> Generator[TestClient, None, None]:
    app = create_app(init_db_on_startup=False)

    def _override_get_db() -> Generator[Session, None, None]:
        session = session_factory()
        try:
            yield session
        finally:
            session.close()

    app.dependency_overrides[get_db] = _override_get_db
    app.dependency_overrides[get_clock] = lambda: test_clock
    app.dependency_overrides[get_settings] = lambda: test_settings

    with TestClient(app) as test_client:
        yield test_client


@pytest.fixture
def admin_user(db_session: Session, test_clock: TestClock) -> User:
    admin = User(
        name="Admin User",
        email="admin@eventhub.test",
        password_hash=hash_password("Admin@123"),
        role="admin",
        created_at=test_clock.now(),
    )
    db_session.add(admin)
    db_session.commit()
    db_session.refresh(admin)
    return admin


@pytest.fixture
def regular_user(db_session: Session, test_clock: TestClock) -> User:
    user = User(
        name="Regular User",
        email="user@eventhub.test",
        password_hash=hash_password("User@123"),
        role="user",
        created_at=test_clock.now(),
    )
    db_session.add(user)
    db_session.commit()
    db_session.refresh(user)
    return user


def _make_auth_headers(
    user: User, test_settings: Settings, test_clock: TestClock
) -> dict[str, str]:
    token = create_access_token(
        subject=str(user.id),
        role=user.role,
        secret=test_settings.jwt_secret,
        algorithm=test_settings.jwt_algorithm,
        expires_minutes=test_settings.jwt_expire_minutes,
        now=test_clock.now(),
    )
    return {"Authorization": f"Bearer {token}"}


@pytest.fixture
def admin_headers(
    admin_user: User,
    test_settings: Settings,
    test_clock: TestClock,
) -> dict[str, str]:
    return _make_auth_headers(admin_user, test_settings, test_clock)


@pytest.fixture
def user_headers(
    regular_user: User,
    test_settings: Settings,
    test_clock: TestClock,
) -> dict[str, str]:
    return _make_auth_headers(regular_user, test_settings, test_clock)
