from decimal import Decimal

from app.core.clock import Clock, ensure_utc
from app.core.exceptions import AppError
from app.repositories.booking_repository import BookingRepository
from app.repositories.event_repository import EventRepository
from app.schemas.booking import AddSeatsRequest, BookEventRequest, BookingResponse
from app.schemas.event import EventResponse


class BookingService:
    """Business rules for ticket bookings, seat additions, and cancellations."""

    def __init__(
        self,
        booking_repo: BookingRepository,
        event_repo: EventRepository,
        clock: Clock,
    ) -> None:
        self._booking_repo = booking_repo
        self._event_repo = event_repo
        self._clock = clock

    def book_event(
        self, *, user_id: int, event_id: int, payload: BookEventRequest
    ) -> BookingResponse:
        event = self._event_repo.get_by_id(event_id)
        if event is None:
            raise AppError(
                status_code=404,
                code="EVENT_NOT_FOUND",
                message=f"Event with id {event_id} was not found",
            )

        now = self._clock.now()
        if ensure_utc(event.starts_at) <= now:
            raise AppError(
                status_code=400,
                code="EVENT_ALREADY_STARTED",
                message="Cannot book tickets for an event that has already started or passed",
            )

        unit_price = Decimal(event.ticket_price).quantize(Decimal("0.01"))
        total_price = (unit_price * payload.tickets).quantize(Decimal("0.01"))
        booking = self._booking_repo.create_booking_atomic(
            user_id=user_id,
            event_id=event_id,
            tickets=payload.tickets,
            unit_price=unit_price,
            total_price=total_price,
            now=now,
        )
        if booking is None:
            raise AppError(
                status_code=409,
                code="INSUFFICIENT_SEATS",
                message="Not enough seats available for the requested number of tickets",
            )

        return BookingResponse.model_validate(booking)

    def add_seats(self, *, event_id: int, payload: AddSeatsRequest) -> EventResponse:
        updated_event = self._booking_repo.add_seats_atomic(
            event_id=event_id,
            seats=payload.seats,
            now=self._clock.now(),
        )
        if updated_event is None:
            raise AppError(
                status_code=404,
                code="EVENT_NOT_FOUND",
                message=f"Event with id {event_id} was not found",
            )
        return EventResponse.model_validate(updated_event)

    def list_my_bookings(self, *, user_id: int) -> list[BookingResponse]:
        bookings = self._booking_repo.list_by_user(user_id)
        return [BookingResponse.model_validate(b) for b in bookings]

    def cancel_booking(self, *, user_id: int, booking_id: int) -> BookingResponse:
        booking = self._booking_repo.get_by_id(booking_id)
        if booking is None:
            raise AppError(
                status_code=404,
                code="BOOKING_NOT_FOUND",
                message=f"Booking with id {booking_id} was not found",
            )

        if booking.user_id != user_id:
            raise AppError(
                status_code=403,
                code="FORBIDDEN",
                message="Only the user who created this booking can cancel it",
            )

        if booking.status == "cancelled":
            raise AppError(
                status_code=409,
                code="BOOKING_ALREADY_CANCELLED",
                message="This booking has already been cancelled",
            )

        now = self._clock.now()
        if ensure_utc(booking.event.starts_at) <= now:
            raise AppError(
                status_code=400,
                code="EVENT_ALREADY_STARTED",
                message="Cannot cancel a booking after the event has started",
            )

        cancelled = self._booking_repo.cancel_booking_atomic(
            booking_id=booking.id,
            event_id=booking.event_id,
            tickets=booking.tickets,
            now=now,
        )
        if cancelled is None:
            raise AppError(
                status_code=409,
                code="BOOKING_ALREADY_CANCELLED",
                message="This booking has already been cancelled",
            )

        return BookingResponse.model_validate(cancelled)

