"""
GenEstate — Listings Schemas

Pydantic request/response models for the Saved Listings feature.
Centralized here so routers, services, and tests all share the same contract.
"""

from pydantic import BaseModel


# =============================================================================
# REQUEST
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


# =============================================================================
# RESPONSES
# =============================================================================

class ListingResponse(BaseModel):
    """Response for a single saved listing (full details)."""
    model_config = {"from_attributes": True}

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

    @classmethod
    def from_orm_model(cls, gen) -> "ListingResponse":
        """Convert a Generation ORM instance to a ListingResponse."""
        return cls(
            id=str(gen.id),
            address=gen.address,
            price=gen.price,
            bedrooms=gen.bedrooms,
            bathrooms=gen.bathrooms,
            sqft=gen.sqft,
            style=gen.style,
            tone=gen.tone,
            features=gen.features,
            mls_description=gen.mls_description,
            instagram_caption=gen.instagram_caption,
            email_subject_line=gen.email_subject_line,
            email_body=gen.email_body,
            key_selling_points=gen.key_selling_points,
            staging_images=gen.staging_images,
            created_at=gen.created_at.isoformat(),
        )


class ListingSummary(BaseModel):
    """Compact listing for the list view."""
    model_config = {"from_attributes": True}

    id: str
    address: str
    price: int
    bedrooms: int
    bathrooms: float
    sqft: int
    style: str | None
    has_staged_images: bool = False
    created_at: str

    @classmethod
    def from_orm_model(cls, gen) -> "ListingSummary":
        """Convert a Generation ORM instance to a ListingSummary."""
        return cls(
            id=str(gen.id),
            address=gen.address,
            price=gen.price,
            bedrooms=gen.bedrooms,
            bathrooms=gen.bathrooms,
            sqft=gen.sqft,
            style=gen.style,
            has_staged_images=bool(gen.staging_images),
            created_at=gen.created_at.isoformat(),
        )
