from datetime import datetime
from decimal import Decimal

from sqlalchemy import func, select, update
from sqlalchemy.orm import Session, joinedload

from app.models.booking import Booking
from app.models.event import Event


class BookingRepository:
    """Data-access layer for atomic seat updates, bookings, and cancellations."""

    def __init__(self, session: Session) -> None:
        self._session = session

    def get_by_id(self, booking_id: int) -> Booking | None:
        stmt = (
            select(Booking)
            .options(joinedload(Booking.event))
            .where(Booking.id == booking_id)
        )
        return self._session.scalar(stmt)

    def list_by_user(self, user_id: int) -> list[Booking]:
        stmt = (
            select(Booking)
            .options(joinedload(Booking.event))
            .where(Booking.user_id == user_id)
            .order_by(Booking.booked_at.desc(), Booking.id.desc())
        )
        return list(self._session.scalars(stmt).all())

    def count_confirmed_by_event(self, event_id: int) -> int:
        stmt = select(func.count(Booking.id)).where(
            Booking.event_id == event_id, Booking.status == "confirmed"
        )
        return int(self._session.scalar(stmt) or 0)

    def create_booking_atomic(
        self,
        *,
        user_id: int,
        event_id: int,
        tickets: int,
        unit_price: Decimal,
        total_price: Decimal,
        now: datetime,
    ) -> Booking | None:
        """Atomically decrement seats_available and insert the booking in one transaction."""
        decrement_stmt = (
            update(Event)
            .where(Event.id == event_id, Event.seats_available >= tickets)
            .values(seats_available=Event.seats_available - tickets, updated_at=now)
        )
        result = self._session.execute(decrement_stmt)
        if result.rowcount == 0:
            self._session.rollback()
            return None

        booking = Booking(
            user_id=user_id,
            event_id=event_id,
            tickets=tickets,
            unit_price=unit_price,
            total_price=total_price,
            booked_at=now,
            status="confirmed",
            cancelled_at=None,
        )
        self._session.add(booking)
        self._session.commit()
        self._session.expire_all()
        return self.get_by_id(booking.id)

    def add_seats_atomic(self, *, event_id: int, seats: int, now: datetime) -> Event | None:
        """Atomically add seats to an event."""
        increment_stmt = (
            update(Event)
            .where(Event.id == event_id)
            .values(seats_available=Event.seats_available + seats, updated_at=now)
        )
        result = self._session.execute(increment_stmt)
        if result.rowcount == 0:
            self._session.rollback()
            return None
        self._session.commit()
        self._session.expire_all()
        return self._session.get(Event, event_id)

    def cancel_booking_atomic(
        self,
        *,
        booking_id: int,
        event_id: int,
        tickets: int,
        now: datetime,
    ) -> Booking | None:
        """Atomically mark a confirmed booking cancelled and refund event seats."""
        cancel_stmt = (
            update(Booking)
            .where(Booking.id == booking_id, Booking.status == "confirmed")
            .values(status="cancelled", cancelled_at=now)
        )
        result = self._session.execute(cancel_stmt)
        if result.rowcount == 0:
            self._session.rollback()
            return None

        refund_stmt = (
            update(Event)
            .where(Event.id == event_id)
            .values(seats_available=Event.seats_available + tickets, updated_at=now)
        )
        self._session.execute(refund_stmt)
        self._session.commit()
        self._session.expire_all()
        return self.get_by_id(booking_id)

