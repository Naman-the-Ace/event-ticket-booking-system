from fastapi.testclient import TestClient

from tests.conftest import TestClock


def test_register_creates_user_and_returns_token(client: TestClient) -> None:
    response = client.post(
        "/api/auth/register",
        json={
            "name": "Alice Johnson",
            "email": "Alice@Example.com",
            "password": "Password@123",
            "role": "admin",
        },
    )

    assert response.status_code == 201
    body = response.json()
    assert body["token_type"] == "bearer"
    assert isinstance(body["access_token"], str) and len(body["access_token"]) > 10
    assert body["user"]["name"] == "Alice Johnson"
    assert body["user"]["email"] == "alice@example.com"
    assert body["user"]["role"] == "user"
    assert "password_hash" not in body["user"]
    assert "password" not in body["user"]


def test_register_duplicate_email_returns_409(client: TestClient) -> None:
    payload = {
        "name": "Alice",
        "email": "alice@example.com",
        "password": "Password@123",
    }
    first = client.post("/api/auth/register", json=payload)
    assert first.status_code == 201

    duplicate = client.post(
        "/api/auth/register",
        json={
            "name": "Alice Two",
            "email": "ALICE@example.com",
            "password": "Password@456",
        },
    )
    assert duplicate.status_code == 409
    err = duplicate.json()["error"]
    assert err["code"] == "EMAIL_ALREADY_REGISTERED"
    assert isinstance(err["message"], str)
    assert isinstance(err["details"], list)


def test_register_invalid_payload_returns_422(client: TestClient) -> None:
    response = client.post(
        "/api/auth/register",
        json={"name": "", "email": "not-an-email", "password": "123"},
    )
    assert response.status_code == 422
    assert response.json()["error"]["code"] == "VALIDATION_ERROR"


def test_login_succeeds_and_rejects_bad_credentials(client: TestClient) -> None:
    client.post(
        "/api/auth/register",
        json={
            "name": "Bob",
            "email": "bob@example.com",
            "password": "Password@123",
        },
    )

    ok_resp = client.post(
        "/api/auth/login",
        json={"email": "BOB@example.com", "password": "Password@123"},
    )
    assert ok_resp.status_code == 200
    ok_body = ok_resp.json()
    assert ok_body["token_type"] == "bearer"
    assert ok_body["user"]["email"] == "bob@example.com"

    bad_pw = client.post(
        "/api/auth/login",
        json={"email": "bob@example.com", "password": "WrongPassword"},
    )
    assert bad_pw.status_code == 401
    assert bad_pw.json()["error"]["code"] == "INVALID_CREDENTIALS"

    unknown_email = client.post(
        "/api/auth/login",
        json={"email": "nobody@example.com", "password": "Password@123"},
    )
    assert unknown_email.status_code == 401
    assert unknown_email.json()["error"]["code"] == "INVALID_CREDENTIALS"


def test_auth_me_requires_valid_non_expired_token(
    client: TestClient,
    test_clock: TestClock,
) -> None:
    unauth = client.get("/api/auth/me")
    assert unauth.status_code == 401
    assert unauth.json()["error"]["code"] == "UNAUTHORIZED"

    bad_token = client.get(
        "/api/auth/me",
        headers={"Authorization": "Bearer invalid.jwt.token"},
    )
    assert bad_token.status_code == 401

    reg = client.post(
        "/api/auth/register",
        json={
            "name": "Charlie",
            "email": "charlie@example.com",
            "password": "Password@123",
        },
    )
    token = reg.json()["access_token"]

    me_ok = client.get("/api/auth/me", headers={"Authorization": f"Bearer {token}"})
    assert me_ok.status_code == 200
    assert me_ok.json()["email"] == "charlie@example.com"

    test_clock.advance(minutes=61)
    me_expired = client.get("/api/auth/me", headers={"Authorization": f"Bearer {token}"})
    assert me_expired.status_code == 401
