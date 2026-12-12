from datetime import datetime
from decimal import Decimal

from pydantic import BaseModel, ConfigDict, Field, StrictInt, field_serializer, field_validator

from app.core.clock import ensure_utc
from app.schemas.event import serialize_money


class BookEventRequest(BaseModel):
    """Payload to book one or more tickets for an event."""

    tickets: StrictInt = Field(ge=1)


class AddSeatsRequest(BaseModel):
    """Payload to add additional seats to an event."""

    seats: StrictInt = Field(ge=1)


class BookingEventSummary(BaseModel):
    """Event metadata embedded in a booking response."""

    model_config = ConfigDict(from_attributes=True)

    id: int
    event_code: str
    name: str
    venue: str
    category: str
    starts_at: datetime
    ticket_price: Decimal

    @field_validator("starts_at")
    @classmethod
    def _ensure_utc_starts_at(cls, value: datetime) -> datetime:
        return ensure_utc(value)

    @field_serializer("ticket_price")
    def _serialize_ticket_price(self, value: Decimal) -> str:
        return serialize_money(value)


class BookingResponse(BaseModel):
    """Serialized booking record."""

    model_config = ConfigDict(from_attributes=True)

    id: int
    user_id: int
    event_id: int
    tickets: int
    unit_price: Decimal
    total_price: Decimal
    booked_at: datetime
    status: str
    cancelled_at: datetime | None
    event: BookingEventSummary

    @field_validator("booked_at")
    @classmethod
    def _ensure_utc_booked_at(cls, value: datetime) -> datetime:
        return ensure_utc(value)

    @field_validator("cancelled_at")
    @classmethod
    def _ensure_utc_cancelled_at(cls, value: datetime | None) -> datetime | None:
        return ensure_utc(value) if value is not None else None

    @field_serializer("unit_price", "total_price")
    def _serialize_money_fields(self, value: Decimal) -> str:
        return serialize_money(value)
