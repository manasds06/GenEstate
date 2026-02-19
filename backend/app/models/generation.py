"""
GenEstate - Generation Model

Stores saved listing generations. Users explicitly save results
they want to keep — generations are NOT auto-saved.

Each generation captures the full input + output so users can
revisit, re-use, or reference past content.
"""

import uuid
from datetime import datetime, timezone

from sqlalchemy import DateTime, Float, ForeignKey, Integer, String, Text
from sqlalchemy.dialects.postgresql import UUID, JSONB
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database import Base


class Generation(Base):
    """
    A saved listing generation.

    Stores the complete input parameters and all generated content
    (MLS, Instagram, Email, Key Points) for future reference.
    """

    __tablename__ = "generations"

    id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        primary_key=True,
        default=uuid.uuid4,
    )

    # Link to the user who generated this
    user_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("users.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )

    # --- Input data (what the user submitted) ---
    address: Mapped[str] = mapped_column(String(500), nullable=False)
    price: Mapped[int] = mapped_column(Integer, nullable=False)
    bedrooms: Mapped[int] = mapped_column(Integer, nullable=False)
    bathrooms: Mapped[float] = mapped_column(Float, nullable=False)
    sqft: Mapped[int] = mapped_column(Integer, nullable=False)
    style: Mapped[str] = mapped_column(String(50), nullable=True)
    tone: Mapped[str] = mapped_column(String(50), nullable=True)
    features: Mapped[dict | None] = mapped_column(JSONB, nullable=True)  # list of strings

    # --- Generated output ---
    mls_description: Mapped[str] = mapped_column(Text, nullable=False)
    instagram_caption: Mapped[str] = mapped_column(Text, nullable=False)
    email_subject_line: Mapped[str] = mapped_column(String(500), nullable=False)
    email_body: Mapped[str | None] = mapped_column(Text, nullable=True)
    key_selling_points: Mapped[dict] = mapped_column(JSONB, nullable=False)  # list of strings

    # --- Staging images (optional) ---
    # Format: [{"original_url": "...", "staged_url": "...", "style": "modern", "room_type": "Living Room"}, ...]
    staging_images: Mapped[dict | None] = mapped_column(JSONB, nullable=True)

    # Timestamps
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        default=lambda: datetime.now(timezone.utc),
    )

    def __repr__(self) -> str:
        return (
            f"<Generation(id={self.id}, address={self.address}, "
            f"user_id={self.user_id})>"
        )
