"""
GenEstate — Market Data Admin Router

Endpoints for managing real-time market data:
    POST /api/market/refresh  — Force a market data refresh
    GET  /api/market/status   — View data freshness per source
"""

import logging

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.database import get_db
from app.services.market_data import refresh_market_data, get_market_status

logger = logging.getLogger("genestate.market_router")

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
