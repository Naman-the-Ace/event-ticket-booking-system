from datetime import timedelta

from fastapi.testclient import TestClient

from tests.conftest import TestClock


def _event_payload(
    test_clock: TestClock,
    *,
    event_code: str = "EVT-101",
    name: str = "Indie Rock Night",
    venue: str = "Blue Note Arena",
    category: str = "concert",
    days_ahead: int = 5,
    ticket_price: float = 49.50,
    seats_available: int = 100,
) -> dict[str, object]:
    starts_at = (test_clock.now() + timedelta(days=days_ahead)).isoformat()
    return {
        "event_code": event_code,
        "name": name,
        "venue": venue,
        "category": category,
        "starts_at": starts_at,
        "ticket_price": ticket_price,
        "seats_available": seats_available,
    }


def test_events_endpoints_require_authentication(client: TestClient) -> None:
    assert client.get("/api/events").status_code == 401
    assert client.get("/api/events/search").status_code == 401
    assert client.get("/api/events/1").status_code == 401
    assert client.post("/api/events", json={}).status_code == 401
    assert client.put("/api/events/1", json={}).status_code == 401
    assert client.delete("/api/events/1").status_code == 401


def test_create_event_admin_only_and_unique_code(
    client: TestClient,
    admin_headers: dict[str, str],
    user_headers: dict[str, str],
    test_clock: TestClock,
) -> None:
    payload = _event_payload(test_clock)

    forbidden = client.post("/api/events", json=payload, headers=user_headers)
    assert forbidden.status_code == 403
    assert forbidden.json()["error"]["code"] == "FORBIDDEN"

    created = client.post("/api/events", json=payload, headers=admin_headers)
    assert created.status_code == 201
    data = created.json()
    assert data["event_code"] == "EVT-101"
    assert data["name"] == "Indie Rock Night"
    assert data["venue"] == "Blue Note Arena"
    assert data["category"] == "concert"
    assert data["ticket_price"] == 49.5
    assert data["seats_available"] == 100

    duplicate = client.post("/api/events", json=payload, headers=admin_headers)
    assert duplicate.status_code == 409
    assert duplicate.json()["error"]["code"] == "EVENT_CODE_EXISTS"


def test_event_rejects_non_strict_or_negative_seats_available(
    client: TestClient,
    admin_headers: dict[str, str],
    test_clock: TestClock,
) -> None:
    for invalid_seats in ["10", True, 1.5, -1]:
        payload = _event_payload(test_clock, event_code=f"EVT-BAD-{invalid_seats}")
        payload["seats_available"] = invalid_seats
        resp = client.post("/api/events", json=payload, headers=admin_headers)
        assert resp.status_code == 422
        assert resp.json()["error"]["code"] == "VALIDATION_ERROR"


def test_list_events_returns_only_upcoming_ordered_by_starts_at(
    client: TestClient,
    admin_headers: dict[str, str],
    user_headers: dict[str, str],
    test_clock: TestClock,
) -> None:
    client.post(
        "/api/events",
        json=_event_payload(test_clock, event_code="EVT-PAST", name="Past Show", days_ahead=-1),
        headers=admin_headers,
    )
    client.post(
        "/api/events",
        json=_event_payload(test_clock, event_code="EVT-LATER", name="Later Show", days_ahead=10),
        headers=admin_headers,
    )
    client.post(
        "/api/events",
        json=_event_payload(test_clock, event_code="EVT-SOON", name="Soon Show", days_ahead=2),
        headers=admin_headers,
    )

    resp = client.get("/api/events", headers=user_headers)
    assert resp.status_code == 200
    events = resp.json()
    assert [e["event_code"] for e in events] == ["EVT-SOON", "EVT-LATER"]


def test_search_route_precedence_and_filters(
    client: TestClient,
    admin_headers: dict[str, str],
    user_headers: dict[str, str],
    test_clock: TestClock,
) -> None:
    client.post(
        "/api/events",
        json=_event_payload(
            test_clock,
            event_code="EVT-1",
            name="Jazz Marathon",
            venue="Grand Hall",
            category="concert",
            days_ahead=3,
            ticket_price=35.0,
        ),
        headers=admin_headers,
    )
    client.post(
        "/api/events",
        json=_event_payload(
            test_clock,
            event_code="EVT-2",
            name="PyCon Summit",
            venue="Tech Center",
            category="conference",
            days_ahead=7,
            ticket_price=150.0,
        ),
        headers=admin_headers,
    )
    client.post(
        "/api/events",
        json=_event_payload(
            test_clock,
            event_code="EVT-3",
            name="City Derby",
            venue="National Stadium",
            category="sports",
            days_ahead=12,
            ticket_price=80.0,
        ),
        headers=admin_headers,
    )

    by_name = client.get("/api/events/search", params={"name": "jazz"}, headers=user_headers)
    assert by_name.status_code == 200
    assert [e["event_code"] for e in by_name.json()] == ["EVT-1"]

    by_venue = client.get("/api/events/search", params={"venue": "Tech"}, headers=user_headers)
    assert by_venue.status_code == 200
    assert [e["event_code"] for e in by_venue.json()] == ["EVT-2"]

    by_category = client.get(
        "/api/events/search", params={"category": "SPORTS"}, headers=user_headers
    )
    assert by_category.status_code == 200
    assert [e["event_code"] for e in by_category.json()] == ["EVT-3"]

    by_price = client.get(
        "/api/events/search",
        params={"min_price": 40, "max_price": 100},
        headers=user_headers,
    )
    assert by_price.status_code == 200
    assert [e["event_code"] for e in by_price.json()] == ["EVT-3"]

    date_from = (test_clock.now() + timedelta(days=5)).date().isoformat()
    date_to = (test_clock.now() + timedelta(days=9)).date().isoformat()
    by_date = client.get(
        "/api/events/search",
        params={"date_from": date_from, "date_to": date_to},
        headers=user_headers,
    )
    assert by_date.status_code == 200
    assert [e["event_code"] for e in by_date.json()] == ["EVT-2"]


def test_get_update_delete_event_flow(
    client: TestClient,
    admin_headers: dict[str, str],
    user_headers: dict[str, str],
    test_clock: TestClock,
) -> None:
    e1 = client.post(
        "/api/events",
        json=_event_payload(test_clock, event_code="EVT-A", name="Alpha"),
        headers=admin_headers,
    ).json()
    e2 = client.post(
        "/api/events",
        json=_event_payload(test_clock, event_code="EVT-B", name="Beta"),
        headers=admin_headers,
    ).json()

    detail = client.get(f"/api/events/{e1['id']}", headers=user_headers)
    assert detail.status_code == 200
    assert detail.json()["event_code"] == "EVT-A"

    assert client.get("/api/events/99999", headers=user_headers).status_code == 404

    update_payload = _event_payload(
        test_clock, event_code="EVT-A", name="Alpha Updated", ticket_price=65.0
    )
    forbidden_update = client.put(
        f"/api/events/{e1['id']}", json=update_payload, headers=user_headers
    )
    assert forbidden_update.status_code == 403

    updated = client.put(
        f"/api/events/{e1['id']}", json=update_payload, headers=admin_headers
    )
    assert updated.status_code == 200
    assert updated.json()["name"] == "Alpha Updated"
    assert updated.json()["ticket_price"] == 65.0

    # Updating e1 to use e2's event_code must fail with 409
    dup_update = _event_payload(test_clock, event_code="EVT-B", name="Conflict")
    conflict = client.put(
        f"/api/events/{e1['id']}", json=dup_update, headers=admin_headers
    )
    assert conflict.status_code == 409
    assert conflict.json()["error"]["code"] == "EVENT_CODE_EXISTS"

    assert client.delete(f"/api/events/{e2['id']}", headers=user_headers).status_code == 403
    deleted = client.delete(f"/api/events/{e2['id']}", headers=admin_headers)
    assert deleted.status_code == 200
    assert client.get(f"/api/events/{e2['id']}", headers=user_headers).status_code == 404


def test_search_and_list_support_available_only_and_sorting(
    client: TestClient,
    admin_headers: dict[str, str],
    user_headers: dict[str, str],
    test_clock: TestClock,
) -> None:
    client.post(
        "/api/events",
        json=_event_payload(
            test_clock,
            event_code="EVT-S1",
            name="Sold Out Show",
            days_ahead=2,
            ticket_price=120.0,
            seats_available=0,
        ),
        headers=admin_headers,
    )
    client.post(
        "/api/events",
        json=_event_payload(
            test_clock,
            event_code="EVT-S2",
            name="Budget Talk",
            days_ahead=8,
            ticket_price=40.0,
            seats_available=15,
        ),
        headers=admin_headers,
    )
    client.post(
        "/api/events",
        json=_event_payload(
            test_clock,
            event_code="EVT-S3",
            name="Mid Tier Match",
            days_ahead=5,
            ticket_price=80.0,
            seats_available=50,
        ),
        headers=admin_headers,
    )

    avail = client.get(
        "/api/events/search",
        params={"available_only": True},
        headers=user_headers,
    )
    assert avail.status_code == 200
    assert [e["event_code"] for e in avail.json()] == ["EVT-S3", "EVT-S2"]

    price_asc = client.get(
        "/api/events/search",
        params={"sort_by": "price_asc"},
        headers=user_headers,
    )
    assert price_asc.status_code == 200
    assert [e["event_code"] for e in price_asc.json()] == ["EVT-S2", "EVT-S3", "EVT-S1"]

    price_desc = client.get(
        "/api/events/search",
        params={"sort_by": "price_desc"},
        headers=user_headers,
    )
    assert price_desc.status_code == 200
    assert [e["event_code"] for e in price_desc.json()] == ["EVT-S1", "EVT-S3", "EVT-S2"]

    seats_desc = client.get(
        "/api/events/search",
        params={"sort_by": "seats_desc"},
        headers=user_headers,
    )
    assert seats_desc.status_code == 200
    assert [e["event_code"] for e in seats_desc.json()] == ["EVT-S3", "EVT-S2", "EVT-S1"]

    list_filtered = client.get(
        "/api/events",
        params={"available_only": True, "sort_by": "price_asc"},
        headers=user_headers,
    )
    assert list_filtered.status_code == 200
    assert [e["event_code"] for e in list_filtered.json()] == ["EVT-S2", "EVT-S3"]

    bad_sort = client.get(
        "/api/events/search",
        params={"sort_by": "invalid_sort"},
        headers=user_headers,
    )
    assert bad_sort.status_code == 422
