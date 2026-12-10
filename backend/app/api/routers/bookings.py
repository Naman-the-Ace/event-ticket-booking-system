from fastapi import APIRouter, Depends, status

from app.api.dependencies import get_booking_service, get_current_user, require_admin
from app.models.user import User
from app.schemas.booking import AddSeatsRequest, BookEventRequest, BookingResponse
from app.schemas.event import EventResponse
from app.services.booking_service import BookingService

router = APIRouter(tags=["bookings"])


@router.post(
    "/api/events/{event_id}/book",
    response_model=BookingResponse,
    status_code=status.HTTP_201_CREATED,
)
def book_event(
    event_id: int,
    payload: BookEventRequest,
    current_user: User = Depends(get_current_user),
    booking_service: BookingService = Depends(get_booking_service),
) -> BookingResponse:
    """Book tickets for an upcoming event."""
    return booking_service.book_event(
        user_id=current_user.id,
        event_id=event_id,
        payload=payload,
    )


@router.post("/api/events/{event_id}/add-seats", response_model=EventResponse)
def add_seats(
    event_id: int,
    payload: AddSeatsRequest,
    _admin: User = Depends(require_admin),
    booking_service: BookingService = Depends(get_booking_service),
) -> EventResponse:
    """Add available seats to an event (Admin only)."""
    return booking_service.add_seats(event_id=event_id, payload=payload)


@router.get("/api/bookings/me", response_model=list[BookingResponse])
def list_my_bookings(
    current_user: User = Depends(get_current_user),
    booking_service: BookingService = Depends(get_booking_service),
) -> list[BookingResponse]:
    """Return the logged-in user's booking history."""
    return booking_service.list_my_bookings(user_id=current_user.id)


@router.post("/api/bookings/{booking_id}/cancel", response_model=BookingResponse)
def cancel_booking(
    booking_id: int,
    current_user: User = Depends(get_current_user),
    booking_service: BookingService = Depends(get_booking_service),
) -> BookingResponse:
    """Cancel a confirmed booking owned by the current user before event start."""
    return booking_service.cancel_booking(user_id=current_user.id, booking_id=booking_id)

