"""
GenEstate — Zillow Canada Property Comps Scraper

Fetches comparable listings near an address via Zillow RapidAPI.
Implements a 24h file-based cache to conserve the free tier quota
(~100 calls/month).
"""

import hashlib
import json
import logging
import tempfile
from datetime import datetime, timezone, timedelta
from pathlib import Path

import httpx

from app.config import get_settings

logger = logging.getLogger("genestate.scrapers.zillow")
settings = get_settings()

# Local cache dir for Zillow responses (24h TTL)
_CACHE_DIR = Path(tempfile.gettempdir()) / "genestate_market_cache"
_CACHE_DIR.mkdir(exist_ok=True)

ZILLOW_CACHE_TTL = timedelta(hours=24)


async def fetch_zillow_comps(address: str) -> str | None:
    """
    Fetch comparable listings near an address via Zillow RapidAPI.

    Args:
        address: Full property address (e.g., "45 King St W, Toronto, ON")

    Returns:
        Markdown-formatted comp listings, or None if unavailable.
    """
    if not settings.ZILLOW_RAPIDAPI_KEY:
        logger.debug("⏭️ Zillow skipped — no RAPIDAPI_KEY configured")
        return None

    # --- Cache check ---
    cache_key = hashlib.md5(address.lower().strip().encode()).hexdigest()
    cache_file = _CACHE_DIR / f"zillow_{cache_key}.json"

    if cache_file.exists():
        cache_age = datetime.now() - datetime.fromtimestamp(
            cache_file.stat().st_mtime
        )
        if cache_age < ZILLOW_CACHE_TTL:
            logger.info(f"📦 Zillow cache hit for: {address[:40]}...")
            cached = json.loads(cache_file.read_text(encoding="utf-8"))
            return cached.get("text")

    # --- RapidAPI call ---
    try:
        async with httpx.AsyncClient(timeout=30) as client:
            resp = await client.get(
                "https://zillow-com1.p.rapidapi.com/propertyExtendedSearch",
                params={
                    "location": address,
                    "home_type": "Houses,Apartments",
                    "sort": "Newest",
                },
                headers={
                    "X-RapidAPI-Key": settings.ZILLOW_RAPIDAPI_KEY,
                    "X-RapidAPI-Host": "zillow-com1.p.rapidapi.com",
                },
            )
            resp.raise_for_status()
            data = resp.json()

        props = data.get("props", [])[:6]

        if not props:
            logger.info(f"📭 Zillow: no comps found near {address[:40]}")
            return None

        # Format as Markdown
        lines = [
            f"## Comparable Listings near {address}",
            "",
        ]

        for i, p in enumerate(props, 1):
            price = p.get("price", "N/A")
            if isinstance(price, (int, float)):
                price = f"${price:,.0f}"
            beds = p.get("bedrooms", "?")
            baths = p.get("bathrooms", "?")
            sqft = p.get("livingArea", "?")
            addr = p.get("address", "Unknown")
            dom = p.get("daysOnZillow", "?")
            lines.append(
                f"{i}. **{addr}** — {beds}BR/{baths}BA, "
                f"{sqft} sqft, {price} ({dom} DOM)"
            )

        lines.append("")
        lines.append("Source: Zillow Canada")
        result_text = "\n".join(lines)

        # --- Cache save ---
        cache_file.write_text(
            json.dumps({"text": result_text, "raw": data, "ts": datetime.now(timezone.utc).isoformat()}),
            encoding="utf-8",
        )
        logger.info(f"✅ Zillow: {len(props)} comps fetched and cached for {address[:40]}")

        return result_text

    except httpx.HTTPStatusError as e:
        if e.response.status_code == 429:
            logger.warning("⚠️ Zillow RapidAPI rate limit hit — quota exhausted")
        else:
            logger.error(f"❌ Zillow API error: {e.response.status_code}")
        return None
    except Exception as e:
        logger.error(f"❌ Zillow fetch failed: {e}")
        return None
