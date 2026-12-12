from collections.abc import AsyncIterator, Generator
from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy.orm import Session

import app.models  # noqa: F401
from app.api.routers.admin import router as admin_router
from app.api.routers.auth import router as auth_router
from app.api.routers.bookings import router as bookings_router
from app.api.routers.events import router as events_router
from app.api.routers.health import router as health_router
from app.core.clock import SystemClock
from app.core.config import Settings, get_settings
from app.core.exceptions import register_exception_handlers
from app.db.base import Base
from app.db.session import (
    create_db_engine,
    create_session_factory,
    get_db,
    get_engine,
    get_session_factory,
)
from app.services.seed import (
    seed_admin_if_missing,
    seed_demo_user_if_missing,
    seed_sample_events_if_empty,
)


def create_app(
    *,
    settings: Settings | None = None,
    init_db_on_startup: bool = True,
) -> FastAPI:
    """Create and configure the FastAPI application instance."""
    active_settings = settings or get_settings()
    custom_engine = create_db_engine(active_settings.database_url) if settings is not None else None
    custom_session_factory = (
        create_session_factory(custom_engine) if custom_engine is not None else None
    )

    @asynccontextmanager
    async def lifespan(_app: FastAPI) -> AsyncIterator[None]:
        if init_db_on_startup:
            engine = custom_engine or get_engine()
            session_factory = custom_session_factory or get_session_factory()
            Base.metadata.create_all(bind=engine)
            clock = SystemClock()
            with session_factory() as session:
                seed_admin_if_missing(session, active_settings, clock)
                seed_demo_user_if_missing(session, active_settings, clock)
                seed_sample_events_if_empty(session, clock)
        try:
            yield
        finally:
            if custom_engine is not None:
                custom_engine.dispose()

    application = FastAPI(title="EventHub API", version="0.1.0", lifespan=lifespan)

    if settings is not None:
        application.dependency_overrides[get_settings] = lambda: active_settings
        if custom_session_factory is not None:

            def _get_custom_db() -> Generator[Session, None, None]:
                session = custom_session_factory()
                try:
                    yield session
                finally:
                    session.close()

            application.dependency_overrides[get_db] = _get_custom_db

    application.add_middleware(
        CORSMiddleware,
        allow_origins=active_settings.cors_origin_list,
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
    )

    register_exception_handlers(application)
    application.include_router(health_router)
    application.include_router(auth_router)
    application.include_router(events_router)
    application.include_router(bookings_router)
    application.include_router(admin_router)
    return application


app = create_app()
