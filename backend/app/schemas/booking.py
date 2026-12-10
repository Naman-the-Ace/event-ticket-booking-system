from datetime import datetime

from pydantic import BaseModel, ConfigDict, Field, StrictInt, field_validator

from app.core.clock import ensure_utc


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
    ticket_price: float

    @field_validator("starts_at")
    @classmethod
    def _ensure_utc_starts_at(cls, value: datetime) -> datetime:
        return ensure_utc(value)


class BookingResponse(BaseModel):
    """Serialized booking record."""

    model_config = ConfigDict(from_attributes=True)

    id: int
    user_id: int
    event_id: int
    tickets: int
    total_price: float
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

