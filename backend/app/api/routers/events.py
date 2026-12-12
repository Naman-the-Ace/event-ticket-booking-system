from decimal import Decimal

from fastapi import APIRouter, Depends, Query, status

from app.api.dependencies import get_current_user, get_event_service, require_admin
from app.models.user import User
from app.repositories.event_repository import SortOption
from app.schemas.event import EventCreate, EventResponse, EventUpdate
from app.services.event_service import EventService

router = APIRouter(prefix="/api/events", tags=["events"])


@router.get("", response_model=list[EventResponse])
def list_events(
    include_past: bool = Query(default=False),
    available_only: bool = Query(default=False),
    sort_by: SortOption = Query(default="soonest"),
    _current_user: User = Depends(get_current_user),
    event_service: EventService = Depends(get_event_service),
) -> list[EventResponse]:
    """List upcoming events with optional availability filter and sort order."""
    return event_service.list_events(
        include_past=include_past,
        available_only=available_only,
        sort_by=sort_by,
    )


@router.get("/search", response_model=list[EventResponse])
def search_events(
    name: str | None = Query(default=None),
    venue: str | None = Query(default=None),
    category: str | None = Query(default=None),
    q: str | None = Query(default=None),
    date_from: str | None = Query(default=None),
    date_to: str | None = Query(default=None),
    min_price: Decimal | None = Query(default=None, ge=0),
    max_price: Decimal | None = Query(default=None, ge=0),
    include_past: bool = Query(default=False),
    available_only: bool = Query(default=False),
    sort_by: SortOption = Query(default="soonest"),
    _current_user: User = Depends(get_current_user),
    event_service: EventService = Depends(get_event_service),
) -> list[EventResponse]:
    """Search events by name, venue, category, date range, price range, availability, and sort."""
    return event_service.search_events(
        name=name,
        venue=venue,
        category=category,
        q=q,
        date_from=date_from,
        date_to=date_to,
        min_price=min_price,
        max_price=max_price,
        include_past=include_past,
        available_only=available_only,
        sort_by=sort_by,
    )


@router.get("/{event_id}", response_model=EventResponse)
def get_event(
    event_id: int,
    _current_user: User = Depends(get_current_user),
    event_service: EventService = Depends(get_event_service),
) -> EventResponse:
    """Return details for a single event."""
    return event_service.get_event(event_id)


@router.post("", response_model=EventResponse, status_code=status.HTTP_201_CREATED)
def create_event(
    payload: EventCreate,
    _admin: User = Depends(require_admin),
    event_service: EventService = Depends(get_event_service),
) -> EventResponse:
    """Create a new event (Admin only)."""
    return event_service.create_event(payload)


@router.put("/{event_id}", response_model=EventResponse)
def update_event(
    event_id: int,
    payload: EventUpdate,
    _admin: User = Depends(require_admin),
    event_service: EventService = Depends(get_event_service),
) -> EventResponse:
    """Update an existing event's details (Admin only)."""
    return event_service.update_event(event_id, payload)


@router.delete("/{event_id}")
def delete_event(
    event_id: int,
    _admin: User = Depends(require_admin),
    event_service: EventService = Depends(get_event_service),
) -> dict[str, str]:
    """Delete an event by ID (Admin only)."""
    event_service.delete_event(event_id)
    return {"message": "Event deleted"}

