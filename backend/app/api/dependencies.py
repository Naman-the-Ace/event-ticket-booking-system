from fastapi import Depends
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy.orm import Session

from app.core.clock import Clock, get_clock
from app.core.config import Settings, get_settings
from app.core.exceptions import AppError
from app.db.session import get_db
from app.models.user import User
from app.repositories.analytics_repository import AnalyticsRepository
from app.repositories.booking_repository import BookingRepository
from app.repositories.event_repository import EventRepository
from app.repositories.user_repository import UserRepository
from app.services.analytics_service import AnalyticsService
from app.services.auth_service import AuthService
from app.services.booking_service import BookingService
from app.services.event_service import EventService

_bearer_scheme = HTTPBearer(auto_error=False)


def get_auth_service(
    db: Session = Depends(get_db),
    settings: Settings = Depends(get_settings),
    clock: Clock = Depends(get_clock),
) -> AuthService:
    """Build an AuthService wired to request dependencies."""
    return AuthService(UserRepository(db), settings, clock)


def get_event_service(
    db: Session = Depends(get_db),
    clock: Clock = Depends(get_clock),
) -> EventService:
    """Build an EventService wired to request dependencies."""
    return EventService(EventRepository(db), clock, BookingRepository(db))


def get_booking_service(
    db: Session = Depends(get_db),
    clock: Clock = Depends(get_clock),
) -> BookingService:
    """Build a BookingService wired to request dependencies."""
    return BookingService(BookingRepository(db), EventRepository(db), clock)


def get_analytics_service(
    db: Session = Depends(get_db),
    clock: Clock = Depends(get_clock),
) -> AnalyticsService:
    """Build an AnalyticsService wired to request dependencies."""
    return AnalyticsService(AnalyticsRepository(db), clock)


def get_current_user(
    credentials: HTTPAuthorizationCredentials | None = Depends(_bearer_scheme),
    auth_service: AuthService = Depends(get_auth_service),
) -> User:
    """Authenticate and return the current user from the Authorization Bearer header."""
    if credentials is None or credentials.scheme.lower() != "bearer" or not credentials.credentials:
        raise AppError(
            status_code=401,
            code="UNAUTHORIZED",
            message="Authentication credentials were not provided",
        )
    return auth_service.get_user_from_token(credentials.credentials)


def require_admin(current_user: User = Depends(get_current_user)) -> User:
    """Require the authenticated user to hold the admin role."""
    if current_user.role != "admin":
        raise AppError(
            status_code=403,
            code="FORBIDDEN",
            message="Admin privileges are required for this action",
        )
    return current_user
