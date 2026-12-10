from fastapi import FastAPI

from app.api.routers.auth import router as auth_router
from app.api.routers.bookings import router as bookings_router
from app.api.routers.events import router as events_router
from app.api.routers.health import router as health_router
from app.core.exceptions import register_exception_handlers


def create_app() -> FastAPI:
    """Create and configure the FastAPI application instance."""
    application = FastAPI(title="EventHub API", version="0.1.0")
    register_exception_handlers(application)
    application.include_router(health_router)
    application.include_router(auth_router)
    application.include_router(events_router)
    application.include_router(bookings_router)
    return application


app = create_app()
