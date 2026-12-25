"""
GenEstate — Market Data Queries (Zero-LLM)

Reads pre-computed structured data from the knowledge_documents metadata
JSONB column. No LLM calls are made — these are pure DB queries with
sub-100ms target latency.
"""

import logging

from sqlalchemy import text
from sqlalchemy.ext.asyncio import AsyncSession

from app.config import get_settings

logger = logging.getLogger("genestate.market_queries")
settings = get_settings()


def _enabled(source: str) -> bool:
    """Rows from a source that was switched off must not be shown either."""
    return source in settings.MARKET_SOURCES


async def get_structured_boc_rates(db: AsyncSession) -> dict | None:
    """
    Read pre-computed BoC rates from the knowledge_documents metadata.

    Returns:
        Dict like {"five_year_fixed": 4.31, "overnight_rate": 2.25, "as_of": "2025-12-01"}
        or None if no rates have been ingested yet.
    """
    if not _enabled("bank_of_canada"):
        return None

    result = await db.execute(
        text("""
            SELECT metadata->'structured_rates' as rates
            FROM knowledge_documents
            WHERE metadata->>'source' = 'bank_of_canada'
              AND metadata->'structured_rates' IS NOT NULL
            ORDER BY (metadata->>'refresh_ts')::timestamptz DESC
            LIMIT 1
        """)
    )
    row = result.scalar()
    return row if row else None


async def get_structured_area_stats(db: AsyncSession, area: str) -> dict | None:
    """
    Read pre-computed TRREB area stats from knowledge_documents metadata.

    Args:
        area: City/region name (e.g., "Toronto", "Mississauga", "GTA")

    Returns:
        Dict like {"area": "Toronto", "overall": {...}, "by_type": [...]}
        or None if no data exists for this area.
    """
    if not _enabled("trreb"):
        return None

    # Try exact area match first
    result = await db.execute(
        text("""
            SELECT metadata->'structured_stats' as stats
            FROM knowledge_documents
            WHERE metadata->>'source' = 'trreb'
              AND metadata->'structured_stats' IS NOT NULL
              AND metadata->'structured_stats'->>'area' IS NOT NULL
              AND LOWER(metadata->>'area') = LOWER(:area)
            ORDER BY (metadata->>'refresh_ts')::timestamptz DESC
            LIMIT 1
        """),
        {"area": area},
    )
    row = result.scalar()
    if row:
        return row

    # Fallback: fuzzy match (area name contained in stored area)
    result = await db.execute(
        text("""
            SELECT metadata->'structured_stats' as stats
            FROM knowledge_documents
            WHERE metadata->>'source' = 'trreb'
              AND metadata->'structured_stats' IS NOT NULL
              AND metadata->'structured_stats'->>'area' IS NOT NULL
              AND LOWER(metadata->>'area') LIKE LOWER(:pattern)
            ORDER BY (metadata->>'refresh_ts')::timestamptz DESC
            LIMIT 1
        """),
        {"pattern": f"%{area}%"},
    )
    row = result.scalar()
    return row if row else None


async def get_available_areas(db: AsyncSession) -> list[str]:
    """
    List all areas that have stored TRREB structured stats.

    Returns:
        Sorted list of area names (e.g., ["GTA", "Mississauga", "Toronto"]).
    """
    if not _enabled("trreb"):
        return []

    result = await db.execute(
        text("""
            SELECT DISTINCT metadata->>'area' as area
            FROM knowledge_documents
            WHERE metadata->>'source' = 'trreb'
              AND metadata->'structured_stats' IS NOT NULL
              AND metadata->'structured_stats'->>'area' IS NOT NULL
            ORDER BY area
        """)
    )
    return [row[0] for row in result.fetchall() if row[0]]


async def get_structured_crea_stats(db: AsyncSession) -> dict | None:
    """
    Read pre-computed CREA national stats from knowledge_documents metadata.

    Returns:
        Dict like {"avg_price": 652941, "sales_mom_pct": -5.8, ...}
        or None if no CREA data has been ingested yet.
    """
    if not _enabled("crea"):
        return None

    result = await db.execute(
        text("""
            SELECT metadata->'structured_national' as stats
            FROM knowledge_documents
            WHERE metadata->>'source' = 'crea'
              AND metadata->'structured_national' IS NOT NULL
            ORDER BY (metadata->>'refresh_ts')::timestamptz DESC
            LIMIT 1
        """)
    )
    row = result.scalar()
    return row if row else None
