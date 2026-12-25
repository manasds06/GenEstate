"""
GenEstate — Dashboard Router

Provides aggregated stats for the logged-in user's dashboard.

Endpoints:
    GET /api/v1/dashboard/stats — return summary stats for the current user
"""

import logging

from fastapi import APIRouter, Depends
from sqlalchemy import select, func
from sqlalchemy.ext.asyncio import AsyncSession

from app.database import get_db
from app.dependencies import get_current_user
from app.models.user import User
from app.models.generation import Generation
from app.models.schemas.dashboard import RecentListing, DashboardStats

logger = logging.getLogger("genestate.routers.dashboard")

router = APIRouter(
    prefix="/api/v1/dashboard",
    tags=["Dashboard"],
)


# =============================================================================
# Endpoints
# =============================================================================

@router.get(
    "/stats",
    response_model=DashboardStats,
    summary="Get dashboard stats for the current user",
)
async def get_dashboard_stats(
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db, scope="function"),
):
    """Return aggregated stats and recent listings for the dashboard."""

    # Count total saved listings
    count_result = await db.execute(
        select(func.count(Generation.id)).where(Generation.user_id == user.id)
    )
    total_listings = count_result.scalar() or 0

    # Fetch 5 most recent listings (compact)
    recent_result = await db.execute(
        select(Generation)
        .where(Generation.user_id == user.id)
        .order_by(Generation.created_at.desc())
        .limit(5)
    )
    recent_rows = recent_result.scalars().all()

    recent_listings = [
        RecentListing(
            id=str(row.id),
            address=row.address,
            price=row.price,
            style=row.style,
            created_at=row.created_at,
        )
        for row in recent_rows
    ]

    # Credits used = initial_credits - current balance
    credits_used = max(0, user.initial_credits - user.credits)

    return DashboardStats(
        total_listings=total_listings,
        credits_remaining=user.credits,
        credits_used=credits_used,
        subscription_tier=user.subscription_tier,
        recent_listings=recent_listings,
    )
