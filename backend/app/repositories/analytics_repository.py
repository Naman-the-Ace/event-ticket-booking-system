from dataclasses import dataclass
from datetime import datetime
from decimal import Decimal

from sqlalchemy import and_, func, select
from sqlalchemy.orm import Session

from app.models.booking import Booking
from app.models.event import Event


@dataclass(frozen=True)
class EventSalesRow:
    """Aggregated sales projection for a single event."""

    event_id: int
    event_code: str
    name: str
    category: str
    starts_at: datetime
    seats_available: int
    tickets_sold: int
    revenue: Decimal


class AnalyticsRepository:
    """Read-only SQL aggregation queries for admin analytics."""

    def __init__(self, session: Session) -> None:
        self._session = session

    def get_event_sales_rows(self) -> list[EventSalesRow]:
        tickets_expr = func.coalesce(func.sum(Booking.tickets), 0)
        revenue_expr = func.coalesce(func.sum(Booking.total_price), 0)

        stmt = (
            select(
                Event.id,
                Event.event_code,
                Event.name,
                Event.category,
                Event.starts_at,
                Event.seats_available,
                tickets_expr.label("tickets_sold"),
                revenue_expr.label("revenue"),
            )
            .outerjoin(
                Booking,
                and_(Booking.event_id == Event.id, Booking.status == "confirmed"),
            )
            .group_by(Event.id)
        )
        rows = self._session.execute(stmt).all()
        return [
            EventSalesRow(
                event_id=row.id,
                event_code=row.event_code,
                name=row.name,
                category=row.category,
                starts_at=row.starts_at,
                seats_available=int(row.seats_available),
                tickets_sold=int(row.tickets_sold),
                revenue=Decimal(str(row.revenue)),
            )
            for row in rows
        ]

    def count_cancelled_bookings(self) -> int:
        stmt = select(func.count(Booking.id)).where(Booking.status == "cancelled")
        return int(self._session.scalar(stmt) or 0)
