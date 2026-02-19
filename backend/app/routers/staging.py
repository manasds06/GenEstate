"""
GenEstate - Virtual Staging Router

POST /api/v1/staging/generate
  - Accept: image file (multipart) + style selection
  - Cost: 5 credits
  - Pipeline: Detect room → Build prompt → Generate staged image
  - Return: Job details with both original and staged image URLs

GET /api/v1/staging/jobs
  - List all staging jobs for the authenticated user

GET /api/v1/staging/jobs/{job_id}
  - Get details of a specific staging job
"""

import logging
from uuid import uuid4

from fastapi import APIRouter, Depends, File, Form, HTTPException, UploadFile, status
from pydantic import BaseModel
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.database import get_db
from app.dependencies import check_credits, get_current_user
from app.models.staging import StagingJob, StagingStatus, StagingStyle
from app.models.user import User
from app.services.staging import process_staging_job

logger = logging.getLogger("genestate.routers.staging")


# =============================================================================
# RESPONSE SCHEMAS
# =============================================================================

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


# =============================================================================
# ALLOWED IMAGE TYPES
# =============================================================================
ALLOWED_CONTENT_TYPES = {
    "image/jpeg",
    "image/jpg",
    "image/png",
    "image/webp",
}

MAX_FILE_SIZE = 10 * 1024 * 1024  # 10 MB


# =============================================================================
# ROUTER
# =============================================================================

router = APIRouter(
    prefix="/api/v1/staging",
    tags=["Virtual Staging"],
)


# =============================================================================
# POST /generate — Run the staging pipeline
# =============================================================================

@router.post(
    "/generate",
    response_model=StagingJobResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Generate a virtually staged image",
    description=(
        "Upload a room photo and select a design style. "
        "The AI will auto-detect the room type and generate "
        "a photorealistic staged version. Costs 5 credits."
    ),
    dependencies=[Depends(check_credits(5))],
)
async def generate_staging(
    file: UploadFile = File(
        ...,
        description="Room photograph (JPEG, PNG, or WebP, max 10MB)",
    ),
    style: str = Form(
        default="modern",
        description="Design style for staging",
    ),
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """
    Run the Vision-First virtual staging pipeline.

    1. Validates the uploaded image
    2. Creates a StagingJob record
    3. Detects room type via Gemini Vision
    4. Generates staged image via Gemini Image
    5. Saves both images to Supabase Storage
    6. Returns the completed job with URLs
    """
    # -------------------------------------------------------------------------
    # Validate file
    # -------------------------------------------------------------------------
    if file.content_type not in ALLOWED_CONTENT_TYPES:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=(
                f"Unsupported file type: {file.content_type}. "
                f"Allowed: JPEG, PNG, WebP."
            ),
        )

    file_bytes = await file.read()

    if len(file_bytes) > MAX_FILE_SIZE:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"File too large. Maximum size is 10MB.",
        )

    if not file_bytes:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Uploaded file is empty.",
        )

    # -------------------------------------------------------------------------
    # Validate style
    # -------------------------------------------------------------------------
    valid_styles = [s.value for s in StagingStyle]
    if style not in valid_styles:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=(
                f"Invalid style '{style}'. "
                f"Valid options: {', '.join(valid_styles)}"
            ),
        )

    # -------------------------------------------------------------------------
    # Create job record
    # -------------------------------------------------------------------------
    job_id = uuid4()
    job = StagingJob(
        id=job_id,
        user_id=user.id,
        status=StagingStatus.PENDING.value,
        original_image_url="",  # will be set during processing
        style=style,
        credits_charged=5,
    )
    db.add(job)
    await db.flush()

    logger.info(
        f"🎨 Staging job created: {job_id} | "
        f"user={user.email} | style={style}"
    )

    # -------------------------------------------------------------------------
    # Run the pipeline (synchronous within this request)
    # -------------------------------------------------------------------------
    try:
        job = await process_staging_job(
            job_id=job_id,
            file_bytes=file_bytes,
            style=style,
            db=db,
        )
    except Exception as e:
        logger.error(f"Staging pipeline failed for job {job_id}: {e}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Staging failed: {str(e)}",
        )

    return StagingJobResponse(
        id=str(job.id),
        status=job.status,
        style=job.style,
        detected_room_type=job.detected_room_type,
        original_image_url=job.original_image_url,
        generated_image_url=job.generated_image_url,
        error_message=job.error_message,
        credits_charged=job.credits_charged,
        created_at=job.created_at.isoformat(),
        completed_at=job.completed_at.isoformat() if job.completed_at else None,
    )


# =============================================================================
# GET /jobs — List user's staging jobs
# =============================================================================

@router.get(
    "/jobs",
    response_model=list[StagingJobSummary],
    summary="List staging jobs",
    description="Get all staging jobs for the authenticated user.",
)
async def list_staging_jobs(
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """List all staging jobs for the current user, newest first."""
    result = await db.execute(
        select(StagingJob)
        .where(StagingJob.user_id == user.id)
        .order_by(StagingJob.created_at.desc())
    )
    jobs = result.scalars().all()

    return [
        StagingJobSummary(
            id=str(j.id),
            status=j.status,
            style=j.style,
            detected_room_type=j.detected_room_type,
            original_image_url=j.original_image_url,
            generated_image_url=j.generated_image_url,
            created_at=j.created_at.isoformat(),
        )
        for j in jobs
    ]


# =============================================================================
# GET /jobs/{job_id} — Get single job details
# =============================================================================

@router.get(
    "/jobs/{job_id}",
    response_model=StagingJobResponse,
    summary="Get staging job details",
)
async def get_staging_job(
    job_id: str,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Get details of a specific staging job."""
    from uuid import UUID as UUIDType
    try:
        job_uuid = UUIDType(job_id)
    except ValueError:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid job ID format.",
        )

    result = await db.execute(
        select(StagingJob).where(
            StagingJob.id == job_uuid,
            StagingJob.user_id == user.id,
        )
    )
    job = result.scalar_one_or_none()

    if not job:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Staging job not found.",
        )

    return StagingJobResponse(
        id=str(job.id),
        status=job.status,
        style=job.style,
        detected_room_type=job.detected_room_type,
        original_image_url=job.original_image_url,
        generated_image_url=job.generated_image_url,
        error_message=job.error_message,
        credits_charged=job.credits_charged,
        created_at=job.created_at.isoformat(),
        completed_at=job.completed_at.isoformat() if job.completed_at else None,
    )
