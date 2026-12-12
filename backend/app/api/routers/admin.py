from fastapi import APIRouter, Depends

from app.api.dependencies import get_analytics_service, require_admin
from app.models.user import User
from app.schemas.analytics import AdminAnalyticsResponse
from app.services.analytics_service import AnalyticsService

router = APIRouter(prefix="/api/admin", tags=["admin"])


@router.get("/analytics", response_model=AdminAnalyticsResponse)
def read_admin_analytics(
    _admin: User = Depends(require_admin),
    analytics_service: AnalyticsService = Depends(get_analytics_service),
) -> AdminAnalyticsResponse:
    """Return confirmed revenue, ticket sales, and per-event occupancy metrics (Admin only)."""
    return analytics_service.get_admin_analytics()
