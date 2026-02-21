"""
GenEstate — Bank of Canada Mortgage Rate Scraper

Fetches latest Canadian mortgage rates from the Bank of Canada Valet API.
Each series is fetched individually because the Valet API returns 404
when mixing some series ID formats in a single call.
"""

import logging
from datetime import datetime, timezone

import httpx

from app.config import get_settings

logger = logging.getLogger("genestate.scrapers.boc")
settings = get_settings()

BOC_VALET_URL = "https://www.bankofcanada.ca/valet/observations"

# Verified working series IDs (tested 2026-02-20)
BOC_SERIES = {
    "V122667786": "5-Year Fixed (Uninsured)",
    "V122667784": "1–3 Year Fixed (Uninsured)",
    "V122667782": "Variable Rate (Uninsured)",
    "V39079": "BoC Overnight Rate",
}

# Map from series ID → structured key name
SERIES_TO_KEY = {
    "V122667786": "five_year_fixed",
    "V122667784": "one_to_three_year_fixed",
    "V122667782": "variable_rate",
    "V39079": "overnight_rate",
}


async def fetch_boc_rates() -> tuple[str, dict] | None:
    """
    Fetch latest Canadian mortgage rates from the Bank of Canada Valet API.

    Returns:
        Tuple of (markdown_text, structured_rates_dict), or None if all fail.
        The structured dict is stored in metadata for the zero-LLM insights API.
    """
    raw_rates: dict[str, float | None] = {}
    as_of_date = ""

    try:
        async with httpx.AsyncClient(timeout=30) as client:
            for series_id, label in BOC_SERIES.items():
                try:
                    url = f"{BOC_VALET_URL}/{series_id}/json"
                    resp = await client.get(url, params={"recent": "1"})
                    resp.raise_for_status()
                    data = resp.json()

                    observations = data.get("observations", [])
                    if observations:
                        latest = observations[-1]
                        val_str = latest.get(series_id, {}).get("v")
                        as_of_date = latest.get("d", as_of_date)
                        raw_rates[SERIES_TO_KEY[series_id]] = (
                            float(val_str) if val_str else None
                        )
                except Exception as e:
                    logger.warning(f"⚠️ BoC series {series_id} failed: {e}")
                    raw_rates[SERIES_TO_KEY[series_id]] = None

        if not any(v is not None for v in raw_rates.values()):
            logger.warning("⚠️ Bank of Canada: all series returned no data")
            return None

        today = datetime.now(timezone.utc).strftime("%Y-%m-%d")

        # Build Markdown for RAG embedding
        lines = [
            f"## Canadian Mortgage Rates ({as_of_date or today})",
            "",
            "| Term | Rate |",
            "|------|------|",
        ]
        for series_id, label in BOC_SERIES.items():
            key = SERIES_TO_KEY[series_id]
            val = raw_rates.get(key)
            lines.append(f"| {label} | {val}% |" if val else f"| {label} | N/A |")

        lines.append("")
        lines.append("Source: Bank of Canada Valet API")
        text_content = "\n".join(lines)

        # Build structured dict for the insights API
        structured = {
            "five_year_fixed": raw_rates.get("five_year_fixed"),
            "one_to_three_year_fixed": raw_rates.get("one_to_three_year_fixed"),
            "variable_rate": raw_rates.get("variable_rate"),
            "overnight_rate": raw_rates.get("overnight_rate"),
            "as_of": as_of_date or today,
        }

        logger.info(f"✅ Fetched Bank of Canada rates: {structured}")
        return text_content, structured

    except Exception as e:
        logger.error(f"❌ Bank of Canada fetch failed: {e}")
        return None
