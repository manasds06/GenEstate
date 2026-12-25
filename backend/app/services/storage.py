"""
GenEstate - Supabase Storage Service

Handles file uploads and downloads to Supabase Storage buckets.
Used for storing:
  - Raw PDF/CSV documents uploaded for RAG ingestion
  - Original room photos for virtual staging
  - AI-generated staged images
  - CMA report exports

All files are stored in the configured bucket (SUPABASE_BUCKET_NAME)
and organized by path prefix:
  - documents/{user_id}/    → Uploaded PDFs, CSVs
  - staging/input/{job_id}/ → Raw room photos
  - staging/output/{job_id}/→ Staged images
  - reports/{user_id}/      → Generated CMA reports
"""

import asyncio
import logging
import re
from uuid import uuid4

from supabase import create_client, Client
from fastapi import HTTPException, status

from app.config import get_settings

logger = logging.getLogger("genestate.storage")
settings = get_settings()

# -----------------------------------------------------------------------------
# Supabase Client (singleton)
# -----------------------------------------------------------------------------
_supabase_client: Client | None = None


def _get_supabase() -> Client:
    """
    Get or create the Supabase client singleton.

    Uses the service role key (if configured) to bypass RLS on storage
    operations. Falls back to the anon key otherwise.
    """
    global _supabase_client
    if _supabase_client is None:
        # Prefer service role key for storage (bypasses RLS)
        key = settings.SUPABASE_SERVICE_ROLE_KEY or settings.SUPABASE_KEY
        _supabase_client = create_client(
            settings.SUPABASE_URL,
            key,
        )
        logger.info("✅ Supabase client initialized (storage)")
    return _supabase_client


# =============================================================================
# FILE UPLOAD
# =============================================================================

async def upload_bytes(
    file_bytes: bytes,
    destination_path: str,
    content_type: str = "application/octet-stream",
) -> str:
    """
    Upload raw bytes to Supabase Storage and return the public URL.

    Useful for programmatically generated content (staged images, reports)
    where you have bytes but no UploadFile object.

    Args:
        file_bytes:       Raw file content.
        destination_path: Path within the bucket.
        content_type:     MIME type of the file.

    Returns:
        Public URL string.
    """
    try:
        client = _get_supabase()
        bucket = settings.SUPABASE_BUCKET_NAME

        response = await asyncio.to_thread(client.storage.from_(bucket).upload,
            path=destination_path,
            file=file_bytes,
            file_options={
                "content-type": content_type,
                "upsert": "true",
            },
        )

        public_url = client.storage.from_(bucket).get_public_url(destination_path)

        logger.info(
            f"📤 Uploaded bytes: {destination_path} "
            f"({len(file_bytes)} bytes, {content_type})"
        )

        return public_url

    except Exception as e:
        logger.error(f"Bytes upload failed: {e}")
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail="File upload failed. Please try again.",
        )


# =============================================================================
# FILE DELETION
# =============================================================================

async def delete_file(path: str) -> bool:
    """
    Delete a file from Supabase Storage.

    Args:
        path: The file path within the bucket.

    Returns:
        True if deletion succeeded.
    """
    try:
        client = _get_supabase()
        bucket = settings.SUPABASE_BUCKET_NAME

        await asyncio.to_thread(client.storage.from_(bucket).remove, [path])

        logger.info(f"🗑️ Deleted file: {path}")
        return True

    except Exception as e:
        logger.error(f"File deletion failed: {e}")
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail="File deletion failed. Please try again.",
        )


# =============================================================================
# FILE DOWNLOAD
# =============================================================================

async def download_file(path: str) -> bytes:
    """
    Download a file's content from Supabase Storage.

    Useful for re-processing stored files (e.g., re-ingesting a PDF
    with updated chunking settings).

    Args:
        path: The file path within the bucket.

    Returns:
        File content as bytes.
    """
    try:
        client = _get_supabase()
        bucket = settings.SUPABASE_BUCKET_NAME

        response = await asyncio.to_thread(client.storage.from_(bucket).download, path)

        logger.info(f"📥 Downloaded file: {path} ({len(response)} bytes)")
        return response

    except Exception as e:
        logger.error(f"File download failed: {e}")
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail="File download failed. Please try again.",
        )


# =============================================================================
# UTILITIES
# =============================================================================

def generate_storage_path(
    prefix: str,
    owner_id: str,
    filename: str,
) -> str:
    """
    Generate a consistent, collision-free storage path.

    Format: {prefix}/{owner_id}/{uuid}_{filename}

    Args:
        prefix:   Path prefix (e.g., "documents", "staging/input").
        owner_id: User ID or job ID that owns this file.
        filename: Original filename.

    Returns:
        Full storage path string.

    Example:
        path = generate_storage_path("documents", "user-123", "contract.pdf")
        # → "documents/user-123/a1b2c3d4_contract.pdf"
    """
    unique_id = uuid4().hex[:8]
    safe_filename = re.sub(r"[^a-z0-9._-]+", "_", filename.lower())[-100:]
    return f"{prefix}/{owner_id}/{unique_id}_{safe_filename}"
