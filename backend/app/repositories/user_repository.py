from datetime import datetime

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models.user import User


class UserRepository:
    """Data-access layer for User entities."""

    def __init__(self, session: Session) -> None:
        self._session = session

    def get_by_email(self, email: str) -> User | None:
        normalized = email.strip().lower()
        stmt = select(User).where(User.email == normalized)
        return self._session.scalar(stmt)

    def get_by_id(self, user_id: int) -> User | None:
        return self._session.get(User, user_id)

    def create(
        self,
        *,
        name: str,
        email: str,
        password_hash: str,
        role: str,
        created_at: datetime,
    ) -> User:
        user = User(
            name=name.strip(),
            email=email.strip().lower(),
            password_hash=password_hash,
            role=role,
            created_at=created_at,
        )
        self._session.add(user)
        self._session.commit()
        self._session.refresh(user)
        return user
