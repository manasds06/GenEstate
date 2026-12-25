"""
GenEstate — Sample Area Data (local development only)

Fills the area charts on the /market page with MADE-UP numbers. They are not
TRREB figures, and generated listing copy treats stored market data as fact,
so never run this against a database real listings are written from.

    MARKET_SOURCES='["bank_of_canada","trreb"]' python -m app.scripts.seed_trreb
"""

import asyncio
import logging
from datetime import datetime, timezone

logger = logging.getLogger("genestate.seed_trreb")

# =============================================================================
# Made-up GTA figures
# =============================================================================

SEED_AREAS = [
    {
        "area": "Toronto",
        "overall": {
            "avg_price": 1120000,
            "sales": 4850,
            "active_listings": 9200,
            "dom": 28,
            "new_listings": 6100,
        },
        "by_type": [
            {"type": "Detached", "avg_price": 1650000, "sales": 1200, "dom": 25},
            {"type": "Semi-Detached", "avg_price": 1180000, "sales": 480, "dom": 22},
            {"type": "Townhouse", "avg_price": 920000, "sales": 620, "dom": 24},
            {"type": "Condo", "avg_price": 710000, "sales": 2550, "dom": 34},
        ],
    },
    {
        "area": "Mississauga",
        "overall": {
            "avg_price": 1050000,
            "sales": 1420,
            "active_listings": 3100,
            "dom": 30,
            "new_listings": 1800,
        },
        "by_type": [
            {"type": "Detached", "avg_price": 1520000, "sales": 380, "dom": 26},
            {"type": "Semi-Detached", "avg_price": 1050000, "sales": 145, "dom": 23},
            {"type": "Townhouse", "avg_price": 890000, "sales": 295, "dom": 27},
            {"type": "Condo", "avg_price": 620000, "sales": 600, "dom": 36},
        ],
    },
    {
        "area": "Brampton",
        "overall": {
            "avg_price": 985000,
            "sales": 1180,
            "active_listings": 2600,
            "dom": 26,
            "new_listings": 1500,
        },
        "by_type": [
            {"type": "Detached", "avg_price": 1180000, "sales": 520, "dom": 24},
            {"type": "Semi-Detached", "avg_price": 880000, "sales": 210, "dom": 21},
            {"type": "Townhouse", "avg_price": 780000, "sales": 310, "dom": 25},
            {"type": "Condo", "avg_price": 540000, "sales": 140, "dom": 32},
        ],
    },
    {
        "area": "Markham",
        "overall": {
            "avg_price": 1280000,
            "sales": 820,
            "active_listings": 1800,
            "dom": 24,
            "new_listings": 1050,
        },
        "by_type": [
            {"type": "Detached", "avg_price": 1680000, "sales": 320, "dom": 22},
            {"type": "Semi-Detached", "avg_price": 1100000, "sales": 95, "dom": 20},
            {"type": "Townhouse", "avg_price": 950000, "sales": 185, "dom": 23},
            {"type": "Condo", "avg_price": 650000, "sales": 220, "dom": 30},
        ],
    },
    {
        "area": "Vaughan",
        "overall": {
            "avg_price": 1350000,
            "sales": 760,
            "active_listings": 1650,
            "dom": 27,
            "new_listings": 980,
        },
        "by_type": [
            {"type": "Detached", "avg_price": 1750000, "sales": 340, "dom": 25},
            {"type": "Semi-Detached", "avg_price": 1150000, "sales": 85, "dom": 22},
            {"type": "Townhouse", "avg_price": 980000, "sales": 160, "dom": 26},
            {"type": "Condo", "avg_price": 680000, "sales": 175, "dom": 33},
        ],
    },
    {
        "area": "Richmond Hill",
        "overall": {
            "avg_price": 1420000,
            "sales": 580,
            "active_listings": 1350,
            "dom": 25,
            "new_listings": 740,
        },
        "by_type": [
            {"type": "Detached", "avg_price": 1850000, "sales": 250, "dom": 23},
            {"type": "Semi-Detached", "avg_price": 1200000, "sales": 65, "dom": 21},
            {"type": "Townhouse", "avg_price": 1020000, "sales": 125, "dom": 24},
            {"type": "Condo", "avg_price": 720000, "sales": 140, "dom": 31},
        ],
    },
    {
        "area": "Oakville",
        "overall": {
            "avg_price": 1580000,
            "sales": 520,
            "active_listings": 1100,
            "dom": 22,
            "new_listings": 680,
        },
        "by_type": [
            {"type": "Detached", "avg_price": 2100000, "sales": 260, "dom": 20},
            {"type": "Semi-Detached", "avg_price": 1350000, "sales": 50, "dom": 18},
            {"type": "Townhouse", "avg_price": 1050000, "sales": 100, "dom": 21},
            {"type": "Condo", "avg_price": 750000, "sales": 110, "dom": 28},
        ],
    },
    {
        "area": "Ajax",
        "overall": {
            "avg_price": 880000,
            "sales": 420,
            "active_listings": 950,
            "dom": 23,
            "new_listings": 550,
        },
        "by_type": [
            {"type": "Detached", "avg_price": 1050000, "sales": 190, "dom": 21},
            {"type": "Semi-Detached", "avg_price": 810000, "sales": 75, "dom": 19},
            {"type": "Townhouse", "avg_price": 720000, "sales": 105, "dom": 22},
            {"type": "Condo", "avg_price": 530000, "sales": 50, "dom": 29},
        ],
    },
]


def _area_to_markdown(area_data: dict) -> str:
    """Convert area stats to Markdown for RAG embedding."""
    area = area_data["area"]
    overall = area_data["overall"]
    now = datetime.now(timezone.utc).strftime("%B %Y")

    lines = [
        f"## {area} Market Report ({now})",
        "",
        "| Metric | Value |",
        "|--------|-------|",
        f"| Average Sale Price | ${overall['avg_price']:,} |",
        f"| Total Sales | {overall['sales']:,} |",
        f"| Active Listings | {overall['active_listings']:,} |",
        f"| Avg Days on Market | {overall['dom']} days |",
        f"| New Listings | {overall['new_listings']:,} |",
        "",
        "### By Property Type",
        "",
        "| Type | Avg Price | Sales | DOM |",
        "|------|-----------|-------|-----|",
    ]

    for t in area_data["by_type"]:
        lines.append(
            f"| {t['type']} | ${t['avg_price']:,} | {t['sales']:,} | {t['dom']} |"
        )

    lines.append("")
    lines.append("Source: made-up sample data for local development, not TRREB figures")
    return "\n".join(lines)


async def seed_trreb_data(db) -> dict:
    """
    Seed the knowledge_documents table with sample area data.

    This inserts both:
      - Markdown text content (for RAG retrieval)
      - Structured JSON in metadata (for the zero-LLM insights API)
    """
    from app.services.knowledge_base import ingest_text
    from app.models.knowledge import DocType

    refresh_ts = datetime.now(timezone.utc).isoformat()
    total_chunks = 0

    # Delete any existing TRREB data first
    from sqlalchemy import text
    await db.execute(
        text("DELETE FROM knowledge_documents WHERE metadata->>'source' = 'trreb'")
    )
    logger.info("🗑️  Cleared existing TRREB data")

    for area_data in SEED_AREAS:
        area_name = area_data["area"]
        markdown = _area_to_markdown(area_data)

        structured = {
            "area": area_name,
            "overall": area_data["overall"],
            "by_type": area_data["by_type"],
        }

        ids = await ingest_text(
            db=db,
            content=markdown,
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
        logger.info(f"  ✅ {area_name}: {len(ids)} chunks")

    await db.commit()
    logger.info(
        f"🏘️ Seeded {len(SEED_AREAS)} areas, {total_chunks} total chunks"
    )
    return {
        "areas": [a["area"] for a in SEED_AREAS],
        "total_chunks": total_chunks,
    }


async def main() -> None:
    from app.config import get_settings
    from app.database import async_session_factory, close_db, init_db

    if get_settings().APP_ENV != "development":
        raise SystemExit("Refusing to load made-up market data: APP_ENV is not 'development'.")
    await init_db()
    async with async_session_factory() as db:
        print(await seed_trreb_data(db))
    await close_db()


if __name__ == "__main__":
    asyncio.run(main())
