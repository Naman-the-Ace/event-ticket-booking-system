from datetime import UTC, datetime, timedelta

import pytest

from app.core.security import (
    TokenError,
    create_access_token,
    decode_access_token,
    hash_password,
    verify_password,
)


def test_password_hash_and_verify() -> None:
    hashed = hash_password("Secret@123")

    assert hashed != "Secret@123"
    assert verify_password("Secret@123", hashed) is True
    assert verify_password("WrongPassword", hashed) is False


def test_jwt_roundtrip_and_invalid_token() -> None:
    now = datetime(2026, 12, 11, 12, 0, 0, tzinfo=UTC)
    token = create_access_token(
        subject="42",
        role="admin",
        secret="test-secret-key-at-least-32-bytes-long",
        algorithm="HS256",
        expires_minutes=60,
        now=now,
    )

    payload = decode_access_token(
        token=token,
        secret="test-secret-key-at-least-32-bytes-long",
        algorithm="HS256",
        now=now + timedelta(minutes=10),
    )

    assert payload["sub"] == "42"
    assert payload["role"] == "admin"

    with pytest.raises(TokenError):
        decode_access_token(
            token=token,
            secret="wrong-secret-key-at-least-32-bytes-long",
            algorithm="HS256",
            now=now + timedelta(minutes=10),
        )


def test_jwt_expired_token_raises_token_error() -> None:
    now = datetime(2026, 12, 11, 12, 0, 0, tzinfo=UTC)
    token = create_access_token(
        subject="7",
        role="user",
        secret="test-secret-key-at-least-32-bytes-long",
        algorithm="HS256",
        expires_minutes=15,
        now=now,
    )

    with pytest.raises(TokenError):
        decode_access_token(
            token=token,
            secret="test-secret-key-at-least-32-bytes-long",
            algorithm="HS256",
            now=now + timedelta(minutes=16),
        )

