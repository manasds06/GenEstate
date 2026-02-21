"""
GenEstate — CREA National Housing Stats Scraper

Scrapes CREA national housing statistics from stats.crea.ca.
The page contains a news release with key national metrics embedded in prose
text. We extract them via regex and return both markdown and a structured dict.
"""

import logging
import re
from datetime import datetime, timezone

import httpx

logger = logging.getLogger("genestate.scrapers.crea")

CREA_STATS_URL = "https://stats.crea.ca/en-CA/"


async def fetch_crea_stats() -> tuple[str, dict] | None:
    """
    Scrape CREA national housing statistics from stats.crea.ca.

    Returns:
        (markdown_text, structured_dict) or None if scraping fails.
    """
    try:
        from bs4 import BeautifulSoup

        async with httpx.AsyncClient(timeout=60, follow_redirects=True) as client:
            resp = await client.get(
                CREA_STATS_URL,
                headers={
                    "User-Agent": (
                        "Mozilla/5.0 (Windows NT 10.0; Win64; x64) "
                        "AppleWebKit/537.36 (KHTML, like Gecko) "
                        "Chrome/120.0.0.0 Safari/537.36"
                    ),
                    "Accept": "text/html,application/xhtml+xml",
                },
            )
            resp.raise_for_status()

        soup = BeautifulSoup(resp.text, "lxml")

        # Extract all text from paragraphs and list items
        raw_text = "\n".join(
            el.get_text(" ", strip=True)
            for el in soup.find_all(["p", "li", "h2", "h3"])
            if el.get_text(strip=True)
        )

        if len(raw_text) < 200:
            logger.warning("⚠️ CREA: page returned insufficient text")
            return None

        # ── Parse key metrics from the prose via regex ──

        structured: dict = {}

        # National average sale price (e.g., "$652,941")
        m = re.search(
            r"national average (?:sale |home )?price was \$?([\d,]+)",
            raw_text, re.IGNORECASE
        )
        if m:
            structured["avg_price"] = int(m.group(1).replace(",", ""))

        # MoM sales change (e.g., "fell 5.8%" or "rose 3.2%")
        m = re.search(
            r"(?:home )?sales (?:declined|fell|dropped|rose|increased|gained) "
            r"([\d.]+)%\s*(?:on a )?(?:month-over-month|m/m)",
            raw_text, re.IGNORECASE
        )
        if m:
            val = float(m.group(1))
            matched = m.group(0).lower()
            if any(w in matched for w in ["declined", "fell", "dropped"]):
                val = -val
            structured["sales_mom_pct"] = val

        # YoY sales activity
        m = re.search(
            r"(?:activity|sales)\s+came in\s+([\d.]+)%\s+(below|above).*?year",
            raw_text, re.IGNORECASE
        )
        if m:
            val = float(m.group(1))
            structured["sales_yoy_pct"] = -val if m.group(2).lower() == "below" else val

        # New listings MoM (e.g., "jumped 7.3%")
        m = re.search(
            r"newly listed [\w\s]*(?:jumped|rose|fell|declined|gained|increased) "
            r"([\d.]+)%",
            raw_text, re.IGNORECASE
        )
        if m:
            val = float(m.group(1))
            matched = m.group(0).lower()
            if any(w in matched for w in ["fell", "declined"]):
                val = -val
            structured["new_listings_mom_pct"] = val

        # MLS HPI YoY
        m = re.search(
            r"HPI.*?(?:was )?(?:down|up) ([\d.]+)%.*?(?:year-over-year|on a year)",
            raw_text, re.IGNORECASE
        )
        if m:
            val = float(m.group(1))
            if "down" in m.group(0).lower():
                val = -val
            structured["hpi_yoy_pct"] = val

        # MLS HPI MoM
        m = re.search(
            r"HPI.*?(?:fell|rose|dropped|increased|gained) (?:by )?([\d.]+)%.*?(?:month-over-month|m/m)",
            raw_text, re.IGNORECASE
        )
        if m:
            val = float(m.group(1))
            matched = m.group(0).lower()
            if any(w in matched for w in ["fell", "dropped"]):
                val = -val
            structured["hpi_mom_pct"] = val

        # Sales-to-new-listings ratio
        m = re.search(
            r"sales-to-new listings ratio\s+(?:dropped to|rose to|was|at)\s+([\d.]+)%",
            raw_text, re.IGNORECASE
        )
        if m:
            structured["sales_to_new_listings_ratio"] = float(m.group(1))

        # Months of inventory
        m = re.search(
            r"([\d.]+) months of inventory",
            raw_text, re.IGNORECASE
        )
        if m:
            structured["months_of_inventory"] = float(m.group(1))

        # Average price YoY change
        m = re.search(
            r"national average [\w\s]*?price\s+(?:dipping|was down|rose|was up|increased)\s+([\d.]+)%",
            raw_text, re.IGNORECASE
        )
        if m:
            val = float(m.group(1))
            matched = m.group(0).lower()
            if any(w in matched for w in ["dipping", "down", "fell"]):
                val = -val
            structured["avg_price_yoy_pct"] = val

        if not structured:
            logger.warning("⚠️ CREA: no stats parsed from page text")
            return None

        # ── Build markdown for RAG ──

        now = datetime.now(timezone.utc).strftime("%B %Y")
        lines = [
            f"## CREA National Housing Statistics ({now})",
            "",
            "| Metric | Value |",
            "|--------|-------|",
        ]

        field_labels = {
            "avg_price": ("National Average Price", lambda v: f"${v:,}"),
            "sales_mom_pct": ("Sales MoM Change", lambda v: f"{v:+.1f}%"),
            "sales_yoy_pct": ("Sales YoY Change", lambda v: f"{v:+.1f}%"),
            "new_listings_mom_pct": ("New Listings MoM", lambda v: f"{v:+.1f}%"),
            "hpi_yoy_pct": ("MLS HPI YoY", lambda v: f"{v:+.1f}%"),
            "hpi_mom_pct": ("MLS HPI MoM", lambda v: f"{v:+.1f}%"),
            "sales_to_new_listings_ratio": ("Sales-to-Listings Ratio", lambda v: f"{v:.1f}%"),
            "months_of_inventory": ("Months of Inventory", lambda v: f"{v:.1f}"),
            "avg_price_yoy_pct": ("Avg Price YoY Change", lambda v: f"{v:+.1f}%"),
        }

        for key, (label, fmt) in field_labels.items():
            if key in structured:
                lines.append(f"| {label} | {fmt(structured[key])} |")

        lines.append("")
        lines.append("Source: Canadian Real Estate Association (CREA)")

        text_content = "\n".join(lines)
        logger.info(f"✅ Scraped CREA stats: {structured}")
        return text_content, structured

    except Exception as e:
        logger.error(f"❌ CREA scraping failed: {e}")
        return None
