from app.core.clock import Clock
from app.core.config import Settings
from app.core.exceptions import AppError
from app.core.security import (
    TokenError,
    create_access_token,
    decode_access_token,
    hash_password,
    verify_password,
)
from app.models.user import User
from app.repositories.user_repository import UserRepository
from app.schemas.auth import AuthResponse, LoginRequest, RegisterRequest, UserResponse


class AuthService:
    """Business rules for user registration, authentication, and token resolution."""

    def __init__(self, repo: UserRepository, settings: Settings, clock: Clock) -> None:
        self._repo = repo
        self._settings = settings
        self._clock = clock

    def register(self, payload: RegisterRequest) -> AuthResponse:
        normalized_email = str(payload.email).strip().lower()
        if self._repo.get_by_email(normalized_email) is not None:
            raise AppError(
                status_code=409,
                code="EMAIL_ALREADY_REGISTERED",
                message="An account with this email already exists",
                details=[{"field": "email", "reason": "already_exists"}],
            )

        user = self._repo.create(
            name=payload.name,
            email=normalized_email,
            password_hash=hash_password(payload.password),
            role="user",
            created_at=self._clock.now(),
        )
        return self._build_auth_response(user)

    def login(self, payload: LoginRequest) -> AuthResponse:
        normalized_email = str(payload.email).strip().lower()
        user = self._repo.get_by_email(normalized_email)
        if user is None or not verify_password(payload.password, user.password_hash):
            raise AppError(
                status_code=401,
                code="INVALID_CREDENTIALS",
                message="Invalid email or password",
            )
        return self._build_auth_response(user)

    def get_user_from_token(self, token: str) -> User:
        try:
            payload = decode_access_token(
                token=token,
                secret=self._settings.jwt_secret,
                algorithm=self._settings.jwt_algorithm,
                now=self._clock.now(),
            )
        except TokenError as exc:
            raise AppError(
                status_code=401,
                code="UNAUTHORIZED",
                message=str(exc),
            ) from exc

        try:
            user_id = int(payload["sub"])
        except (TypeError, ValueError) as exc:
            raise AppError(
                status_code=401,
                code="UNAUTHORIZED",
                message="Invalid token subject",
            ) from exc

        user = self._repo.get_by_id(user_id)
        if user is None:
            raise AppError(
                status_code=401,
                code="UNAUTHORIZED",
                message="Authenticated user no longer exists",
            )
        return user

    def _build_auth_response(self, user: User) -> AuthResponse:
        token = create_access_token(
            subject=str(user.id),
            role=user.role,
            secret=self._settings.jwt_secret,
            algorithm=self._settings.jwt_algorithm,
            expires_minutes=self._settings.jwt_expire_minutes,
            now=self._clock.now(),
        )
        return AuthResponse(
            access_token=token,
            user=UserResponse.model_validate(user),
        )
