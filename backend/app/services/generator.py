"""
GenEstate — Listing Content Generator

Orchestrates the RAG pipeline to produce a complete content package
from raw property data. This is the first user-facing AI feature.

Flow:
    ListingInput (raw facts)
        → Build retrieval query (style + features + price)
        → 3 parallel RAG calls (MLS, Instagram, Email)
        → Parse + assemble ListingOutput
        → Return polished content + audit trail
"""

import logging
import re

from sqlalchemy.ext.asyncio import AsyncSession

from app.models.listing import (
    ListingInput,
    ListingOutput,
    RAGContextSummary,
)
from app.services import rag_pipeline

logger = logging.getLogger("genestate.generator")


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
      3. Runs 3 RAG generation calls in parallel
      4. Extracts key selling points and email subject
      5. Returns everything as a ListingOutput

    Args:
        listing: Validated property data from the realtor.
        db:      Async database session for RAG retrieval.

    Returns:
        ListingOutput with MLS description, Instagram caption,
        email subject, key selling points, and audit trail.

    Raises:
        RuntimeError: If any of the parallel RAG calls fail.
    """
    # -----------------------------------------------------------------
    # Step 1: Prepare inputs for the RAG pipeline
    # -----------------------------------------------------------------
    property_data = _format_property_data(listing)

    logger.info(
        f"🏠 Generating listing content for {listing.address} "
        f"(style={listing.style.value}, tone={listing.tone.value})"
    )

    # -----------------------------------------------------------------
    # Step 2: Run RAG generation sequentially
    # -----------------------------------------------------------------
    # NOTE: We run these sequentially because SQLAlchemy async sessions
    # do NOT support concurrent operations on the same session.
    # Each call: embed query → pgvector search → Gemini API call.
    # Total time is ~5-10s (dominated by Gemini API latency).
    property_data_with_tone = (
        f"TONE: Write in a {listing.tone.value} voice.\n\n"
        f"{property_data}"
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
    # Step 3: Post-process outputs
    # -----------------------------------------------------------------
    email_subject = _extract_email_subject(email_response.generated_text)
    email_body = _extract_email_body(email_response.generated_text)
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
        mls_description=mls_response.generated_text.strip(),
        instagram_caption=ig_response.generated_text.strip(),
        email_subject_line=email_subject,
        email_body=email_body,
        key_selling_points=key_points,
        rag_context=RAGContextSummary(
            total_chunks_used=total_chunks,
            avg_similarity=round(avg_sim, 4),
            reference_styles=reference_styles,
        ),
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


def _extract_email_subject(email_text: str) -> str:
    """
    Parse the email subject line from the generated cold email.

    The cold email system prompt instructs Gemini to include a subject line.
    Common formats:
        Subject: Your Dream Home Awaits
        **Subject:** Your Dream Home Awaits
        Subject Line: ...
    """
    # Try common patterns
    patterns = [
        r"(?:subject(?:\s*line)?)\s*:\s*(.+)",   # Subject: ... or Subject Line: ...
        r"\*\*subject\*\*\s*:\s*(.+)",            # **Subject**: ...
    ]
    for pattern in patterns:
        match = re.search(pattern, email_text, re.IGNORECASE)
        if match:
            subject = match.group(1).strip()
            # Remove trailing ** or other markdown
            subject = re.sub(r"\*+$", "", subject).strip()
            # Truncate if too long
            if len(subject) > 80:
                subject = subject[:77] + "..."
            return subject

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
    import re

    # Remove subject line patterns
    body = re.sub(
        r"(?i)(?:\*\*)?subject(?:\s*line)?(?:\*\*)?\s*:\s*.+\n*",
        "",
        email_text,
    ).strip()

    # Remove leading greeting separator if present (e.g., "---")
    body = re.sub(r"^[-=]{3,}\s*", "", body).strip()

    return body
