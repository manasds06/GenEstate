"""
GenEstate — Listings Router

CRUD endpoints for saved listing generations.
Users explicitly save generations they want to keep.

Endpoints:
    POST   /api/v1/listings     — save a generation
    GET    /api/v1/listings     — list user's saved generations
    GET    /api/v1/listings/{id} — get a single generation
    DELETE /api/v1/listings/{id} — delete a saved generation
"""

import logging
import uuid

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select, desc
from sqlalchemy.ext.asyncio import AsyncSession

from app.database import get_db
from app.dependencies import get_current_user
from app.models.generation import Generation
from app.models.user import User
from app.models.schemas.listings import (
    SaveListingRequest,
    ListingResponse,
    ListingSummary,
)

logger = logging.getLogger("genestate.routers.listings")

router = APIRouter(
    prefix="/api/v1/listings",
    tags=["Saved Listings"],
)


# =============================================================================
# ENDPOINTS
# =============================================================================

@router.post(
    "",
    response_model=ListingResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Save a generated listing",
)
async def save_listing(
    request: SaveListingRequest,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db, scope="function"),
):
    """Save a generated listing to the user's account."""
    generation = Generation(
        user_id=user.id,
        address=request.address,
        price=request.price,
        bedrooms=request.bedrooms,
        bathrooms=request.bathrooms,
        sqft=request.sqft,
        style=request.style,
        tone=request.tone,
        features=request.features,
        mls_description=request.mls_description,
        instagram_caption=request.instagram_caption,
        email_subject_line=request.email_subject_line,
        email_body=request.email_body,
        key_selling_points=request.key_selling_points,
        staging_images=[i.model_dump() for i in request.staging_images or []] or None,
    )

    db.add(generation)
    await db.flush()

    logger.info(f"💾 Listing saved: {request.address} by user={user.id}")

    return ListingResponse.from_orm_model(generation)


@router.get(
    "",
    response_model=list[ListingSummary],
    summary="List saved listings",
)
async def list_listings(
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db, scope="function"),
):
    """Return all saved listings for the current user, newest first."""
    result = await db.execute(
        select(Generation)
        .where(Generation.user_id == user.id)
        .order_by(desc(Generation.created_at))
    )
    generations = result.scalars().all()

    return [ListingSummary.from_orm_model(g) for g in generations]


@router.get(
    "/{listing_id}",
    response_model=ListingResponse,
    summary="Get a saved listing",
)
async def get_listing(
    listing_id: str,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db, scope="function"),
):
    """Get full details of a single saved listing."""
    try:
        lid = uuid.UUID(listing_id)
    except ValueError:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid listing ID.",
        )

    result = await db.execute(
        select(Generation)
        .where(Generation.id == lid, Generation.user_id == user.id)
    )
    generation = result.scalar_one_or_none()

    if not generation:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Listing not found.",
        )

    return ListingResponse.from_orm_model(generation)


@router.delete(
    "/{listing_id}",
    status_code=status.HTTP_204_NO_CONTENT,
    summary="Delete a saved listing",
)
async def delete_listing(
    listing_id: str,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db, scope="function"),
):
    """Delete a saved listing."""
    try:
        lid = uuid.UUID(listing_id)
    except ValueError:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid listing ID.",
        )

    result = await db.execute(
        select(Generation)
        .where(Generation.id == lid, Generation.user_id == user.id)
    )
    generation = result.scalar_one_or_none()

    if not generation:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Listing not found.",
        )

    await db.delete(generation)
    logger.info(f"🗑️ Listing deleted: {listing_id} by user={user.id}")

