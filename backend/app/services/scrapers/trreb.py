"""
GenEstate — TRREB MarketWatch Scraper

Fetches GTA market data from the Toronto Regional Real Estate Board.
Attempts to: (1) download the latest MarketWatch PDF and extract tables
via camelot, (2) fall back to parsing the HTML summary page, (3) fall back
to using Gemini for structured extraction.
"""

import json
import logging
import tempfile
from datetime import datetime, timezone
from pathlib import Path

import httpx

from app.config import get_settings

logger = logging.getLogger("genestate.scrapers.trreb")
settings = get_settings()

TRREB_MARKET_WATCH_URL = "https://trreb.ca/market-data/market-watch/"

# Shared temp dir for PDF downloads
_CACHE_DIR = Path(tempfile.gettempdir()) / "genestate_market_cache"
_CACHE_DIR.mkdir(exist_ok=True)


async def fetch_trreb_data() -> list[dict] | None:
    """
    Fetch GTA market data from TRREB.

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

        pdf_path = _CACHE_DIR / "trreb_latest.pdf"
        pdf_path.write_bytes(resp.content)

        try:
            import camelot

            tables = camelot.read_pdf(
                str(pdf_path), pages="1-3", flavor="lattice"
            )

            if not tables or len(tables) == 0:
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

        df.columns = df.iloc[0]
        df = df.iloc[1:]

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

        from google import genai
        from google.genai import types

        client = genai.Client(api_key=settings.GOOGLE_API_KEY)

        prompt = f"""Extract the GTA real estate market data from this text.
Output a JSON array. Group data BY AREA. Each area element has:
- "area": city/region name (e.g., "Toronto", "Mississauga", "GTA")
- "overall": {{"avg_price": int, "sales": int, "active_listings": int, "dom": int, "new_listings": int}}
- "by_type": array of {{"type": str, "avg_price": int, "sales": int, "dom": int}}
  where type is one of: "Detached", "Semi-Detached", "Townhouse", "Condo"

For "by_type", only include types you can clearly identify in the data.
For "overall", use the "All Home Types" or aggregate row.
Use null for any value you cannot determine. Do not guess.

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
                    "structured_stats": {
                        "area": item.get("area", "GTA"),
                        "overall": item.get("overall", {}),
                        "by_type": item.get("by_type", []),
                    },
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
    lines.append("Source: Toronto Regional Real Estate Board (TRREB)")
    return "\n".join(lines)


def _parse_trreb_html(soup) -> list[dict] | None:
    """Parse summary stats from TRREB HTML page as fallback."""
    try:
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
