from datetime import datetime
from decimal import Decimal

from pydantic import BaseModel, field_serializer, field_validator

from app.core.clock import ensure_utc
from app.schemas.event import serialize_money


class EventAnalyticsItem(BaseModel):
    """Per-event sales and occupancy metrics."""

    event_id: int
    event_code: str
    name: str
    category: str
    starts_at: datetime
    seats_available: int
    tickets_sold: int
    revenue: Decimal
    occupancy_rate: float

    @field_validator("starts_at")
    @classmethod
    def _ensure_utc_starts_at(cls, value: datetime) -> datetime:
        return ensure_utc(value)

    @field_serializer("revenue")
    def _serialize_revenue(self, value: Decimal) -> str:
        return serialize_money(value)


class AdminAnalyticsResponse(BaseModel):
    """Overall revenue, booking, and event performance metrics for administrators."""

    total_events: int
    upcoming_events: int
    total_tickets_sold: int
    total_revenue: Decimal
    cancelled_bookings: int
    events: list[EventAnalyticsItem]

    @field_serializer("total_revenue")
    def _serialize_total_revenue(self, value: Decimal) -> str:
        return serialize_money(value)
