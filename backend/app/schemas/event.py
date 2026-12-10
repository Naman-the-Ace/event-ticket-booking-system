from datetime import datetime
from typing import Annotated

from pydantic import BaseModel, ConfigDict, Field, StrictInt, field_validator

from app.core.clock import ensure_utc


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
    ticket_price: Annotated[float, Field(ge=0)]
    seats_available: StrictInt = Field(ge=0)

    @field_validator("event_code", "name", "venue", "category")
    @classmethod
    def _strip_required_strings(cls, value: str) -> str:
        return _validate_non_blank(value)

    @field_validator("starts_at")
    @classmethod
    def _normalize_starts_at(cls, value: datetime) -> datetime:
        return ensure_utc(value)


class EventCreate(_EventBase):
    """Payload to create a new event."""


class EventUpdate(_EventBase):
    """Payload to update an existing event."""


class EventResponse(BaseModel):
    """Serialized event representation."""

    model_config = ConfigDict(from_attributes=True)

    id: int
    event_code: str
    name: str
    venue: str
    category: str
    starts_at: datetime
    ticket_price: float
    seats_available: int
    created_at: datetime
    updated_at: datetime

    @field_validator("starts_at", "created_at", "updated_at")
    @classmethod
    def _ensure_utc_datetimes(cls, value: datetime) -> datetime:
        return ensure_utc(value)

