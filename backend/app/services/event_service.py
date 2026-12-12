from datetime import UTC, date, datetime, time
from decimal import Decimal

from sqlalchemy.exc import IntegrityError

from app.core.clock import Clock, ensure_utc
from app.core.exceptions import AppError
from app.models.event import Event
from app.repositories.booking_repository import BookingRepository
from app.repositories.event_repository import EventRepository, SortOption
from app.schemas.event import EventCreate, EventResponse, EventUpdate


def _parse_date_bound(raw: str | None, *, end_of_day: bool) -> datetime | None:
    if raw is None or not raw.strip():
        return None
    stripped = raw.strip()
    if len(stripped) == 10 and "T" not in stripped and " " not in stripped:
        try:
            parsed_date = date.fromisoformat(stripped)
        except ValueError as exc:
            raise AppError(
                status_code=422,
                code="VALIDATION_ERROR",
                message="Invalid date format; expected ISO 8601 date or datetime",
                details=[{"field": "date", "value": raw}],
            ) from exc
        bound_time = time(23, 59, 59, 999999) if end_of_day else time(0, 0, 0, 0)
        return datetime.combine(parsed_date, bound_time, tzinfo=UTC)

    try:
        parsed_dt = datetime.fromisoformat(stripped.replace("Z", "+00:00"))
    except ValueError as exc:
        raise AppError(
            status_code=422,
            code="VALIDATION_ERROR",
            message="Invalid datetime format; expected ISO 8601 date or datetime",
            details=[{"field": "date", "value": raw}],
        ) from exc
    return ensure_utc(parsed_dt)


class EventService:
    """Business rules for managing and searching events."""

    def __init__(
        self,
        repo: EventRepository,
        clock: Clock,
        booking_repo: BookingRepository | None = None,
    ) -> None:
        self._repo = repo
        self._clock = clock
        self._booking_repo = booking_repo

    def _require_future_start(self, starts_at: datetime) -> None:
        if ensure_utc(starts_at) <= self._clock.now():
            raise AppError(
                status_code=422,
                code="STARTS_IN_PAST",
                message="Event start time must be in the future",
                details=[{"field": "starts_at", "reason": "must_be_future"}],
            )

    def _raise_if_code_taken(self, event_code: str, *, exclude_id: int | None = None) -> None:
        existing = self._repo.get_by_code(event_code)
        if existing is not None and existing.id != exclude_id:
            raise AppError(
                status_code=409,
                code="EVENT_CODE_EXISTS",
                message=f"An event with code '{event_code}' already exists",
                details=[{"field": "event_code", "reason": "already_exists"}],
            )

    def _handle_integrity_error(self, exc: IntegrityError, event_code: str) -> None:
        """Turn a unique-constraint race (lower(event_code) index) into a 409."""
        self._repo.rollback()
        raise AppError(
            status_code=409,
            code="EVENT_CODE_EXISTS",
            message=f"An event with code '{event_code}' already exists",
            details=[{"field": "event_code", "reason": "already_exists"}],
        ) from exc

    def create_event(self, payload: EventCreate) -> EventResponse:
        self._require_future_start(payload.starts_at)
        self._raise_if_code_taken(payload.event_code)

        try:
            event = self._repo.create(
                event_code=payload.event_code,
                name=payload.name,
                venue=payload.venue,
                category=payload.category,
                starts_at=payload.starts_at,
                ticket_price=payload.ticket_price.quantize(Decimal("0.01")),
                seats_available=payload.seats_available,
                now=self._clock.now(),
            )
        except IntegrityError as exc:
            self._handle_integrity_error(exc, payload.event_code)
            raise
        return EventResponse.model_validate(event)

    def list_events(
        self,
        *,
        include_past: bool = False,
        available_only: bool = False,
        sort_by: SortOption = "soonest",
    ) -> list[EventResponse]:
        events = self._repo.list_events(
            now=self._clock.now(),
            include_past=include_past,
            available_only=available_only,
            sort_by=sort_by,
        )
        return [EventResponse.model_validate(e) for e in events]

    def search_events(
        self,
        *,
        name: str | None = None,
        venue: str | None = None,
        category: str | None = None,
        q: str | None = None,
        date_from: str | None = None,
        date_to: str | None = None,
        min_price: Decimal | None = None,
        max_price: Decimal | None = None,
        include_past: bool = False,
        available_only: bool = False,
        sort_by: SortOption = "soonest",
    ) -> list[EventResponse]:
        parsed_from = _parse_date_bound(date_from, end_of_day=False)
        parsed_to = _parse_date_bound(date_to, end_of_day=True)

        events = self._repo.search(
            now=self._clock.now(),
            name=name,
            venue=venue,
            category=category,
            q=q,
            date_from=parsed_from,
            date_to=parsed_to,
            min_price=min_price,
            max_price=max_price,
            include_past=include_past,
            available_only=available_only,
            sort_by=sort_by,
        )
        return [EventResponse.model_validate(e) for e in events]

    def get_event(self, event_id: int) -> EventResponse:
        event = self._require_event(event_id)
        return EventResponse.model_validate(event)

    def update_event(self, event_id: int, payload: EventUpdate) -> EventResponse:
        event = self._require_event(event_id)
        self._require_future_start(payload.starts_at)
        self._raise_if_code_taken(payload.event_code, exclude_id=event.id)

        try:
            updated = self._repo.update(
                event,
                event_code=payload.event_code,
                name=payload.name,
                venue=payload.venue,
                category=payload.category,
                starts_at=payload.starts_at,
                ticket_price=payload.ticket_price.quantize(Decimal("0.01")),
                now=self._clock.now(),
            )
        except IntegrityError as exc:
            self._handle_integrity_error(exc, payload.event_code)
            raise
        return EventResponse.model_validate(updated)

    def delete_event(self, event_id: int) -> None:
        event = self._require_event(event_id)
        if self._booking_repo is not None and self._booking_repo.count_confirmed_by_event(
            event.id
        ) > 0:
            raise AppError(
                status_code=409,
                code="EVENT_HAS_CONFIRMED_BOOKINGS",
                message="Cannot delete an event that has confirmed bookings",
                details=[{"field": "event_id", "reason": "has_confirmed_bookings"}],
            )
        self._repo.delete(event)

    def _require_event(self, event_id: int) -> Event:
        event = self._repo.get_by_id(event_id)
        if event is None:
            raise AppError(
                status_code=404,
                code="EVENT_NOT_FOUND",
                message=f"Event with id {event_id} was not found",
            )
        return event

