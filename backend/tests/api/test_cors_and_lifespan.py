from fastapi.testclient import TestClient

from app.core.config import Settings
from app.main import create_app


def test_cors_headers_allow_configured_origin(test_settings: Settings) -> None:
    app = create_app(settings=test_settings, init_db_on_startup=False)
    with TestClient(app) as client:
        resp = client.options(
            "/api/health",
            headers={
                "Origin": "http://localhost:5173",
                "Access-Control-Request-Method": "GET",
            },
        )
        assert resp.status_code == 200
        assert resp.headers.get("access-control-allow-origin") == "http://localhost:5173"


def test_app_lifespan_initializes_db_and_seeds_admin_and_events(
    test_settings: Settings,
) -> None:
    app = create_app(settings=test_settings, init_db_on_startup=True)
    with TestClient(app) as client:
        login_resp = client.post(
            "/api/auth/login",
            json={
                "email": test_settings.admin_email,
                "password": test_settings.admin_password,
            },
        )
        assert login_resp.status_code == 200
        token = login_resp.json()["access_token"]
        assert login_resp.json()["user"]["role"] == "admin"

        events_resp = client.get(
            "/api/events",
            headers={"Authorization": f"Bearer {token}"},
        )
        assert events_resp.status_code == 200
        assert len(events_resp.json()) >= 4

        demo_login = client.post(
            "/api/auth/login",
            json={
                "email": test_settings.demo_user_email,
                "password": test_settings.demo_user_password,
            },
        )
        assert demo_login.status_code == 200
        assert demo_login.json()["user"]["role"] == "user"
