"""
GenEstate — Listing Generator Models

Pydantic schemas for the AI Listing Generator feature.
These define the API contract: what the realtor sends in (ListingInput)
and what they get back (ListingOutput).
"""

from enum import Enum

from typing import Annotated

from pydantic import BaseModel, ConfigDict, Field


# =============================================================================
# ENUMS
# =============================================================================

class ListingStyle(str, Enum):
    """
    Property vibe / aesthetic that guides RAG retrieval.

    These map to the `style` metadata in the knowledge base, so the
    retrieved examples will match the realtor's desired positioning.
    """
    LUXURY = "luxury"
    COZY = "cozy"
    MODERN = "modern"
    INVESTMENT = "investment"
    FAMILY = "family"
    FARMHOUSE = "farmhouse"
    URBAN = "urban"
    CLASSIC = "classic"


class ListingTone(str, Enum):
    """
    Voice / energy of the generated copy.

    This doesn't affect RAG retrieval — it's passed directly
    to Gemini as a prompt constraint.
    """
    PROFESSIONAL = "professional"
    WITTY = "witty"
    URGENT = "urgent"
    WARM = "warm"
    BOLD = "bold"


# =============================================================================
# INPUT SCHEMA
# =============================================================================

class ListingInput(BaseModel):
    """
    Raw property data from the realtor.

    This is the ONLY source of truth for the AI — everything in the
    generated output must be traceable to a field here.
    No hallucinated amenities, no invented square footage.
    """

    model_config = ConfigDict(str_strip_whitespace=True)
    address: str = Field(
        ...,
        min_length=5,
        max_length=500,
        description="Full property address (street, city, state, zip).",
        json_schema_extra={"example": "4521 Oak Hill Drive, Austin, TX 78735"},
    )
    price: int = Field(
        ...,
        gt=0,
        le=1_000_000_000,
        description="Listing price in CAD.",
        json_schema_extra={"example": 875000},
    )
    bedrooms: int = Field(
        ...,
        ge=0,
        le=20,
        description="Number of bedrooms.",
        json_schema_extra={"example": 4},
    )
    bathrooms: float = Field(
        ...,
        ge=0,
        le=20,
        description="Number of bathrooms (supports halves, e.g., 3.5).",
        json_schema_extra={"example": 3.5},
    )
    sqft: int = Field(
        ...,
        gt=0,
        le=1_000_000,
        description="Total square footage.",
        json_schema_extra={"example": 2800},
    )
    features: list[Annotated[str, Field(min_length=1, max_length=200)]] = Field(
        default_factory=list,
        max_length=20,
        description=(
            "Notable property features. The more specific, the better the output. "
            "e.g., ['heated saltwater pool', 'renovated chef kitchen', 'open concept']"
        ),
        json_schema_extra={
            "example": ["pool", "renovated kitchen", "open concept", "home office"],
        },
    )
    style: ListingStyle = Field(
        default=ListingStyle.MODERN,
        description="Desired property positioning / aesthetic.",
    )
    tone: ListingTone = Field(
        default=ListingTone.PROFESSIONAL,
        description="Voice and energy of the generated copy.",
    )
    neighborhood: str | None = Field(
        default=None,
        max_length=200,
        description="Neighborhood or subdivision name for location context.",
        json_schema_extra={"example": "Barton Creek"},
    )
    agent_name: str | None = Field(
        default=None,
        max_length=200,
        description="Agent's RECO-registered name, used in sign-offs.",
    )
    brokerage: str | None = Field(
        default=None,
        max_length=200,
        description="Brokerage's RECO-registered name. RECO requires it on every ad.",
    )
    property_type: str = Field(
        default="single_family",
        max_length=50,
        description="Property type: single_family, condo, townhouse, multi_family, land.",
    )


# =============================================================================
# OUTPUT SCHEMAS
# =============================================================================

class RAGContextSummary(BaseModel):
    """
    Lightweight audit trail showing what RAG retrieved.

    Included in every response so the realtor (or developer) can see
    which reference documents influenced the output.
    """
    total_chunks_used: int = Field(
        description="Total reference chunks retrieved across all content types.",
    )
    avg_similarity: float = Field(
        description="Average cosine similarity of retrieved chunks.",
    )
    reference_styles: list[str] = Field(
        default_factory=list,
        description="Styles of the reference documents used (e.g., 'modern_farmhouse').",
    )


class ListingOutput(BaseModel):
    """
    The complete content package returned to the realtor.

    One API call → five polished pieces of content, all grounded
    in high-performing examples from the knowledge base.
    """
    mls_description: str = Field(
        description="Professional MLS listing description (150-300 words).",
    )
    instagram_caption: str = Field(
        description="Instagram caption with emojis and hashtags.",
    )
    email_subject_line: str = Field(
        description="Cold email subject line (under 50 characters).",
    )
    email_body: str = Field(
        description="Full cold email body (3-4 short paragraphs).",
    )
    key_selling_points: list[str] = Field(
        description="3-5 bullet points highlighting top features.",
    )
    rag_context: RAGContextSummary = Field(
        description="Audit trail: what references influenced the output.",
    )
    claim_check: dict[str, "ChannelClaimCheck"] | None = Field(
        default=None,
        description="Per channel (mls, instagram, email): unsupported claims found and fixed.",
    )


class ChannelClaimCheck(BaseModel):
    """What the claim checker found in one piece of copy, before and after rewriting."""
    n_claims: int
    flagged_before: list[str] = Field(description="Unsupported claims in the first draft.")
    flagged_after: list[str] = Field(description="Unsupported claims still present after rewriting.")
    rewritten: bool
    wording: list[dict] = Field(default_factory=list,
                                description="Ontario advertising-rule findings left after rewriting.")


ListingOutput.model_rebuild()
