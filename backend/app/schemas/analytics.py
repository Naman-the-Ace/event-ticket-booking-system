from datetime import datetime

from pydantic import BaseModel, field_validator

from app.core.clock import ensure_utc


class EventAnalyticsItem(BaseModel):
    """Per-event sales and occupancy metrics."""

    event_id: int
    event_code: str
    name: str
    category: str
    starts_at: datetime
    seats_available: int
    tickets_sold: int
    revenue: float
    occupancy_rate: float

    @field_validator("starts_at")
    @classmethod
    def _ensure_utc_starts_at(cls, value: datetime) -> datetime:
        return ensure_utc(value)


class AdminAnalyticsResponse(BaseModel):
    """Overall revenue, booking, and event performance metrics for administrators."""

    total_events: int
    upcoming_events: int
    total_tickets_sold: int
    total_revenue: float
    cancelled_bookings: int
    events: list[EventAnalyticsItem]
