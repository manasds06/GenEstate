# Data sources: can GenEstate publish what it uses?

Checked 2026-11-27 by reading each source's own terms. This is a reading of
public pages, not legal advice.

| Source | Used for | What its terms say | Status for a public app |
|---|---|---|---|
| **Bank of Canada Valet API** (`scrapers/boc.py`) | Mortgage and overnight rates | Official public API, built for programmatic access | ✅ Keep. Cite "Source: Bank of Canada". |
| **CREA stats** (`scrapers/crea.py`) | National sales, prices, HPI | [crea.ca/legal](https://www.crea.ca/legal/): content is for "private, non-commercial use by individuals". Publishing or displaying MLS® HPI data and news-release content needs CREA's prior written consent. The stats page footer: "Reproduction in whole or in part is prohibited without written permission." | ⛔ Off until CREA grants written permission. Contact: MLS® Statistics Coordinator, listed on stats.crea.ca. |
| **TRREB Market Watch** (`scrapers/trreb.py`) | GTA area sales, prices, DOM | The site footer says "All information on this site is copyright® Toronto Regional Real Estate Board. All rights reserved." Its terms page could not be found, and the site refuses automated fetches (HTTP 403). The scraper identifies itself honestly, so expect that refusal. | ⛔ Off until TRREB grants permission. |
| **Zillow via RapidAPI** (removed) | Nearby comps | `zillow-com1` is a third-party RapidAPI listing, not Zillow's own API. [Zillow's Terms of Use](https://www.zillow.com/corporate/terms-of-use/) allow copying information only "without the aid of any automated processes" and only for personal use. Zillow's Canadian coverage is also thin. | ⛔ Removed from the code. Licensed alternatives exist: CREA DDF® (through a member brokerage) or a licensed MLS data API such as Repliers (paid, agreements required). |

## Current default

`MARKET_SOURCES` is `["bank_of_canada"]`. The CREA and TRREB scrapers are still
in the code but never run unless you add `"crea"` or `"trreb"` to that setting.
Do that only with written permission.

## What this means for the public version

- **Market context:** use only Bank of Canada rates, plus anything the
  realtor enters themselves.
- **TRREB and CREA:** link to their published reports instead of
  republishing the numbers.
- **The claim checker treats the market data block as facts.** Removing a
  source therefore only shrinks what the copy may cite. The checker still
  works the same way.
