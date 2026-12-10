from fastapi import FastAPI

from app.api.routers.health import router as health_router


def create_app() -> FastAPI:
    """Create and configure the FastAPI application instance."""
    application = FastAPI(title="EventHub API", version="0.1.0")
    application.include_router(health_router)
    return application


app = create_app()
