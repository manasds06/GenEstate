"""
GenEstate — Staging Schemas

Pydantic response models for the Virtual Staging feature.
"""

from pydantic import BaseModel


class StagingJobResponse(BaseModel):
    """Response for a single staging job."""
    id: str
    status: str
    style: str
    detected_room_type: str | None
    original_image_url: str
    generated_image_url: str | None
    error_message: str | None
    credits_charged: int
    created_at: str
    completed_at: str | None


class StagingJobSummary(BaseModel):
    """Compact summary for listing jobs."""
    id: str
    status: str
    style: str
    detected_room_type: str | None
    original_image_url: str
    generated_image_url: str | None
    created_at: str
