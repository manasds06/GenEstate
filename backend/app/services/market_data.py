"""
GenEstate — Market Data Service (Re-export Facade)

This module has been decomposed into smaller, focused files.
It re-exports all public symbols so existing imports continue to work.

Actual implementations live in:
    - services/scrapers/boc.py       — Bank of Canada rates
    - services/scrapers/crea.py      — CREA national stats
    - services/scrapers/trreb.py     — TRREB GTA area data
    - services/scrapers/zillow.py    — Zillow property comps
    - services/market_orchestrator.py — TTL logic + refresh coordination
    - services/market_queries.py      — Zero-LLM structured data queries
"""

# Scrapers
from app.services.scrapers.boc import fetch_boc_rates  # noqa: F401
from app.services.scrapers.crea import fetch_crea_stats  # noqa: F401
from app.services.scrapers.trreb import fetch_trreb_data  # noqa: F401
from app.services.scrapers.zillow import fetch_zillow_comps  # noqa: F401

# Orchestrator
from app.services.market_orchestrator import (  # noqa: F401
    refresh_market_data,
    get_market_status,
)

# Zero-LLM queries
from app.services.market_queries import (  # noqa: F401
    get_structured_boc_rates,
    get_structured_area_stats,
    get_available_areas,
    get_structured_crea_stats,
)
