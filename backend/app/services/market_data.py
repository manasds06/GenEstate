"""
GenEstate — Real-Time GTA Market Data Service

Fetches live housing market data from free Canadian sources and ingests
it into the RAG knowledge base so generated listings reference current
market conditions.

Sources:
    1. Bank of Canada Valet API  — mortgage rates       (daily)
    2. CREA Stats Centre         — national/board stats  (weekly)
    3. TRREB MarketWatch         — GTA area breakdowns   (weekly)
    4. Zillow Canada (RapidAPI)  — property-level comps  (on-demand)

Design Principles:
    - Per-source TTL to avoid redundant fetches/embeddings
    - Market data ingested as Markdown tables for clean embeddings
    - Strict JSON metadata on every chunk for filtered retrieval
    - Zillow responses cached 24h to conserve RapidAPI quota
"""

import hashlib
import json
import logging
import tempfile
from datetime import datetime, timezone, timedelta
from io import BytesIO
from pathlib import Path

import httpx
import pandas as pd
from sqlalchemy import text
from sqlalchemy.ext.asyncio import AsyncSession

from app.config import get_settings
from app.models.knowledge import DocType
from app.services.knowledge_base import ingest_text, delete_by_doc_type

logger = logging.getLogger("genestate.market_data")
settings = get_settings()

# Local cache dir for Zillow responses (24h TTL)
_CACHE_DIR = Path(tempfile.gettempdir()) / "genestate_market_cache"
_CACHE_DIR.mkdir(exist_ok=True)


# =============================================================================
# 1. BANK OF CANADA — Mortgage Rates
# =============================================================================

BOC_VALET_URL = "https://www.bankofcanada.ca/valet/observations"
BOC_SERIES = {
    "V80691311": "5-Year Fixed",
    "V80691312": "3-Year Fixed",
    "V80691313": "1-Year Fixed",
    "V39079": "BoC Overnight Rate",
}


async def fetch_boc_rates() -> str | None:
    """
    Fetch latest Canadian mortgage rates from the Bank of Canada Valet API.

    Returns:
        Markdown-formatted rate summary, or None if fetch fails.
    """
    series_ids = ",".join(BOC_SERIES.keys())
    today = datetime.now(timezone.utc).strftime("%Y-%m-%d")
    month_ago = (datetime.now(timezone.utc) - timedelta(days=60)).strftime("%Y-%m-%d")

    url = f"{BOC_VALET_URL}/{series_ids}/json"
    params = {"start_date": month_ago, "end_date": today}

    try:
        async with httpx.AsyncClient(timeout=30) as client:
            resp = await client.get(url, params=params)
            resp.raise_for_status()
            data = resp.json()

        observations = data.get("observations", [])
        if not observations:
            logger.warning("⚠️ Bank of Canada returned no observations")
            return None

        # Get the most recent observation for each series
        latest = observations[-1]
        prev = observations[-5] if len(observations) >= 5 else observations[0]
        date_str = latest.get("d", today)

        # Build Markdown table
        lines = [
            f"## Canadian Mortgage Rates ({date_str})",
            "",
            "| Term | Rate | Previous |",
            "|------|------|----------|",
        ]

        for series_id, label in BOC_SERIES.items():
            current_val = latest.get(series_id, {}).get("v", "N/A")
            prev_val = prev.get(series_id, {}).get("v", "N/A")
            lines.append(f"| {label} | {current_val}% | {prev_val}% |")

        lines.append("")
        lines.append("Source: Bank of Canada Valet API")

        text_content = "\n".join(lines)
        logger.info(f"✅ Fetched Bank of Canada rates ({date_str})")
        return text_content

    except Exception as e:
        logger.error(f"❌ Bank of Canada fetch failed: {e}")
        return None


# =============================================================================
# 2. CREA STATS — National + Board-Level Housing Stats
# =============================================================================

CREA_HPI_URL = "https://creastats.crea.ca/api/mls-hpi/download"


async def fetch_crea_stats() -> str | None:
    """
    Fetch CREA MLS HPI data and national housing stats.

    Downloads the publicly available MLS Home Price Index data
    and formats it as Markdown for embedding.

    Returns:
        Markdown-formatted stats summary, or None if fetch fails.
    """
    try:
        async with httpx.AsyncClient(timeout=60, follow_redirects=True) as client:
            # Try the main CREA stats page for summary data
            resp = await client.get(
                "https://creastats.crea.ca/api/board-summary",
                headers={"Accept": "application/json"},
            )

            if resp.status_code == 200:
                data = resp.json()
                return _format_crea_board_data(data)

            # Fallback: try the downloadable Excel HPI data
            logger.info("📊 Trying CREA HPI Excel download...")
            resp = await client.get(CREA_HPI_URL)

            if resp.status_code == 200:
                return _parse_crea_excel(resp.content)

        logger.warning("⚠️ CREA data unavailable — both endpoints failed")
        return None

    except Exception as e:
        logger.error(f"❌ CREA fetch failed: {e}")
        return None


def _format_crea_board_data(data: dict) -> str:
    """Format CREA board summary JSON into Markdown."""
    now = datetime.now(timezone.utc).strftime("%B %Y")

    lines = [
        f"## CREA National Housing Statistics ({now})",
        "",
    ]

    # Handle both list and dict formats from the API
    boards = data if isinstance(data, list) else data.get("boards", [data])

    for board in boards:
        name = board.get("board_name", board.get("name", "National"))
        lines.append(f"### {name}")
        lines.append("")
        lines.append("| Metric | Value |")
        lines.append("|--------|-------|")

        metrics = {
            "avg_price": "Average Price",
            "median_price": "Median Price",
            "sales": "Total Sales",
            "new_listings": "New Listings",
            "active_listings": "Active Listings",
            "months_of_inventory": "Months of Inventory",
        }

        for key, label in metrics.items():
            val = board.get(key, "N/A")
            if isinstance(val, (int, float)) and "price" in key:
                val = f"${val:,.0f}"
            lines.append(f"| {label} | {val} |")

        lines.append("")

    lines.append("Source: Canadian Real Estate Association (CREA)")
    return "\n".join(lines)


def _parse_crea_excel(file_bytes: bytes) -> str | None:
    """Parse CREA HPI Excel data into Markdown."""
    try:
        df = pd.read_excel(BytesIO(file_bytes), engine="openpyxl")

        if df.empty:
            return None

        now = datetime.now(timezone.utc).strftime("%B %Y")
        lines = [
            f"## CREA MLS Home Price Index ({now})",
            "",
            df.tail(12).to_markdown(index=False),
            "",
            "Source: CREA MLS® HPI",
        ]
        return "\n".join(lines)

    except Exception as e:
        logger.error(f"❌ CREA Excel parsing failed: {e}")
        return None


# =============================================================================
# 3. TRREB MARKETWATCH — GTA Area Breakdowns
# =============================================================================

TRREB_MARKET_WATCH_URL = "https://trreb.ca/market-news/market-watch"


async def fetch_trreb_data() -> list[dict] | None:
    """
    Fetch GTA market data from TRREB.

    Attempts to:
    1. Download the latest MarketWatch PDF and extract tables via camelot
    2. Fall back to parsing the HTML summary page
    3. Fall back to using Gemini for structured extraction

    Returns:
        List of dicts with area breakdown, or None if all methods fail.
    """
    try:
        async with httpx.AsyncClient(timeout=60, follow_redirects=True) as client:
            resp = await client.get(
                TRREB_MARKET_WATCH_URL,
                headers={
                    "User-Agent": (
                        "Mozilla/5.0 (Windows NT 10.0; Win64; x64) "
                        "AppleWebKit/537.36 (KHTML, like Gecko) "
                        "Chrome/120.0.0.0 Safari/537.36"
                    ),
                },
            )
            resp.raise_for_status()

        # Try to find PDF link in the page
        from bs4 import BeautifulSoup

        soup = BeautifulSoup(resp.text, "lxml")

        # Look for the MarketWatch PDF link
        pdf_link = None
        for a_tag in soup.find_all("a", href=True):
            href = a_tag["href"]
            if "marketwatch" in href.lower() and href.endswith(".pdf"):
                pdf_link = href if href.startswith("http") else f"https://trreb.ca{href}"
                break

        if pdf_link:
            result = await _extract_trreb_pdf(pdf_link)
            if result:
                return result

        # Fallback: parse whatever summary data is on the HTML page
        result = _parse_trreb_html(soup)
        if result:
            return result

        logger.warning("⚠️ TRREB: no parseable data found")
        return None

    except Exception as e:
        logger.error(f"❌ TRREB fetch failed: {e}")
        return None


async def _extract_trreb_pdf(pdf_url: str) -> list[dict] | None:
    """
    Download TRREB PDF and extract tables using camelot-py.

    Falls back to Gemini structured extraction if camelot fails.
    """
    try:
        async with httpx.AsyncClient(timeout=60, follow_redirects=True) as client:
            resp = await client.get(pdf_url)
            resp.raise_for_status()

        # Save PDF to temp file (camelot requires a file path)
        pdf_path = _CACHE_DIR / "trreb_latest.pdf"
        pdf_path.write_bytes(resp.content)

        try:
            import camelot

            tables = camelot.read_pdf(
                str(pdf_path), pages="1-3", flavor="lattice"
            )

            if not tables or len(tables) == 0:
                # Try stream flavor as fallback
                tables = camelot.read_pdf(
                    str(pdf_path), pages="1-3", flavor="stream"
                )

            if tables and len(tables) > 0:
                return _format_camelot_tables(tables)

        except Exception as e:
            logger.warning(f"⚠️ Camelot PDF extraction failed: {e}")

        # Fallback: raw text extraction + Gemini structured parsing
        return await _gemini_extract_trreb(pdf_path)

    except Exception as e:
        logger.error(f"❌ TRREB PDF download failed: {e}")
        return None


def _format_camelot_tables(tables) -> list[dict]:
    """Convert camelot table objects into structured area data."""
    results = []

    for table in tables:
        df = table.df

        if df.empty or len(df) < 2:
            continue

        # Use first row as headers
        df.columns = df.iloc[0]
        df = df.iloc[1:]

        # Try to identify area/price/sales columns
        text_content = df.to_markdown(index=False)
        results.append({
            "area": "GTA",
            "content": text_content,
            "source": "trreb_pdf",
        })

    return results if results else None


async def _gemini_extract_trreb(pdf_path: Path) -> list[dict] | None:
    """
    Fallback: extract raw text from TRREB PDF and use Gemini
    to produce clean structured data.
    """
    try:
        from pypdf import PdfReader

        reader = PdfReader(str(pdf_path))
        raw_text = "\n".join(
            page.extract_text() or "" for page in reader.pages[:3]
        )

        if len(raw_text.strip()) < 100:
            return None

        # Use Gemini to structure the raw text
        from google import genai
        from google.genai import types

        client = genai.Client(api_key=settings.GOOGLE_API_KEY)

        prompt = f"""Extract the GTA real estate market data from this text.
Output a JSON array where each element has:
- "area": city/region name
- "property_type": "All" or specific type
- "avg_price": average price as integer
- "sales": number of sales as integer
- "active_listings": number as integer
- "dom": average days on market as integer

Only include data you can clearly identify. Do not guess.

RAW TEXT:
{raw_text[:4000]}"""

        response = await client.aio.models.generate_content(
            model=settings.GEMINI_MODEL,
            contents=prompt,
            config=types.GenerateContentConfig(
                temperature=0.1,
                response_mime_type="application/json",
            ),
        )

        parsed = json.loads(response.text)
        if isinstance(parsed, list) and len(parsed) > 0:
            logger.info(f"✅ Gemini extracted {len(parsed)} area records from TRREB PDF")
            return [
                {
                    "area": item.get("area", "GTA"),
                    "content": _area_dict_to_markdown(item),
                    "source": "trreb_gemini",
                    **item,
                }
                for item in parsed
            ]

        return None

    except Exception as e:
        logger.error(f"❌ Gemini TRREB extraction failed: {e}")
        return None


def _area_dict_to_markdown(item: dict) -> str:
    """Convert a single area data dict to Markdown text."""
    area = item.get("area", "Unknown")
    now = datetime.now(timezone.utc).strftime("%B %Y")

    lines = [
        f"## {area} Market Report ({now})",
        "",
        "| Metric | Value |",
        "|--------|-------|",
    ]

    field_map = {
        "avg_price": ("Average Sale Price", lambda v: f"${v:,.0f}" if v else "N/A"),
        "sales": ("Total Sales", lambda v: f"{v:,}" if v else "N/A"),
        "active_listings": ("Active Listings", lambda v: f"{v:,}" if v else "N/A"),
        "dom": ("Avg Days on Market", lambda v: f"{v} days" if v else "N/A"),
        "new_listings": ("New Listings", lambda v: f"{v:,}" if v else "N/A"),
        "property_type": ("Property Type", lambda v: str(v) if v else "All"),
    }

    for key, (label, fmt) in field_map.items():
        val = item.get(key)
        if val is not None:
            lines.append(f"| {label} | {fmt(val)} |")

    lines.append("")
    lines.append(f"Source: Toronto Regional Real Estate Board (TRREB)")
    return "\n".join(lines)


def _parse_trreb_html(soup) -> list[dict] | None:
    """Parse summary stats from TRREB HTML page as fallback."""
    try:
        # Look for summary statistics in the page
        stats_sections = soup.find_all(["table", "div"], class_=True)

        results = []
        for section in stats_sections:
            text_content = section.get_text(separator=" ", strip=True)
            if any(kw in text_content.lower() for kw in ["sales", "price", "listings"]):
                if len(text_content) > 50:
                    results.append({
                        "area": "GTA",
                        "content": text_content[:2000],
                        "source": "trreb_html",
                    })

        return results if results else None

    except Exception as e:
        logger.error(f"❌ TRREB HTML parsing failed: {e}")
        return None


# =============================================================================
# 4. ZILLOW CANADA — Property-Level Comps (On-Demand, Cached)
# =============================================================================

ZILLOW_CACHE_TTL = timedelta(hours=24)


async def fetch_zillow_comps(address: str) -> str | None:
    """
    Fetch comparable listings near an address via Zillow RapidAPI.

    Implements a 24h file-based cache to conserve the free tier quota
    (~100 calls/month). Same address within 24h returns cached data.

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


# =============================================================================
# 5. ORCHESTRATOR — Refresh with Per-Source TTL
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


async def refresh_market_data(db: AsyncSession) -> dict:
    """
    Orchestrate market data refresh with per-source TTL.

    - Bank of Canada: refreshed if older than BOC_REFRESH_HOURS
    - CREA / TRREB: refreshed if older than MARKET_DATA_REFRESH_HOURS
    - Zillow: never scheduled (on-demand only)

    Returns:
        Dict with per-source refresh results.
    """
    results = {"boc": None, "crea": None, "trreb": None}
    now = datetime.now(timezone.utc)
    refresh_ts = now.isoformat()

    # --- Bank of Canada ---
    boc_last = await _get_last_refresh(db, "bank_of_canada")
    boc_ttl = timedelta(hours=settings.BOC_REFRESH_HOURS)

    if boc_last is None or (now - boc_last) > boc_ttl:
        logger.info("🏦 Refreshing Bank of Canada rates...")
        boc_text = await fetch_boc_rates()
        if boc_text:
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

    if crea_last is None or (now - crea_last) > market_ttl:
        logger.info("📊 Refreshing CREA stats...")
        crea_text = await fetch_crea_stats()
        if crea_text:
            await _delete_stale_source(db, "crea")
            ids = await ingest_text(
                db=db,
                content=crea_text,
                doc_type=DocType.MARKET_REPORT,
                metadata={
                    "source": "crea",
                    "data_type": "board_stats",
                    "area": "GTA",
                    "refresh_ts": refresh_ts,
                },
            )
            results["crea"] = {"chunks": len(ids), "status": "refreshed"}
        else:
            results["crea"] = {"status": "fetch_failed"}
    else:
        results["crea"] = {"status": "fresh", "age_hours": round((now - crea_last).total_seconds() / 3600, 1)}

    # --- TRREB ---
    trreb_last = await _get_last_refresh(db, "trreb")

    if trreb_last is None or (now - trreb_last) > market_ttl:
        logger.info("🏘️ Refreshing TRREB data...")
        trreb_areas = await fetch_trreb_data()
        if trreb_areas:
            await _delete_stale_source(db, "trreb")
            total_chunks = 0
            for area_data in trreb_areas:
                area_name = area_data.get("area", "GTA")
                ids = await ingest_text(
                    db=db,
                    content=area_data["content"],
                    doc_type=DocType.MARKET_REPORT,
                    metadata={
                        "source": "trreb",
                        "data_type": "area_stats",
                        "area": area_name,
                        "property_type": area_data.get("property_type", "All"),
                        "refresh_ts": refresh_ts,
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
