from datetime import timedelta

from fastapi.testclient import TestClient

from tests.conftest import TestClock


def test_admin_analytics_requires_admin_role(
    client: TestClient,
    user_headers: dict[str, str],
) -> None:
    assert client.get("/api/admin/analytics").status_code == 401
    forbidden = client.get("/api/admin/analytics", headers=user_headers)
    assert forbidden.status_code == 403
    assert forbidden.json()["error"]["code"] == "FORBIDDEN"


def test_admin_analytics_aggregates_confirmed_revenue_and_excludes_cancelled(
    client: TestClient,
    admin_headers: dict[str, str],
    user_headers: dict[str, str],
    test_clock: TestClock,
) -> None:
    e1 = client.post(
        "/api/events",
        json={
            "event_code": "EVT-ANA-1",
            "name": "Headline Concert",
            "venue": "Main Arena",
            "category": "concert",
            "starts_at": (test_clock.now() + timedelta(days=5)).isoformat(),
            "ticket_price": 50.0,
            "seats_available": 10,
        },
        headers=admin_headers,
    ).json()
    e2 = client.post(
        "/api/events",
        json={
            "event_code": "EVT-ANA-2",
            "name": "Community Meetup",
            "venue": "Side Hall",
            "category": "conference",
            "starts_at": (test_clock.now() + timedelta(days=10)).isoformat(),
            "ticket_price": 30.0,
            "seats_available": 5,
        },
        headers=admin_headers,
    ).json()

    # Book 4 tickets on e1 ($200), then change e1 ticket_price to $80 -> revenue must stay $200
    b_confirmed = client.post(
        f"/api/events/{e1['id']}/book",
        json={"tickets": 4},
        headers=user_headers,
    ).json()
    assert b_confirmed["total_price"] == "200.00"
    assert b_confirmed["unit_price"] == "50.00"

    # Book 2 tickets on e1 ($100) and cancel -> must NOT count toward revenue or tickets_sold
    b_cancelled = client.post(
        f"/api/events/{e1['id']}/book",
        json={"tickets": 2},
        headers=user_headers,
    ).json()
    client.post(f"/api/bookings/{b_cancelled['id']}/cancel", headers=user_headers)

    client.put(
        f"/api/events/{e1['id']}",
        json={
            "event_code": e1["event_code"],
            "name": e1["name"],
            "venue": e1["venue"],
            "category": e1["category"],
            "starts_at": e1["starts_at"],
            "ticket_price": 80.0,
        },
        headers=admin_headers,
    )

    resp = client.get("/api/admin/analytics", headers=admin_headers)
    assert resp.status_code == 200
    data = resp.json()

    assert data["total_events"] == 2
    assert data["upcoming_events"] == 2
    assert data["total_tickets_sold"] == 4
    assert data["total_revenue"] == "200.00"
    assert data["cancelled_bookings"] == 1

    assert len(data["events"]) == 2
    top = data["events"][0]
    assert top["event_id"] == e1["id"]
    assert top["event_code"] == "EVT-ANA-1"
    assert top["tickets_sold"] == 4
    assert top["seats_available"] == 6
    assert top["revenue"] == "200.00"
    assert top["occupancy_rate"] == 40.0

    second = data["events"][1]
    assert second["event_id"] == e2["id"]
    assert second["tickets_sold"] == 0
    assert second["revenue"] == "0.00"
    assert second["occupancy_rate"] == 0.0
