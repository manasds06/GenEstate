"""
GenEstate - Knowledge Document Model

SQLAlchemy ORM model for the RAG vector store.
Each row represents one chunk of a source document with its embedding.

Mirrors the schema defined in db/setup.sql.
"""

import enum
import uuid
from datetime import datetime, timezone

from pgvector.sqlalchemy import Vector
from sqlalchemy import (
    DateTime,
    Enum,
    Index,
    String,
    Text,
)
from sqlalchemy.dialects.postgresql import JSONB, UUID
from sqlalchemy.orm import Mapped, mapped_column

from app.database import Base


# -----------------------------------------------------------------------------
# Document Type Enum
# -----------------------------------------------------------------------------
class DocType(str, enum.Enum):
    """
    Classification of knowledge documents.
    Controls which context gets retrieved for each AI feature.
    """
    MLS_DESCRIPTION = "mls_description"         # High-performing MLS listings
    INSTAGRAM_CAPTION = "instagram_caption"     # Engaging social media captions
    COLD_EMAIL = "cold_email"                   # Proven agent outreach templates
    STAGING_GUIDE = "staging_guide"             # Style guides (Modern, Scandi, etc.)
    MARKET_REPORT = "market_report"             # Neighborhood/market data (TRREB/CREA)
    MARKET_TRENDS = "market_trends"             # Time-series snapshots (rates, prices)
    COMPARABLE_DATA = "comparable_data"         # Property-level comps (Zillow)
    HOA_DOCUMENT = "hoa_document"               # HOA rules, CC&Rs, restrictions
    PROPERTY_DATA = "property_data"             # CSV-ingested property records


# -----------------------------------------------------------------------------
# Knowledge Document ORM Model
# -----------------------------------------------------------------------------
class KnowledgeDocument(Base):
    """
    A single chunk of a knowledge document with its embedding vector.

    This is the core table for the RAG pipeline:
      1. Documents are chunked and embedded during ingestion
      2. User queries are embedded and compared via cosine similarity
      3. Top-k matching chunks are retrieved as context for Gemini Pro

    Attributes:
        id:         Unique identifier (UUID v4)
        content:    The actual text content of this chunk
        embedding:  3072-dimensional vector from gemini-embedding-001
        doc_type:       Classification enum for filtering retrieval
        doc_metadata:   Flexible JSONB for source file, market area, style, etc.
        created_at: When this chunk was ingested
        updated_at: Auto-updated on modification
    """

    __tablename__ = "knowledge_documents"

    # Primary key
    id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        primary_key=True,
        default=uuid.uuid4,
    )

    # Text content of this chunk
    content: Mapped[str] = mapped_column(
        Text,
        nullable=False,
    )

    # 3072-dim embedding vector (Google gemini-embedding-001)
    embedding = mapped_column(
        Vector(3072),
        nullable=False,
    )

    # Document classification for filtered retrieval
    doc_type: Mapped[str] = mapped_column(
        String(50),
        nullable=False,
        index=True,
    )

    # Flexible metadata (source_file, market_area, style, price_range, etc.)
    # Named 'doc_metadata' in Python to avoid collision with SQLAlchemy's Base.metadata
    doc_metadata: Mapped[dict] = mapped_column(
        "metadata",
        JSONB,
        default=dict,
        server_default="{}",
    )

    # Timestamps
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        default=lambda: datetime.now(timezone.utc),
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        default=lambda: datetime.now(timezone.utc),
        onupdate=lambda: datetime.now(timezone.utc),
    )

    # -------------------------------------------------------------------------
    # Indexes (mirrors setup.sql)
    # -------------------------------------------------------------------------
    __table_args__ = (
        # GIN index on metadata JSONB for flexible queries
        Index(
            "idx_knowledge_metadata",
            "metadata",
            postgresql_using="gin",
        ),
    )

    def __repr__(self) -> str:
        preview = self.content[:50] + "..." if len(self.content) > 50 else self.content
        return f"<KnowledgeDocument(id={self.id}, type={self.doc_type}, content='{preview}')>"
