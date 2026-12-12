from decimal import Decimal

from app.core.clock import Clock, ensure_utc
from app.repositories.analytics_repository import AnalyticsRepository
from app.schemas.analytics import AdminAnalyticsResponse, EventAnalyticsItem


class AnalyticsService:
    """Business logic for computing admin sales and occupancy analytics."""

    def __init__(self, repo: AnalyticsRepository, clock: Clock) -> None:
        self._repo = repo
        self._clock = clock

    def get_admin_analytics(self) -> AdminAnalyticsResponse:
        rows = self._repo.get_event_sales_rows()
        cancelled_count = self._repo.count_cancelled_bookings()
        now = self._clock.now()

        upcoming_events = 0
        total_tickets_sold = 0
        total_revenue = Decimal("0.00")
        event_items: list[EventAnalyticsItem] = []

        for row in rows:
            starts_utc = ensure_utc(row.starts_at)
            if starts_utc > now:
                upcoming_events += 1

            total_tickets_sold += row.tickets_sold
            total_revenue += row.revenue

            capacity = row.tickets_sold + row.seats_available
            occupancy_rate = round((row.tickets_sold / capacity) * 100, 1) if capacity > 0 else 0.0

            event_items.append(
                EventAnalyticsItem(
                    event_id=row.event_id,
                    event_code=row.event_code,
                    name=row.name,
                    category=row.category,
                    starts_at=starts_utc,
                    seats_available=row.seats_available,
                    tickets_sold=row.tickets_sold,
                    revenue=float(row.revenue.quantize(Decimal("0.01"))),
                    occupancy_rate=occupancy_rate,
                )
            )

        event_items.sort(
            key=lambda item: (-item.revenue, -item.tickets_sold, item.event_id),
        )

        return AdminAnalyticsResponse(
            total_events=len(rows),
            upcoming_events=upcoming_events,
            total_tickets_sold=total_tickets_sold,
            total_revenue=float(total_revenue.quantize(Decimal("0.01"))),
            cancelled_bookings=cancelled_count,
            events=event_items,
        )
