"""
GenEstate - Virtual Staging Models

DB model for tracking staging jobs and Pydantic schemas for the API.
Each job represents one image being virtually staged through the
Detect → Prompt → Generate pipeline.
"""

import enum
import uuid
from datetime import datetime, timezone

from sqlalchemy import DateTime, ForeignKey, Integer, String, Text
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import Mapped, mapped_column

from app.database import Base


# =============================================================================
# ENUMS
# =============================================================================

class StagingStatus(str, enum.Enum):
    """Status of a staging job in the pipeline."""
    PENDING = "pending"
    DETECTING = "detecting"       # Room type detection in progress
    GENERATING = "generating"     # Image generation in progress
    COMPLETED = "completed"
    FAILED = "failed"


class StagingStyle(str, enum.Enum):
    """Interior design styles for consistent staging across a listing."""
    MODERN = "modern"
    MINIMALIST = "minimalist"
    INDUSTRIAL = "industrial"
    SCANDINAVIAN = "scandinavian"
    MID_CENTURY = "mid_century"
    FARMHOUSE = "farmhouse"
    COASTAL = "coastal"
    LUXURY = "luxury"
    CONTEMPORARY = "contemporary"
    TRADITIONAL = "traditional"


# =============================================================================
# DB MODEL
# =============================================================================

class StagingJob(Base):
    """
    A virtual staging job.

    Tracks the full lifecycle of one image through the
    Vision-First staging pipeline:
      1. Upload original room photo
      2. Gemini Vision detects room type
      3. Strict prompt is constructed
      4. Image generation produces staged result
      5. Result saved to Supabase Storage
    """

    __tablename__ = "staging_jobs"

    id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        primary_key=True,
        default=uuid.uuid4,
    )

    # Link to the user who requested this
    user_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("users.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )

    # --- Pipeline state ---
    status: Mapped[str] = mapped_column(
        String(20),
        default=StagingStatus.PENDING.value,
        nullable=False,
    )

    # --- Input ---
    original_image_url: Mapped[str] = mapped_column(
        String(2000),
        nullable=False,
    )
    style: Mapped[str] = mapped_column(
        String(50),
        nullable=False,
    )

    # --- Detection result ---
    detected_room_type: Mapped[str | None] = mapped_column(
        String(100),
        nullable=True,
    )

    # --- Prompt used for generation ---
    prompt: Mapped[str | None] = mapped_column(
        Text,
        nullable=True,
    )

    # --- Output ---
    generated_image_url: Mapped[str | None] = mapped_column(
        String(2000),
        nullable=True,
    )

    # --- Error tracking ---
    error_message: Mapped[str | None] = mapped_column(
        Text,
        nullable=True,
    )

    # --- Credits charged ---
    credits_charged: Mapped[int] = mapped_column(
        Integer,
        default=5,
        nullable=False,
    )

    # Timestamps
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        default=lambda: datetime.now(timezone.utc),
    )
    completed_at: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True),
        nullable=True,
    )

    def __repr__(self) -> str:
        return (
            f"<StagingJob(id={self.id}, status={self.status}, "
            f"style={self.style}, room={self.detected_room_type})>"
        )
