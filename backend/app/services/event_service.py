from datetime import UTC, date, datetime, time
from decimal import Decimal

from app.core.clock import Clock, ensure_utc
from app.core.exceptions import AppError
from app.models.event import Event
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

    def __init__(self, repo: EventRepository, clock: Clock) -> None:
        self._repo = repo
        self._clock = clock

    def create_event(self, payload: EventCreate) -> EventResponse:
        if self._repo.get_by_code(payload.event_code) is not None:
            raise AppError(
                status_code=409,
                code="EVENT_CODE_EXISTS",
                message=f"An event with code '{payload.event_code}' already exists",
                details=[{"field": "event_code", "reason": "already_exists"}],
            )

        event = self._repo.create(
            event_code=payload.event_code,
            name=payload.name,
            venue=payload.venue,
            category=payload.category,
            starts_at=payload.starts_at,
            ticket_price=Decimal(str(round(payload.ticket_price, 2))),
            seats_available=payload.seats_available,
            now=self._clock.now(),
        )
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
        min_price: float | None = None,
        max_price: float | None = None,
        include_past: bool = False,
        available_only: bool = False,
        sort_by: SortOption = "soonest",
    ) -> list[EventResponse]:
        parsed_from = _parse_date_bound(date_from, end_of_day=False)
        parsed_to = _parse_date_bound(date_to, end_of_day=True)
        min_dec = Decimal(str(min_price)) if min_price is not None else None
        max_dec = Decimal(str(max_price)) if max_price is not None else None

        events = self._repo.search(
            now=self._clock.now(),
            name=name,
            venue=venue,
            category=category,
            q=q,
            date_from=parsed_from,
            date_to=parsed_to,
            min_price=min_dec,
            max_price=max_dec,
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
        existing = self._repo.get_by_code(payload.event_code)
        if existing is not None and existing.id != event.id:
            raise AppError(
                status_code=409,
                code="EVENT_CODE_EXISTS",
                message=f"An event with code '{payload.event_code}' already exists",
                details=[{"field": "event_code", "reason": "already_exists"}],
            )

        updated = self._repo.update(
            event,
            event_code=payload.event_code,
            name=payload.name,
            venue=payload.venue,
            category=payload.category,
            starts_at=payload.starts_at,
            ticket_price=Decimal(str(round(payload.ticket_price, 2))),
            seats_available=payload.seats_available,
            now=self._clock.now(),
        )
        return EventResponse.model_validate(updated)

    def delete_event(self, event_id: int) -> None:
        event = self._require_event(event_id)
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

