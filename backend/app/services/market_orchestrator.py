"""
GenEstate — Market Data Orchestrator

Coordinates market data refresh across all sources with per-source TTL.
Also provides data freshness status queries.

This module imports the individual scrapers and manages the lifecycle:
    1. Check per-source TTL via metadata timestamps
    2. Fetch fresh data from stale sources
    3. Delete stale chunks and ingest new ones
    4. Report status
"""

import logging
from datetime import datetime, timezone, timedelta

from sqlalchemy import text
from sqlalchemy.ext.asyncio import AsyncSession

from app.config import get_settings
from app.models.knowledge import DocType
from app.services.knowledge_base import ingest_text

# Import individual scrapers
from app.services.scrapers.boc import fetch_boc_rates
from app.services.scrapers.crea import fetch_crea_stats
from app.services.scrapers.trreb import fetch_trreb_data

logger = logging.getLogger("genestate.market_orchestrator")
settings = get_settings()


# =============================================================================
# INTERNAL HELPERS
# =============================================================================

async def _get_last_refresh(db: AsyncSession, source: str) -> datetime | None:
    """Check when a source was last refreshed by querying metadata."""
    result = await db.execute(
        text("""
            SELECT MAX((metadata->>'refresh_ts')::timestamptz)
            FROM knowledge_documents
            WHERE metadata->>'source' = :source
        """),
        {"source": source},
    )
    row = result.scalar()
    return row


async def _delete_stale_source(db: AsyncSession, source: str) -> int:
    """Delete all chunks from a specific source."""
    result = await db.execute(
        text("""
            DELETE FROM knowledge_documents
            WHERE metadata->>'source' = :source
        """),
        {"source": source},
    )
    count = result.rowcount
    if count:
        logger.info(f"🗑️ Deleted {count} stale chunks from source '{source}'")
    return count


# =============================================================================
# MAIN ORCHESTRATOR
# =============================================================================

async def refresh_market_data(db: AsyncSession, *, force: bool = False) -> dict:
    """
    Orchestrate market data refresh with per-source TTL.

    - Bank of Canada: refreshed if older than BOC_REFRESH_HOURS
    - CREA / TRREB: refreshed if older than MARKET_DATA_REFRESH_HOURS
    - Sources missing from MARKET_SOURCES are skipped (docs/DATA_SOURCES.md)

    Args:
        db:    Async database session.
        force: If True, bypass TTL checks and re-fetch all sources.

    Returns:
        Dict with per-source refresh results.
    """
    results = {"boc": None, "crea": None, "trreb": None}
    now = datetime.now(timezone.utc)
    refresh_ts = now.isoformat()

    # --- Bank of Canada ---
    boc_last = await _get_last_refresh(db, "bank_of_canada")
    boc_ttl = timedelta(hours=settings.BOC_REFRESH_HOURS)

    if "bank_of_canada" not in settings.MARKET_SOURCES:
        results["boc"] = {"status": "disabled"}
    elif force or boc_last is None or (now - boc_last) > boc_ttl:
        logger.info("🏦 Refreshing Bank of Canada rates...")
        boc_result = await fetch_boc_rates()
        if boc_result:
            boc_text, structured_rates = boc_result
            await _delete_stale_source(db, "bank_of_canada")
            ids = await ingest_text(
                db=db,
                content=boc_text,
                doc_type=DocType.MARKET_TRENDS,
                metadata={
                    "source": "bank_of_canada",
                    "data_type": "mortgage_rates",
                    "area": "Canada",
                    "refresh_ts": refresh_ts,
                    "structured_rates": structured_rates,
                },
            )
            results["boc"] = {"chunks": len(ids), "status": "refreshed"}
        else:
            results["boc"] = {"status": "fetch_failed"}
    else:
        results["boc"] = {"status": "fresh", "age_hours": round((now - boc_last).total_seconds() / 3600, 1)}

    # --- CREA ---
    market_ttl = timedelta(hours=settings.MARKET_DATA_REFRESH_HOURS)
    crea_last = await _get_last_refresh(db, "crea")

    if "crea" not in settings.MARKET_SOURCES:
        results["crea"] = {"status": "disabled"}
    elif force or crea_last is None or (now - crea_last) > market_ttl:
        logger.info("📊 Refreshing CREA stats...")
        crea_result = await fetch_crea_stats()
        if crea_result:
            crea_text, structured_national = crea_result
            await _delete_stale_source(db, "crea")
            ids = await ingest_text(
                db=db,
                content=crea_text,
                doc_type=DocType.MARKET_REPORT,
                metadata={
                    "source": "crea",
                    "data_type": "national_stats",
                    "area": "Canada",
                    "refresh_ts": refresh_ts,
                    "structured_national": structured_national,
                },
            )
            results["crea"] = {"chunks": len(ids), "status": "refreshed"}
        else:
            results["crea"] = {"status": "fetch_failed"}
    else:
        results["crea"] = {"status": "fresh", "age_hours": round((now - crea_last).total_seconds() / 3600, 1)}

    # --- TRREB ---
    trreb_last = await _get_last_refresh(db, "trreb")

    if "trreb" not in settings.MARKET_SOURCES:
        results["trreb"] = {"status": "disabled"}
    elif force or trreb_last is None or (now - trreb_last) > market_ttl:
        logger.info("🏘️ Refreshing TRREB data...")
        trreb_areas = await fetch_trreb_data()
        if trreb_areas:
            await _delete_stale_source(db, "trreb")
            total_chunks = 0
            for area_data in trreb_areas:
                area_name = area_data.get("area", "GTA")
                structured = area_data.get("structured_stats", {})
                ids = await ingest_text(
                    db=db,
                    content=area_data["content"],
                    doc_type=DocType.MARKET_REPORT,
                    metadata={
                        "source": "trreb",
                        "data_type": "area_stats",
                        "area": area_name,
                        "refresh_ts": refresh_ts,
                        "structured_stats": structured,
                    },
                )
                total_chunks += len(ids)
            results["trreb"] = {"chunks": total_chunks, "areas": len(trreb_areas), "status": "refreshed"}
        else:
            results["trreb"] = {"status": "fetch_failed"}
    else:
        results["trreb"] = {"status": "fresh", "age_hours": round((now - trreb_last).total_seconds() / 3600, 1)}

    await db.commit()
    logger.info(f"📈 Market data refresh complete: {results}")
    return results


async def get_market_status(db: AsyncSession) -> dict:
    """Return last refresh time and chunk counts per source."""
    sources = ["bank_of_canada", "crea", "trreb"]
    status = {}

    for source in sources:
        last = await _get_last_refresh(db, source)
        count_result = await db.execute(
            text("""
                SELECT COUNT(*) FROM knowledge_documents
                WHERE metadata->>'source' = :source
            """),
            {"source": source},
        )
        count = count_result.scalar() or 0

        status[source] = {
            "enabled": source in settings.MARKET_SOURCES,
            "last_refresh": last.isoformat() if last else None,
            "chunks": count,
            "stale": (
                last is None
                or (datetime.now(timezone.utc) - last) > timedelta(
                    hours=settings.BOC_REFRESH_HOURS
                    if source == "bank_of_canada"
                    else settings.MARKET_DATA_REFRESH_HOURS
                )
            ),
        }

    return status
