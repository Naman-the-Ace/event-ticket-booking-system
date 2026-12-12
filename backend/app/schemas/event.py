from datetime import datetime
from decimal import Decimal
from typing import Annotated

from pydantic import BaseModel, ConfigDict, Field, StrictInt, field_serializer, field_validator

from app.core.clock import ensure_utc


def serialize_money(value: Decimal) -> str:
    """Serialize a monetary Decimal as a fixed 2-decimal string (no floats in JSON)."""
    return str(value.quantize(Decimal("0.01")))


def _validate_non_blank(value: str) -> str:
    stripped = value.strip()
    if not stripped:
        raise ValueError("Field cannot be blank")
    return stripped


class _EventBase(BaseModel):
    event_code: str = Field(min_length=1, max_length=64)
    name: str = Field(min_length=1, max_length=200)
    venue: str = Field(min_length=1, max_length=200)
    category: str = Field(min_length=1, max_length=80)
    starts_at: datetime
    ticket_price: Annotated[Decimal, Field(ge=0)]

    @field_validator("event_code", "name", "venue", "category")
    @classmethod
    def _strip_required_strings(cls, value: str) -> str:
        return _validate_non_blank(value)

    @field_validator("starts_at")
    @classmethod
    def _normalize_starts_at(cls, value: datetime) -> datetime:
        return ensure_utc(value)

    @field_serializer("ticket_price")
    def _serialize_ticket_price(self, value: Decimal) -> str:
        return serialize_money(value)


class EventCreate(_EventBase):
    """Payload to create a new event."""

    seats_available: StrictInt = Field(ge=0)


class EventUpdate(_EventBase):
    """Payload to update an existing event.

    `seats_available` is intentionally excluded: overwriting it can wipe out
    concurrent bookings (overselling). Use POST /api/events/{id}/add-seats.
    """


class EventResponse(BaseModel):
    """Serialized event representation."""

    model_config = ConfigDict(from_attributes=True)

    id: int
    event_code: str
    name: str
    venue: str
    category: str
    starts_at: datetime
    ticket_price: Decimal
    seats_available: int
    created_at: datetime
    updated_at: datetime

    @field_validator("starts_at", "created_at", "updated_at")
    @classmethod
    def _ensure_utc_datetimes(cls, value: datetime) -> datetime:
        return ensure_utc(value)

    @field_serializer("ticket_price")
    def _serialize_ticket_price(self, value: Decimal) -> str:
        return serialize_money(value)
