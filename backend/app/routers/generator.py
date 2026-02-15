"""
GenEstate — Listing Generator Router

The first user-facing AI endpoint. A realtor sends raw property data
and receives a complete content package in one call.

Endpoint:
    POST /api/v1/generate/listing → ListingOutput
"""

import logging

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.database import get_db
from app.dependencies import check_credits, get_current_user
from app.models.listing import ListingInput, ListingOutput
from app.models.user import User
from app.services.generator import generate_listing_content

logger = logging.getLogger("genestate.routers.generator")

router = APIRouter(
    prefix="/api/v1/generate",
    tags=["AI Content Generation"],
)


@router.post(
    "/listing",
    response_model=ListingOutput,
    summary="Generate listing content",
    description=(
        "Send raw property data and receive a polished content package: "
        "MLS description, Instagram caption, email subject line, and "
        "key selling points — all style-matched via RAG."
    ),
    dependencies=[Depends(check_credits(1))],
)
async def generate_listing(
    listing: ListingInput,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> ListingOutput:
    """
    Generate a complete listing content package.

    This endpoint is the core value proposition of GenEstate:
    one request → four pieces of professional content, grounded
    in high-performing real estate examples via RAG retrieval.

    The flow:
      1. Validate input (Pydantic handles this)
      2. Check user has sufficient credits (dependency)
      3. Run parallel RAG generation (MLS + Instagram + Email)
      4. Return structured output with audit trail

    Returns:
        ListingOutput with:
          - mls_description: Professional listing (150-300 words)
          - instagram_caption: Social post with hashtags
          - email_subject_line: Cold outreach subject
          - key_selling_points: 3-5 bullet highlights
          - rag_context: What references influenced the output
    """
    try:
        logger.info(
            f"📝 Listing generation requested by user={user.id} "
            f"for {listing.address}"
        )

        result = await generate_listing_content(
            listing=listing,
            db=db,
        )

        logger.info(
            f"✅ Listing content generated for {listing.address} "
            f"({result.rag_context.total_chunks_used} reference chunks used)"
        )

        return result

    except RuntimeError as e:
        # RAG pipeline or Gemini errors
        logger.error(f"Generation failed for {listing.address}: {e}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Content generation failed: {e}",
        )
    except Exception as e:
        logger.error(f"Unexpected error in listing generation: {e}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="An unexpected error occurred. Please try again.",
        )
