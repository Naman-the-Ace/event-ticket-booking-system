from datetime import UTC, datetime, timedelta
from typing import Any

import bcrypt
import jwt


class TokenError(Exception):
    """Raised when a JWT cannot be decoded or fails validation."""


def hash_password(plain_password: str) -> str:
    """Hash a plaintext password using bcrypt."""
    salt = bcrypt.gensalt()
    hashed = bcrypt.hashpw(plain_password.encode("utf-8"), salt)
    return hashed.decode("utf-8")


def verify_password(plain_password: str, password_hash: str) -> bool:
    """Verify a plaintext password against a stored bcrypt hash."""
    return bcrypt.checkpw(plain_password.encode("utf-8"), password_hash.encode("utf-8"))


def create_access_token(
    *,
    subject: str,
    role: str,
    secret: str,
    algorithm: str = "HS256",
    expires_minutes: int = 60,
    now: datetime | None = None,
) -> str:
    """Create a signed HS256 JWT access token."""
    issued_at = now if now is not None else datetime.now(UTC)
    expires_at = issued_at + timedelta(minutes=expires_minutes)
    payload: dict[str, Any] = {
        "sub": subject,
        "role": role,
        "iat": int(issued_at.timestamp()),
        "exp": int(expires_at.timestamp()),
    }
    return jwt.encode(payload, secret, algorithm=algorithm)


def decode_access_token(
    *,
    token: str,
    secret: str,
    algorithm: str = "HS256",
    now: datetime | None = None,
) -> dict[str, Any]:
    """Decode and validate a JWT access token, checking expiration against `now`."""
    try:
        payload = jwt.decode(
            token,
            secret,
            algorithms=[algorithm],
            options={"verify_exp": False, "verify_iat": False},
        )
    except jwt.PyJWTError as exc:
        raise TokenError("Invalid authentication token") from exc

    exp = payload.get("exp")
    if exp is None or not isinstance(exp, (int, float)):
        raise TokenError("Token missing expiration")

    check_time = now if now is not None else datetime.now(UTC)
    if check_time.timestamp() >= float(exp):
        raise TokenError("Authentication token has expired")

    iat = payload.get("iat")
    if iat is not None and isinstance(iat, (int, float)) and float(iat) > check_time.timestamp():
        raise TokenError("Authentication token is not yet valid")

    if "sub" not in payload or "role" not in payload:
        raise TokenError("Token missing required claims")

    return payload

