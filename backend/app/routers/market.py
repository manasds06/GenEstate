"""
GenEstate — Market Data Router

Admin endpoints (no auth required):
    POST /api/market/refresh  — Force a market data refresh
    GET  /api/market/status   — View data freshness per source

User-facing endpoints:
    GET  /api/v1/market/insights?area={city} — Structured rates + area stats
    GET  /api/v1/market/areas                — Available TRREB areas
"""

import logging
from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.database import get_db
from app.services.market_data import (
    refresh_market_data,
    get_market_status,
    get_structured_boc_rates,
    get_structured_area_stats,
    get_available_areas,
    get_structured_crea_stats,
)

logger = logging.getLogger("genestate.market_router")

# ─── Admin Router (/api/market) ─────────────────────────────────────────────

router = APIRouter(
    prefix="/api/market",
    tags=["Market Data"],
)


@router.post(
    "/refresh",
    status_code=status.HTTP_200_OK,
    summary="Force Market Data Refresh",
    description="Triggers an immediate refresh of all market data sources.",
)
async def force_refresh(db: AsyncSession = Depends(get_db)):
    """
    Force-refresh all market data sources, ignoring TTL.

    This bypasses the per-source TTL check and re-fetches everything.
    Use sparingly — it calls external APIs and the embedding model.
    """
    try:
        # Temporarily set TTLs to 0 to force refresh
        from app.config import get_settings
        settings = get_settings()
        original_boc = settings.BOC_REFRESH_HOURS
        original_market = settings.MARKET_DATA_REFRESH_HOURS

        settings.BOC_REFRESH_HOURS = 0
        settings.MARKET_DATA_REFRESH_HOURS = 0

        result = await refresh_market_data(db)

        # Restore TTLs
        settings.BOC_REFRESH_HOURS = original_boc
        settings.MARKET_DATA_REFRESH_HOURS = original_market

        return {"message": "Market data refresh complete", "results": result}

    except Exception as e:
        logger.error(f"❌ Force refresh failed: {e}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Market data refresh failed: {str(e)}",
        )


@router.get(
    "/status",
    status_code=status.HTTP_200_OK,
    summary="Market Data Status",
    description="Returns the freshness and chunk counts for each data source.",
)
async def market_status(db: AsyncSession = Depends(get_db)):
    """
    View the current status of all market data sources.

    Returns:
        Per-source last refresh time, chunk count, and staleness flag.
    """
    try:
        status_data = await get_market_status(db)
        return {"status": "ok", "sources": status_data}

    except Exception as e:
        logger.error(f"❌ Market status check failed: {e}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Failed to get market status: {str(e)}",
        )


@router.post(
    "/seed-trreb",
    status_code=status.HTTP_200_OK,
    summary="Seed TRREB Sample Data",
    description="Seeds realistic GTA market data for demo/development.",
)
async def seed_trreb(db: AsyncSession = Depends(get_db)):
    """Populate TRREB area stats with realistic sample data."""
    try:
        from app.scripts.seed_trreb import seed_trreb_data
        result = await seed_trreb_data(db)
        return {"message": "TRREB sample data seeded", **result}
    except Exception as e:
        logger.error(f"❌ TRREB seed failed: {e}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Seed failed: {str(e)}",
        )


# ─── User-Facing Router (/api/v1/market) ────────────────────────────────────

user_router = APIRouter(
    prefix="/api/v1/market",
    tags=["Market Intelligence"],
)


@user_router.get(
    "/insights",
    status_code=status.HTTP_200_OK,
    summary="Market Insights",
    description=(
        "Returns structured BoC rates and TRREB area stats. "
        "All data is pre-computed at ingestion time — zero LLM calls, sub-100ms."
    ),
)
async def market_insights(
    area: Optional[str] = Query(
        default=None,
        description="City or region name (e.g., 'Toronto', 'Mississauga', 'GTA')",
    ),
    db: AsyncSession = Depends(get_db),
):
    """
    Blazing-fast market insights endpoint.

    Reads pre-computed structured data from the metadata JSONB column.
    No LLM calls are made. Target latency: < 100ms.

    Query Params:
        area: Optional city name. If provided, includes TRREB area stats.

    Returns:
        { rates: {...}, area_stats: {...} | null, available_areas: [...] }
    """
    try:
        rates = await get_structured_boc_rates(db)
        national = await get_structured_crea_stats(db)
        area_stats = None
        available = await get_available_areas(db)

        if area:
            area_stats = await get_structured_area_stats(db, area)

        return {
            "rates": rates,
            "national_stats": national,
            "area_stats": area_stats,
            "available_areas": available,
        }

    except Exception as e:
        logger.error(f"❌ Market insights query failed: {e}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Failed to load market insights: {str(e)}",
        )


@user_router.get(
    "/areas",
    status_code=status.HTTP_200_OK,
    summary="Available Market Areas",
    description="Lists all GTA areas with stored TRREB data.",
)
async def list_areas(db: AsyncSession = Depends(get_db)):
    """
    Returns sorted list of area names that have TRREB structured stats.
    """
    try:
        areas = await get_available_areas(db)
        return {"areas": areas}

    except Exception as e:
        logger.error(f"❌ Area list query failed: {e}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Failed to list areas: {str(e)}",
        )

