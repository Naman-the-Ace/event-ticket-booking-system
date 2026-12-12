from functools import lru_cache

from pydantic import model_validator
from pydantic_settings import BaseSettings, SettingsConfigDict

DEFAULT_JWT_SECRET = "dev-insecure-secret-change-in-production-32chars"
MIN_JWT_SECRET_LENGTH = 32


class Settings(BaseSettings):
    """Application configuration loaded from environment variables or .env."""

    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
    )

    environment: str = "development"
    database_url: str = "sqlite:///./event_booking.db"
    jwt_secret: str = DEFAULT_JWT_SECRET
    jwt_algorithm: str = "HS256"
    jwt_expire_minutes: int = 60

    admin_email: str = "admin@eventhub.demo"
    admin_password: str = "Admin@123"
    admin_name: str = "EventHub Admin"

    demo_user_email: str = "user@eventhub.demo"
    demo_user_password: str = "User@123"
    demo_user_name: str = "Demo Attendee"

    cors_origins: str = "http://localhost:5173"

    @property
    def cors_origin_list(self) -> list[str]:
        """Return non-empty trimmed CORS origin URLs."""
        return [origin.strip() for origin in self.cors_origins.split(",") if origin.strip()]

    @model_validator(mode="after")
    def _enforce_secure_jwt_secret_in_production(self) -> "Settings":
        if self.environment == "production" and (
            self.jwt_secret == DEFAULT_JWT_SECRET or len(self.jwt_secret) < MIN_JWT_SECRET_LENGTH
        ):
            raise ValueError(
                "JWT_SECRET must be set to a strong random value "
                f"(at least {MIN_JWT_SECRET_LENGTH} chars) when ENVIRONMENT=production; "
                "the built-in development secret is not allowed"
            )
        return self


@lru_cache
def get_settings() -> Settings:
    """Return cached application settings instance."""
    return Settings()

