from datetime import datetime
from decimal import Decimal
from typing import Literal

from sqlalchemy import func, or_, select
from sqlalchemy.orm import Session

from app.models.event import Event

SortOption = Literal["soonest", "price_asc", "price_desc", "seats_desc"]

_SORT_CLAUSES = {
    "soonest": (Event.starts_at.asc(), Event.id.asc()),
    "price_asc": (Event.ticket_price.asc(), Event.starts_at.asc(), Event.id.asc()),
    "price_desc": (Event.ticket_price.desc(), Event.starts_at.asc(), Event.id.asc()),
    "seats_desc": (Event.seats_available.desc(), Event.starts_at.asc(), Event.id.asc()),
}


class EventRepository:
    """Data-access layer for Event entities."""

    def __init__(self, session: Session) -> None:
        self._session = session

    def get_by_id(self, event_id: int) -> Event | None:
        return self._session.get(Event, event_id)

    def get_by_code(self, event_code: str) -> Event | None:
        normalized = event_code.strip().lower()
        stmt = select(Event).where(func.lower(Event.event_code) == normalized)
        return self._session.scalar(stmt)

    def list_events(
        self,
        *,
        now: datetime,
        include_past: bool = False,
        available_only: bool = False,
        sort_by: SortOption = "soonest",
    ) -> list[Event]:
        return self.search(
            now=now,
            include_past=include_past,
            available_only=available_only,
            sort_by=sort_by,
        )

    def search(
        self,
        *,
        now: datetime,
        name: str | None = None,
        venue: str | None = None,
        category: str | None = None,
        q: str | None = None,
        date_from: datetime | None = None,
        date_to: datetime | None = None,
        min_price: Decimal | None = None,
        max_price: Decimal | None = None,
        include_past: bool = False,
        available_only: bool = False,
        sort_by: SortOption = "soonest",
    ) -> list[Event]:
        stmt = select(Event)
        if not include_past:
            stmt = stmt.where(Event.starts_at > now)
        if available_only:
            stmt = stmt.where(Event.seats_available > 0)
        if name:
            pattern = f"%{name.strip().lower()}%"
            stmt = stmt.where(func.lower(Event.name).like(pattern))
        if venue:
            pattern = f"%{venue.strip().lower()}%"
            stmt = stmt.where(func.lower(Event.venue).like(pattern))
        if category:
            stmt = stmt.where(func.lower(Event.category) == category.strip().lower())
        if q:
            pattern = f"%{q.strip().lower()}%"
            stmt = stmt.where(
                or_(
                    func.lower(Event.name).like(pattern),
                    func.lower(Event.venue).like(pattern),
                    func.lower(Event.event_code).like(pattern),
                )
            )
        if date_from is not None:
            stmt = stmt.where(Event.starts_at >= date_from)
        if date_to is not None:
            stmt = stmt.where(Event.starts_at <= date_to)
        if min_price is not None:
            stmt = stmt.where(Event.ticket_price >= min_price)
        if max_price is not None:
            stmt = stmt.where(Event.ticket_price <= max_price)

        stmt = stmt.order_by(*_SORT_CLAUSES[sort_by])
        return list(self._session.scalars(stmt).all())

    def create(
        self,
        *,
        event_code: str,
        name: str,
        venue: str,
        category: str,
        starts_at: datetime,
        ticket_price: Decimal,
        seats_available: int,
        now: datetime,
    ) -> Event:
        event = Event(
            event_code=event_code,
            name=name,
            venue=venue,
            category=category,
            starts_at=starts_at,
            ticket_price=ticket_price,
            seats_available=seats_available,
            created_at=now,
            updated_at=now,
        )
        self._session.add(event)
        self._session.commit()
        self._session.refresh(event)
        return event

    def update(
        self,
        event: Event,
        *,
        event_code: str,
        name: str,
        venue: str,
        category: str,
        starts_at: datetime,
        ticket_price: Decimal,
        now: datetime,
    ) -> Event:
        # seats_available is deliberately not touched here: overwriting it would
        # clobber seats decremented by bookings made since the row was loaded.
        event.event_code = event_code
        event.name = name
        event.venue = venue
        event.category = category
        event.starts_at = starts_at
        event.ticket_price = ticket_price
        event.updated_at = now
        self._session.commit()
        self._session.refresh(event)
        return event

    def delete(self, event: Event) -> None:
        self._session.delete(event)
        self._session.commit()

    def rollback(self) -> None:
        self._session.rollback()

