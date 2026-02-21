"""
GenEstate — Knowledge Base Schemas

Pydantic request/response models for the Knowledge Base (RAG) feature.
"""

from pydantic import BaseModel, Field

from app.models.knowledge import DocType


# =============================================================================
# REQUESTS
# =============================================================================

class TextIngestRequest(BaseModel):
    """Request body for ingesting raw text."""
    content: str = Field(
        ...,
        min_length=10,
        description="The text content to ingest into the knowledge base.",
    )
    doc_type: DocType = Field(
        ...,
        description="Classification of this document.",
    )
    metadata: dict = Field(
        default_factory=dict,
        description="Optional metadata (source, market_area, style, etc.).",
    )


class SearchRequest(BaseModel):
    """Request body for searching the knowledge base."""
    query: str = Field(
        ...,
        min_length=3,
        description="Natural language search query.",
    )
    doc_type: DocType | None = Field(
        default=None,
        description="Optional filter by document type.",
    )
    top_k: int = Field(
        default=5,
        ge=1,
        le=20,
        description="Number of results to return.",
    )


# =============================================================================
# RESPONSES
# =============================================================================

class IngestResponse(BaseModel):
    """Response after successful ingestion."""
    message: str
    chunks_created: int
    document_ids: list[str]
    doc_type: str
    storage_url: str | None = None


class SearchResult(BaseModel):
    """A single search result."""
    id: str
    content: str
    doc_type: str
    metadata: dict
    similarity: float


class SearchResponse(BaseModel):
    """Response for a search query."""
    query: str
    results: list[SearchResult]
    total_results: int


class StatsResponse(BaseModel):
    """Knowledge base statistics."""
    total_documents: int
    by_type: dict[str, int]


class DeleteResponse(BaseModel):
    """Response after deletion."""
    message: str
    deleted: bool | int
