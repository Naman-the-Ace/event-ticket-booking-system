import threading
from concurrent.futures import ThreadPoolExecutor
from datetime import timedelta

from fastapi.testclient import TestClient
from sqlalchemy.orm import Session, sessionmaker

from app.core.clock import get_clock
from app.core.config import Settings
from app.core.security import create_access_token, hash_password
from app.db.session import get_db
from app.main import create_app
from app.models.user import User
from tests.conftest import TestClock


def _create_upcoming_event(
    client: TestClient,
    admin_headers: dict[str, str],
    test_clock: TestClock,
    *,
    event_code: str = "EVT-BOOK-1",
    ticket_price: float = 25.0,
    seats_available: int = 10,
    hours_ahead: int = 48,
) -> dict[str, object]:
    resp = client.post(
        "/api/events",
        json={
            "event_code": event_code,
            "name": "Symphony Gala",
            "venue": "Civic Hall",
            "category": "concert",
            "starts_at": (test_clock.now() + timedelta(hours=hours_ahead)).isoformat(),
            "ticket_price": ticket_price,
            "seats_available": seats_available,
        },
        headers=admin_headers,
    )
    assert resp.status_code == 201
    return resp.json()


def test_book_tickets_success_snapshots_price_and_decrements_seats(
    client: TestClient,
    admin_headers: dict[str, str],
    user_headers: dict[str, str],
    test_clock: TestClock,
) -> None:
    event = _create_upcoming_event(
        client, admin_headers, test_clock, ticket_price=40.0, seats_available=10
    )

    book_resp = client.post(
        f"/api/events/{event['id']}/book",
        json={"tickets": 3},
        headers=user_headers,
    )
    assert book_resp.status_code == 201
    booking = book_resp.json()
    assert booking["event_id"] == event["id"]
    assert booking["tickets"] == 3
    assert booking["unit_price"] == "40.00"
    assert booking["total_price"] == "120.00"
    assert booking["status"] == "confirmed"
    assert booking["event"]["event_code"] == "EVT-BOOK-1"

    updated_event = client.get(f"/api/events/{event['id']}", headers=user_headers).json()
    assert updated_event["seats_available"] == 7

    # Price change after booking must not mutate the booking's snapshotted
    # unit_price/total_price, and PUT must not touch seats_available
    price_update = client.put(
        f"/api/events/{event['id']}",
        json={
            "event_code": event["event_code"],
            "name": event["name"],
            "venue": event["venue"],
            "category": event["category"],
            "starts_at": event["starts_at"],
            "ticket_price": 99.0,
        },
        headers=admin_headers,
    )
    assert price_update.status_code == 200
    assert price_update.json()["ticket_price"] == "99.00"
    assert price_update.json()["seats_available"] == 7

    my_bookings = client.get("/api/bookings/me", headers=user_headers)
    assert my_bookings.status_code == 200
    assert len(my_bookings.json()) == 1
    assert my_bookings.json()[0]["unit_price"] == "40.00"
    assert my_bookings.json()[0]["total_price"] == "120.00"


def test_book_rejects_invalid_ticket_counts_and_insufficient_seats(
    client: TestClient,
    admin_headers: dict[str, str],
    user_headers: dict[str, str],
    test_clock: TestClock,
) -> None:
    event = _create_upcoming_event(client, admin_headers, test_clock, seats_available=4)

    for invalid_payload in [
        {"tickets": 0},
        {"tickets": -2},
        {"tickets": 1.5},
        {"tickets": True},
        {"tickets": "2"},
    ]:
        resp = client.post(
            f"/api/events/{event['id']}/book",
            json=invalid_payload,
            headers=user_headers,
        )
        assert resp.status_code == 422

    too_many = client.post(
        f"/api/events/{event['id']}/book",
        json={"tickets": 5},
        headers=user_headers,
    )
    assert too_many.status_code == 409
    assert too_many.json()["error"]["code"] == "INSUFFICIENT_SEATS"

    # Seats must remain unchanged
    detail = client.get(f"/api/events/{event['id']}", headers=user_headers).json()
    assert detail["seats_available"] == 4


def test_book_unknown_event_returns_404(
    client: TestClient,
    user_headers: dict[str, str],
) -> None:
    resp = client.post("/api/events/99999/book", json={"tickets": 1}, headers=user_headers)
    assert resp.status_code == 404
    assert resp.json()["error"]["code"] == "EVENT_NOT_FOUND"


def test_add_seats_unknown_event_returns_404(
    client: TestClient,
    admin_headers: dict[str, str],
) -> None:
    resp = client.post("/api/events/99999/add-seats", json={"seats": 5}, headers=admin_headers)
    assert resp.status_code == 404
    assert resp.json()["error"]["code"] == "EVENT_NOT_FOUND"


def test_cancel_unknown_booking_returns_404(
    client: TestClient,
    user_headers: dict[str, str],
) -> None:
    resp = client.post("/api/bookings/99999/cancel", headers=user_headers)
    assert resp.status_code == 404
    assert resp.json()["error"]["code"] == "BOOKING_NOT_FOUND"


def test_cannot_book_past_or_started_event(
    client: TestClient,
    admin_headers: dict[str, str],
    user_headers: dict[str, str],
    test_clock: TestClock,
) -> None:
    resp_create = client.post(
        "/api/events",
        json={
            "event_code": "EVT-SOON-START",
            "name": "Soon Event",
            "venue": "Civic Hall",
            "category": "concert",
            "starts_at": (test_clock.now() + timedelta(minutes=30)).isoformat(),
            "ticket_price": 25.0,
            "seats_available": 10,
        },
        headers=admin_headers,
    )
    assert resp_create.status_code == 201
    event = resp_create.json()

    test_clock.advance(minutes=30)
    resp = client.post(
        f"/api/events/{event['id']}/book",
        json={"tickets": 1},
        headers=user_headers,
    )
    assert resp.status_code == 400
    assert resp.json()["error"]["code"] == "EVENT_ALREADY_STARTED"


def test_add_seats_is_admin_only_and_increments_inventory(
    client: TestClient,
    admin_headers: dict[str, str],
    user_headers: dict[str, str],
    test_clock: TestClock,
) -> None:
    event = _create_upcoming_event(client, admin_headers, test_clock, seats_available=10)

    forbidden = client.post(
        f"/api/events/{event['id']}/add-seats",
        json={"seats": 25},
        headers=user_headers,
    )
    assert forbidden.status_code == 403

    for invalid_seats in [0, -5, 1.5, True, "5"]:
        invalid = client.post(
            f"/api/events/{event['id']}/add-seats",
            json={"seats": invalid_seats},
            headers=admin_headers,
        )
        assert invalid.status_code == 422

    added = client.post(
        f"/api/events/{event['id']}/add-seats",
        json={"seats": 25},
        headers=admin_headers,
    )
    assert added.status_code == 200
    assert added.json()["seats_available"] == 35


def test_cancel_booking_rules_owner_only_before_start_and_not_twice(
    client: TestClient,
    admin_headers: dict[str, str],
    user_headers: dict[str, str],
    regular_user: User,
    db_session: Session,
    test_settings: Settings,
    test_clock: TestClock,
) -> None:
    event = _create_upcoming_event(
        client, admin_headers, test_clock, hours_ahead=10, seats_available=10
    )
    booking = client.post(
        f"/api/events/{event['id']}/book",
        json={"tickets": 3},
        headers=user_headers,
    ).json()

    other = User(
        name="Other User",
        email="other@eventhub.test",
        password_hash=hash_password("Other@123"),
        role="user",
        created_at=test_clock.now(),
    )
    db_session.add(other)
    db_session.commit()
    db_session.refresh(other)
    other_token = create_access_token(
        subject=str(other.id),
        role=other.role,
        secret=test_settings.jwt_secret,
        algorithm=test_settings.jwt_algorithm,
        expires_minutes=test_settings.jwt_expire_minutes,
        now=test_clock.now(),
    )
    other_headers = {"Authorization": f"Bearer {other_token}"}

    # Another user (and admin) cannot cancel someone else's booking
    assert (
        client.post(f"/api/bookings/{booking['id']}/cancel", headers=other_headers).status_code
        == 403
    )
    assert (
        client.post(f"/api/bookings/{booking['id']}/cancel", headers=admin_headers).status_code
        == 403
    )

    # Owner cancels before event start
    cancelled = client.post(f"/api/bookings/{booking['id']}/cancel", headers=user_headers)
    assert cancelled.status_code == 200
    assert cancelled.json()["status"] == "cancelled"
    assert cancelled.json()["cancelled_at"] is not None

    # Seats returned atomically
    detail = client.get(f"/api/events/{event['id']}", headers=user_headers).json()
    assert detail["seats_available"] == 10

    # Cannot cancel twice
    second_cancel = client.post(
        f"/api/bookings/{booking['id']}/cancel", headers=user_headers
    )
    assert second_cancel.status_code == 409
    assert second_cancel.json()["error"]["code"] == "BOOKING_ALREADY_CANCELLED"

    # Cannot cancel after event starts
    b2 = client.post(
        f"/api/events/{event['id']}/book",
        json={"tickets": 2},
        headers=user_headers,
    ).json()
    test_clock.advance(hours=10)
    fresh_user_token = create_access_token(
        subject=str(regular_user.id),
        role=regular_user.role,
        secret=test_settings.jwt_secret,
        algorithm=test_settings.jwt_algorithm,
        expires_minutes=test_settings.jwt_expire_minutes,
        now=test_clock.now(),
    )
    late_cancel = client.post(
        f"/api/bookings/{b2['id']}/cancel",
        headers={"Authorization": f"Bearer {fresh_user_token}"},
    )
    assert late_cancel.status_code == 400
    assert late_cancel.json()["error"]["code"] == "EVENT_ALREADY_STARTED"


def test_concurrent_bookings_do_not_oversell_seats(
    session_factory: sessionmaker[Session],
    test_settings: Settings,
    test_clock: TestClock,
    admin_user: User,
    regular_user: User,
) -> None:
    app = create_app(init_db_on_startup=False)

    def _override_get_db():
        session = session_factory()
        try:
            yield session
        finally:
            session.close()

    app.dependency_overrides[get_db] = _override_get_db
    app.dependency_overrides[get_clock] = lambda: test_clock

    admin_token = create_access_token(
        subject=str(admin_user.id),
        role="admin",
        secret=test_settings.jwt_secret,
        algorithm=test_settings.jwt_algorithm,
        expires_minutes=60,
        now=test_clock.now(),
    )
    user_token = create_access_token(
        subject=str(regular_user.id),
        role="user",
        secret=test_settings.jwt_secret,
        algorithm=test_settings.jwt_algorithm,
        expires_minutes=60,
        now=test_clock.now(),
    )

    from app.core.config import get_settings

    app.dependency_overrides[get_settings] = lambda: test_settings

    with TestClient(app) as setup_client:
        event = _create_upcoming_event(
            setup_client,
            {"Authorization": f"Bearer {admin_token}"},
            test_clock,
            event_code="EVT-CONC",
            seats_available=5,
        )

    barrier = threading.Barrier(4)

    def _attempt_book() -> int:
        with TestClient(app) as worker_client:
            barrier.wait()
            resp = worker_client.post(
                f"/api/events/{event['id']}/book",
                json={"tickets": 2},
                headers={"Authorization": f"Bearer {user_token}"},
            )
            return resp.status_code

    with ThreadPoolExecutor(max_workers=4) as pool:
        statuses = list(pool.map(lambda _: _attempt_book(), range(4)))

    assert statuses.count(201) == 2
    assert statuses.count(409) == 2

    with TestClient(app) as check_client:
        final_event = check_client.get(
            f"/api/events/{event['id']}",
            headers={"Authorization": f"Bearer {user_token}"},
        ).json()
        assert final_event["seats_available"] == 1


def test_concurrent_cancellations_refund_seats_once(
    session_factory: sessionmaker[Session],
    test_settings: Settings,
    test_clock: TestClock,
    admin_user: User,
    regular_user: User,
) -> None:
    app = create_app(init_db_on_startup=False)

    def _override_get_db():
        session = session_factory()
        try:
            yield session
        finally:
            session.close()

    from app.core.config import get_settings

    app.dependency_overrides[get_db] = _override_get_db
    app.dependency_overrides[get_clock] = lambda: test_clock
    app.dependency_overrides[get_settings] = lambda: test_settings

    admin_token = create_access_token(
        subject=str(admin_user.id),
        role="admin",
        secret=test_settings.jwt_secret,
        algorithm=test_settings.jwt_algorithm,
        expires_minutes=60,
        now=test_clock.now(),
    )
    user_token = create_access_token(
        subject=str(regular_user.id),
        role="user",
        secret=test_settings.jwt_secret,
        algorithm=test_settings.jwt_algorithm,
        expires_minutes=60,
        now=test_clock.now(),
    )

    with TestClient(app) as setup_client:
        event = _create_upcoming_event(
            setup_client,
            {"Authorization": f"Bearer {admin_token}"},
            test_clock,
            event_code="EVT-CONC-CANCEL",
            seats_available=10,
        )
        booking = setup_client.post(
            f"/api/events/{event['id']}/book",
            json={"tickets": 4},
            headers={"Authorization": f"Bearer {user_token}"},
        ).json()

    barrier = threading.Barrier(2)

    def _attempt_cancel() -> int:
        with TestClient(app) as worker_client:
            barrier.wait()
            resp = worker_client.post(
                f"/api/bookings/{booking['id']}/cancel",
                headers={"Authorization": f"Bearer {user_token}"},
            )
            return resp.status_code

    with ThreadPoolExecutor(max_workers=2) as pool:
        statuses = list(pool.map(lambda _: _attempt_cancel(), range(2)))

    assert statuses.count(200) == 1
    assert statuses.count(409) == 1

    with TestClient(app) as check_client:
        final_event = check_client.get(
            f"/api/events/{event['id']}",
            headers={"Authorization": f"Bearer {user_token}"},
        ).json()
        assert final_event["seats_available"] == 10
