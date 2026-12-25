"""
GenEstate — Listing Content Generator

Orchestrates the RAG pipeline to produce a complete content package
from raw property data. This is the first user-facing AI feature.

Flow:
    ListingInput (raw facts)
        → Build retrieval query (style + features + price)
        → 3 RAG calls, one after another (MLS, Instagram, Email)
        → Parse + assemble ListingOutput
        → Return polished content + audit trail
"""

import asyncio
import logging
import re

from sqlalchemy.ext.asyncio import AsyncSession

from app.config import get_settings
from app.models.knowledge import DocType
from app.models.listing import (
    ChannelClaimCheck,
    ListingInput,
    ListingOutput,
    RAGContextSummary,
)
from app.services import rag_pipeline
from app.services.claim_checker import check_and_fix
from app.services.wording_checker import check_wording
from app.services.knowledge_base import retrieve_with_metadata

logger = logging.getLogger("genestate.generator")
settings = get_settings()

# -----------------------------------------------------------------------------
# GTA City Normalization
# -----------------------------------------------------------------------------
# Maps common variations, sub-regions, and misspellings to our canonical
# GTA_MARKETS list so metadata filtering always finds an exact match.

_CITY_ALIASES: dict[str, str] = {
    # Toronto sub-areas
    "north york": "Toronto",
    "scarborough": "Toronto",
    "etobicoke": "Toronto",
    "east york": "Toronto",
    "york": "Toronto",
    "downtown toronto": "Toronto",
    "midtown": "Toronto",
    "the annex": "Toronto",
    "liberty village": "Toronto",
    "leslieville": "Toronto",
    "riverdale": "Toronto",
    "beaches": "Toronto",
    "the beaches": "Toronto",
    "high park": "Toronto",
    "yorkville": "Toronto",
    # Peel region
    "peel": "Mississauga",
    "malton": "Mississauga",
    "streetsville": "Mississauga",
    "port credit": "Mississauga",
    "meadowvale": "Mississauga",
    "bramalea": "Brampton",
    "caledon": "Brampton",
    # York region
    "woodbridge": "Vaughan",
    "maple": "Vaughan",
    "kleinburg": "Vaughan",
    "thornhill": "Vaughan",
    "unionville": "Markham",
    "stouffville": "Markham",
    "king city": "Richmond Hill",
    "aurora": "Richmond Hill",
    "newmarket": "Richmond Hill",
    # Halton region
    "halton": "Oakville",
    "halton hills": "Milton",
    "georgetown": "Milton",
    # Durham region
    "durham": "Oshawa",
    "whitby": "Oshawa",
    "clarington": "Oshawa",
    "bowmanville": "Oshawa",
}


def normalize_city(address: str) -> str:
    """
    Extract and normalize the city from a property address to match
    our GTA_MARKETS list.

    Strategy:
        1. Split address by commas, take the city part
        2. Lowercase + strip whitespace
        3. Check alias map for sub-regions
        4. Check direct match against GTA_MARKETS
        5. Fallback to "Toronto" (GTA default)

    Args:
        address: Full property address (e.g., "45 King St W, Toronto, ON")

    Returns:
        Canonical city name from GTA_MARKETS.
    """
    # Split on commas, try the second part (city)
    parts = [p.strip() for p in address.split(",")]

    # Try parts[1] first (typical: "street, City, Province")
    candidates = parts[1:] if len(parts) > 1 else parts

    for candidate in candidates:
        clean = candidate.strip().lower()
        # Remove province codes
        clean = re.sub(r"\b(on|ontario)\b", "", clean).strip()
        # Remove postal codes
        clean = re.sub(r"[a-z]\d[a-z]\s?\d[a-z]\d", "", clean).strip()

        if not clean:
            continue

        # Check alias map
        if clean in _CITY_ALIASES:
            return _CITY_ALIASES[clean]

        # Check direct match against GTA_MARKETS (case-insensitive)
        for market in settings.GTA_MARKETS:
            if clean == market.lower():
                return market

    # Fallback
    return "Toronto"


# =============================================================================
# MAIN ENTRYPOINT
# =============================================================================

async def generate_listing_content(
    listing: ListingInput,
    db: AsyncSession,
) -> ListingOutput:
    """
    Generate a complete content package for a property listing.

    This is the function the router calls. It:
      1. Translates structured ListingInput into a retrieval query
      2. Formats property data into a text block for the prompt
      3. Runs 3 RAG generation calls
      4. Extracts key selling points and email subject
      5. Returns everything as a ListingOutput

    Args:
        listing: Validated property data from the realtor.
        db:      Async database session for RAG retrieval.

    Returns:
        ListingOutput with MLS description, Instagram caption,
        email subject, key selling points, and audit trail.

    Raises:
        AIServiceError: If any of the AI calls fail.
    """
    # -----------------------------------------------------------------
    # Step 1: Prepare inputs for the RAG pipeline
    # -----------------------------------------------------------------
    property_data = _format_property_data(listing)
    city = normalize_city(listing.address)

    logger.info(
        f"🏠 Generating listing content for {listing.address} "
        f"(city={city}, style={listing.style.value}, tone={listing.tone.value})"
    )

    # -----------------------------------------------------------------
    # Step 1b: Retrieve market context for this city
    # -----------------------------------------------------------------
    market_context = ""
    try:
        market_chunks = []
        if "trreb" in settings.MARKET_SOURCES:
            market_chunks = await retrieve_with_metadata(
                db=db,
                query=f"{city} real estate market conditions housing prices",
                doc_type=DocType.MARKET_REPORT,
                metadata_filters={"area": city},
                top_k=3,
                similarity_threshold=0.2,  # Lower threshold for stats
            )
        trend_chunks = await retrieve_with_metadata(
            db=db,
            query="Canadian mortgage rates housing market trends",
            doc_type=DocType.MARKET_TRENDS,
            metadata_filters={"area": "Canada"},
            top_k=2,
            similarity_threshold=0.2,
        )

        all_market = market_chunks + trend_chunks
        if all_market:
            market_context = (
                "\n\n[CURRENT MARKET DATA]\n"
                + "\n---\n".join(c["content"] for c in all_market)
            )
            logger.info(
                f"📈 Injecting {len(all_market)} market context chunks "
                f"for {city}"
            )
    except Exception as e:
        logger.warning(f"⚠️ Market context retrieval failed: {e}")

    # -----------------------------------------------------------------
    # Step 2: Run RAG generation sequentially
    # -----------------------------------------------------------------
    # NOTE: We run these sequentially because SQLAlchemy async sessions
    # do NOT support concurrent operations on the same session.
    # Each call: embed query → pgvector search → Gemini API call.
    # Median measured time: about 15s, or about 40s with the claim check on.
    property_data_with_tone = (
        f"TONE: Write in a {listing.tone.value} voice.\n\n"
        f"{property_data}"
        f"{market_context}"
    )

    mls_response = await rag_pipeline.generate_mls_description(
        db=db,
        property_data=property_data_with_tone,
        top_k=3,
        temperature=0.7,
    )
    logger.info("✅ MLS description generated")

    ig_response = await rag_pipeline.generate_instagram_caption(
        db=db,
        property_data=property_data_with_tone,
        top_k=3,
        temperature=0.8,
    )
    logger.info("✅ Instagram caption generated")

    email_response = await rag_pipeline.generate_cold_email(
        db=db,
        property_data=property_data_with_tone,
        top_k=2,
        temperature=0.6,
    )

    logger.info("✅ All 3 RAG generations completed")

    # -----------------------------------------------------------------
    # Step 2b: Claim check — catch and rewrite unsupported claims
    # -----------------------------------------------------------------
    # The facts are exactly what the model was allowed to use: the
    # realtor's input plus the injected market data. No DB access here,
    # so the three checks can run concurrently.
    mls_text = _fill_signoff(mls_response.generated_text, listing)
    ig_text = _ensure_signoff(ig_response.generated_text, listing)
    email_text = _ensure_signoff(email_response.generated_text, listing)
    claim_check = None
    if settings.CLAIM_CHECK_ENABLED:
        facts = check_facts(listing, market_context)
        try:
            results = await asyncio.gather(*(
                check_and_fix(text, listing, facts,
                              client=rag_pipeline.client,
                              model=settings.CLAIM_CHECK_MODEL,
                              channel=ch, brokerage=listing.brokerage)
                for ch, text in (("mls", mls_text), ("instagram", ig_text), ("email", email_text))
            ))
            mls_text = _fill_signoff(results[0].text, listing)
            # A rewrite may drop the sign-off; put it back.
            ig_text = _ensure_signoff(results[1].text, listing)
            email_text = _ensure_signoff(results[2].text, listing)
            # Wording is checked again on the text actually returned: the
            # sign-off may have gone back in since the last check.
            claim_check = {
                ch: ChannelClaimCheck(**(r.summary() | {"wording": [
                    f.to_dict() for f in check_wording(text, channel=ch, brokerage=listing.brokerage)]}))
                for ch, r, text in zip(("mls", "instagram", "email"), results, (mls_text, ig_text, email_text))
            }
            logger.info(
                "🔎 Claim check: "
                + ", ".join(f"{ch} {len(c.flagged_before)}→{len(c.flagged_after)}"
                            for ch, c in claim_check.items())
            )
        except Exception as e:
            # A failed check must not block the realtor; return the draft,
            # and claim_check=None tells the client it was not verified.
            logger.warning(f"⚠️ Claim check failed, returning unchecked copy: {e}")

    # -----------------------------------------------------------------
    # Step 3: Post-process outputs
    # -----------------------------------------------------------------
    email_subject = _extract_email_subject(email_text)
    email_body = _extract_email_body(email_text)
    key_points = _extract_selling_points(listing)

    # Build audit trail from all three RAG contexts
    all_chunks = (
        mls_response.context.retrieved_chunks
        + ig_response.context.retrieved_chunks
        + email_response.context.retrieved_chunks
    )
    total_chunks = len(all_chunks)
    avg_sim = 0.0
    if total_chunks:
        avg_sim = sum(c["similarity"] for c in all_chunks) / total_chunks

    # Extract unique styles from retrieved chunk metadata
    reference_styles = list({
        c.get("metadata", {}).get("style", "unknown")
        for c in all_chunks
        if c.get("metadata", {}).get("style")
    })

    # -----------------------------------------------------------------
    # Step 4: Assemble final output
    # -----------------------------------------------------------------
    return ListingOutput(
        mls_description=mls_text.strip(),
        instagram_caption=ig_text.strip(),
        email_subject_line=email_subject,
        email_body=email_body,
        key_selling_points=key_points,
        rag_context=RAGContextSummary(
            total_chunks_used=total_chunks,
            avg_similarity=round(avg_sim, 4),
            reference_styles=reference_styles,
        ),
        claim_check=claim_check,
    )


# =============================================================================
# HELPER FUNCTIONS
# =============================================================================

def _format_property_data(listing: ListingInput) -> str:
    """
    Convert structured ListingInput into a text block for the prompt.

    This is what Gemini sees as [PROPERTY DATA]. It must contain
    EVERY fact the model is allowed to reference — nothing more.
    """
    features_str = ", ".join(listing.features) if listing.features else "No specific features listed"

    # Format price with commas
    price_str = f"${listing.price:,}"

    lines = [
        f"Address: {listing.address}",
        f"Price: {price_str}",
        f"Bedrooms: {listing.bedrooms}",
        f"Bathrooms: {listing.bathrooms}",
        f"Square Footage: {listing.sqft:,} sq ft",
        f"Property Type: {listing.property_type}",
        f"Style: {listing.style.value}",
        f"Notable Features: {features_str}",
    ]

    if listing.neighborhood:
        lines.append(f"Neighborhood: {listing.neighborhood}")

    return "\n".join(lines)


SIGNOFF_FACTS = "Listing agent (represents the seller, wrote this copy): [Agent Name]\nBrokerage: [Brokerage]"


def check_facts(listing: ListingInput, market_context: str) -> str:
    """
    What the claim check may treat as true. The sign-off is the realtor's own
    identity, so it is included: otherwise the judge flags their name and pays
    for a needless rewrite.
    """
    return f"{_format_property_data(listing)}\n{_fill_signoff(SIGNOFF_FACTS, listing)}{market_context}"


def _fill_signoff(text: str, listing: ListingInput) -> str:
    """Fill the [Agent Name] / [Brokerage] placeholders with the names the realtor gave."""
    return (text.replace("[Agent Name]", listing.agent_name or "[Agent Name]")
                .replace("[Brokerage]", listing.brokerage or "[Brokerage]"))


def _ensure_signoff(text: str, listing: ListingInput) -> str:
    """
    RECO requires the brokerage on every ad, so it is added by code, not left
    to the model: fill the [Agent Name] / [Brokerage] placeholders with the
    realtor's registered names when given, and append a sign-off if the
    brokerage is missing altogether.
    """
    agent = listing.agent_name or "[Agent Name]"
    brokerage = listing.brokerage or "[Brokerage]"
    text = _fill_signoff(text, listing)
    if brokerage.lower() not in text.lower():
        text = text.rstrip() + f"\n\n{agent}, {brokerage}"
    return text


# "Subject: X", "Subject Line: X", "**Subject:** X", "**Subject**: X", at the start of a line
_SUBJECT_LINE = re.compile(
    r"^[ \t]*[*_#]*[ \t]*subject(?:[ \t]+line)?[ \t]*[*_]*[ \t]*:[ \t]*(.*)$\n*", re.IGNORECASE | re.MULTILINE
)


def _extract_email_subject(email_text: str) -> str:
    """
    Parse the email subject line from the generated cold email.

    The cold email system prompt instructs Gemini to include a subject line.
    Common formats:
        Subject: Your Dream Home Awaits
        **Subject:** Your Dream Home Awaits
        Subject Line: ...
    """
    match = _SUBJECT_LINE.search(email_text)
    if match:
        subject = match.group(1).strip(" *_")
        if subject:
            return subject if len(subject) <= 80 else subject[:77] + "..."

    # Fallback: use the first line (often the subject in generated emails)
    first_line = email_text.strip().split("\n")[0].strip()
    # Remove any markdown formatting
    first_line = re.sub(r"[*#]+", "", first_line).strip()
    if len(first_line) > 80:
        first_line = first_line[:77] + "..."
    return first_line


def _extract_selling_points(listing: ListingInput) -> list[str]:
    """
    Generate key selling points from the listing input.

    These are derived directly from the structured data — no AI needed.
    The frontend can display these as bullet-point highlights.
    """
    points = []

    # Bed/bath headline
    bath_str = (
        f"{int(listing.bathrooms)}" if listing.bathrooms == int(listing.bathrooms)
        else f"{listing.bathrooms}"
    )
    points.append(f"{listing.bedrooms} bedrooms, {bath_str} bathrooms")

    # Square footage
    points.append(f"{listing.sqft:,} sq ft of living space")

    # Top features (up to 3)
    for feature in listing.features[:3]:
        points.append(feature.strip().capitalize())

    # Neighborhood if provided
    if listing.neighborhood:
        points.append(f"Located in {listing.neighborhood}")

    return points[:5]  # Cap at 5


def _extract_email_body(email_text: str) -> str:
    """
    Extract the email body by removing the subject line.

    Strips out the 'Subject: ...' line so we get just the body content.
    """
    body = _SUBJECT_LINE.sub("", email_text, count=1).strip()

    # Remove leading greeting separator if present (e.g., "---")
    body = re.sub(r"^[-=]{3,}\s*", "", body).strip()

    return body
