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
from pydantic import BaseModel
from sqlalchemy import select, desc
from sqlalchemy.ext.asyncio import AsyncSession

from app.database import get_db
from app.dependencies import get_current_user
from app.models.generation import Generation
from app.models.user import User

logger = logging.getLogger("genestate.routers.listings")

router = APIRouter(
    prefix="/api/v1/listings",
    tags=["Saved Listings"],
)


# =============================================================================
# Request / Response Models
# =============================================================================

class SaveListingRequest(BaseModel):
    """Payload to save a generated listing."""
    address: str
    price: int
    bedrooms: int
    bathrooms: float
    sqft: int
    style: str | None = None
    tone: str | None = None
    features: list[str] | None = None

    mls_description: str
    instagram_caption: str
    email_subject_line: str
    email_body: str | None = None
    key_selling_points: list[str]
    staging_images: list[dict] | None = None


class ListingResponse(BaseModel):
    """Response for a single saved listing."""
    id: str
    address: str
    price: int
    bedrooms: int
    bathrooms: float
    sqft: int
    style: str | None
    tone: str | None
    features: list[str] | None
    mls_description: str
    instagram_caption: str
    email_subject_line: str
    email_body: str | None
    key_selling_points: list[str]
    staging_images: list[dict] | None
    created_at: str


class ListingSummary(BaseModel):
    """Compact listing for the list view."""
    id: str
    address: str
    price: int
    bedrooms: int
    bathrooms: float
    sqft: int
    style: str | None
    has_staged_images: bool = False
    created_at: str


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
    db: AsyncSession = Depends(get_db),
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
        staging_images=request.staging_images,
    )

    db.add(generation)
    await db.flush()

    logger.info(f"💾 Listing saved: {request.address} by user={user.id}")

    return ListingResponse(
        id=str(generation.id),
        address=generation.address,
        price=generation.price,
        bedrooms=generation.bedrooms,
        bathrooms=generation.bathrooms,
        sqft=generation.sqft,
        style=generation.style,
        tone=generation.tone,
        features=generation.features,
        mls_description=generation.mls_description,
        instagram_caption=generation.instagram_caption,
        email_subject_line=generation.email_subject_line,
        email_body=generation.email_body,
        key_selling_points=generation.key_selling_points,
        staging_images=generation.staging_images,
        created_at=generation.created_at.isoformat(),
    )


@router.get(
    "",
    response_model=list[ListingSummary],
    summary="List saved listings",
)
async def list_listings(
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Return all saved listings for the current user, newest first."""
    result = await db.execute(
        select(Generation)
        .where(Generation.user_id == user.id)
        .order_by(desc(Generation.created_at))
    )
    generations = result.scalars().all()

    return [
        ListingSummary(
            id=str(g.id),
            address=g.address,
            price=g.price,
            bedrooms=g.bedrooms,
            bathrooms=g.bathrooms,
            sqft=g.sqft,
            style=g.style,
            has_staged_images=bool(g.staging_images),
            created_at=g.created_at.isoformat(),
        )
        for g in generations
    ]


@router.get(
    "/{listing_id}",
    response_model=ListingResponse,
    summary="Get a saved listing",
)
async def get_listing(
    listing_id: str,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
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

    return ListingResponse(
        id=str(generation.id),
        address=generation.address,
        price=generation.price,
        bedrooms=generation.bedrooms,
        bathrooms=generation.bathrooms,
        sqft=generation.sqft,
        style=generation.style,
        tone=generation.tone,
        features=generation.features,
        mls_description=generation.mls_description,
        instagram_caption=generation.instagram_caption,
        email_subject_line=generation.email_subject_line,
        email_body=generation.email_body,
        key_selling_points=generation.key_selling_points,
        staging_images=generation.staging_images,
        created_at=generation.created_at.isoformat(),
    )


@router.delete(
    "/{listing_id}",
    status_code=status.HTTP_204_NO_CONTENT,
    summary="Delete a saved listing",
)
async def delete_listing(
    listing_id: str,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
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
