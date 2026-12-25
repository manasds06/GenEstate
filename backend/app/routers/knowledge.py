"""
GenEstate - Knowledge Base Admin Router

API endpoints for managing the RAG knowledge base:
  - Ingest documents (text, PDF, CSV) into the vector store
  - Search/retrieve documents for testing retrieval quality
  - View knowledge base stats
  - Delete documents by ID or type

The knowledge base is shared: its examples go into every user's prompts. So
these endpoints are limited to the accounts in ADMIN_EMAILS.
"""

import logging
from uuid import UUID

from fastapi import (
    APIRouter,
    Depends,
    File,
    Form,
    HTTPException,
    Query,
    UploadFile,
    status,
)
from sqlalchemy.ext.asyncio import AsyncSession

from app.database import get_db
from app.dependencies import require_admin
from app.models.knowledge import DocType
from app.models.user import User
from app.models.schemas.knowledge import (
    TextIngestRequest,
    SearchRequest,
    IngestResponse,
    SearchResult,
    SearchResponse,
    StatsResponse,
    DeleteResponse,
)
from app.services import knowledge_base, storage
from app.services.gemini import AIServiceError

logger = logging.getLogger("genestate.routers.knowledge")

MAX_FILE_SIZE = 10 * 1024 * 1024  # 10 MB

router = APIRouter(
    prefix="/api/v1/knowledge",
    tags=["Knowledge Base"],
)


# =============================================================================
# INGEST ENDPOINTS
# =============================================================================

@router.post(
    "/ingest/text",
    response_model=IngestResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Ingest raw text",
    description="Chunk, embed, and store raw text in the knowledge base.",
)
async def ingest_text(
    request: TextIngestRequest,
    user: User = Depends(require_admin),
    db: AsyncSession = Depends(get_db, scope="function"),
) -> IngestResponse:
    """
    Ingest raw text into the knowledge base.

    The text is chunked, embedded, and stored in pgvector.
    Each chunk becomes a separate knowledge document.
    """
    try:
        doc_ids = await knowledge_base.ingest_text(
            db=db,
            content=request.content,
            doc_type=request.doc_type,
            metadata={
                **request.metadata,
                "ingested_by": str(user.id),
                "source": "manual_text",
            },
        )

        return IngestResponse(
            message=f"Successfully ingested text as {request.doc_type.value}",
            chunks_created=len(doc_ids),
            document_ids=[str(id) for id in doc_ids],
            doc_type=request.doc_type.value,
        )

    except (HTTPException, AIServiceError):
        raise
    except ValueError as e:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=str(e),
        )
    except Exception as e:
        logger.error(f"Text ingestion failed: {e}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Text ingestion failed. Please try again.",
        )


@router.post(
    "/ingest/file",
    response_model=IngestResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Ingest a PDF or CSV file",
    description="Upload a file, store it in Supabase Storage, then ingest its contents.",
)
async def ingest_file(
    file: UploadFile = File(
        ...,
        description="PDF or CSV file to ingest.",
    ),
    doc_type: DocType = Form(
        ...,
        description="Classification for this document.",
    ),
    metadata: str = Form(
        default="{}",
        description='Optional metadata as JSON string (e.g., \'{"market_area": "Austin"}\')',
    ),
    user: User = Depends(require_admin),
    db: AsyncSession = Depends(get_db, scope="function"),
) -> IngestResponse:
    """
    Ingest a PDF or CSV file into the knowledge base.

    Flow:
      1. Upload the raw file to Supabase Storage (backup)
      2. Extract text from PDF/CSV
      3. Chunk, embed, and store in pgvector
    """
    # Validate file type
    if not file.filename:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="No filename provided.",
        )

    extension = file.filename.rsplit(".", 1)[-1].lower() if "." in file.filename else ""
    if extension not in ("pdf", "csv"):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Unsupported file type: .{extension}. Only PDF and CSV are supported.",
        )

    try:
        import json
        meta = json.loads(metadata) if metadata else {}
    except json.JSONDecodeError:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid metadata JSON.",
        )
    if not isinstance(meta, dict):
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "Metadata must be a JSON object.")

    try:
        # Read file bytes
        file_bytes = await file.read(MAX_FILE_SIZE + 1)
        if len(file_bytes) > MAX_FILE_SIZE:
            raise ValueError("File too large. Maximum size is 10MB.")

        # Step 1: Store the raw file in Supabase Storage
        storage_path = storage.generate_storage_path(
            prefix="documents",
            owner_id=str(user.id),
            filename=file.filename,
        )
        storage_url = await storage.upload_bytes(
            file_bytes=file_bytes,
            destination_path=storage_path,
            content_type=file.content_type or "application/octet-stream",
        )

        # Step 2: Ingest based on file type
        enriched_meta = {
            **meta,
            "ingested_by": str(user.id),
            "source_file": file.filename,
            "storage_url": storage_url,
            "source_format": extension,
        }

        if extension == "pdf":
            doc_ids = await knowledge_base.ingest_pdf(
                db=db,
                file_bytes=file_bytes,
                doc_type=doc_type,
                metadata=enriched_meta,
            )
        else:  # csv
            doc_ids = await knowledge_base.ingest_csv(
                db=db,
                file_bytes=file_bytes,
                doc_type=doc_type,
                metadata=enriched_meta,
            )

        return IngestResponse(
            message=f"Successfully ingested {file.filename} as {doc_type.value}",
            chunks_created=len(doc_ids),
            document_ids=[str(id) for id in doc_ids],
            doc_type=doc_type.value,
            storage_url=storage_url,
        )

    except (HTTPException, AIServiceError):
        raise
    except ValueError as e:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=str(e),
        )
    except Exception as e:
        logger.error(f"File ingestion failed: {e}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="File ingestion failed. Please try again.",
        )


# =============================================================================
# SEARCH / RETRIEVAL ENDPOINT
# =============================================================================

@router.post(
    "/search",
    response_model=SearchResponse,
    summary="Search the knowledge base",
    description="Semantic search across stored knowledge documents.",
)
async def search_knowledge(
    request: SearchRequest,
    user: User = Depends(require_admin),
    db: AsyncSession = Depends(get_db, scope="function"),
) -> SearchResponse:
    """
    Search the knowledge base using semantic similarity.

    This endpoint is useful for:
      - Testing retrieval quality after ingesting documents
      - Debugging which context the RAG pipeline will find
      - Exploring the knowledge base
    """
    try:
        results = await knowledge_base.retrieve(
            db=db,
            query=request.query,
            doc_type=request.doc_type,
            top_k=request.top_k,
        )

        return SearchResponse(
            query=request.query,
            results=[SearchResult(**r) for r in results],
            total_results=len(results),
        )

    except AIServiceError:
        raise
    except Exception as e:
        logger.error(f"Search failed: {e}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Search failed. Please try again.",
        )


# =============================================================================
# STATS ENDPOINT
# =============================================================================

@router.get(
    "/stats",
    response_model=StatsResponse,
    summary="Knowledge base statistics",
    description="Get a breakdown of document counts by type.",
)
async def get_stats(
    user: User = Depends(require_admin),
    db: AsyncSession = Depends(get_db, scope="function"),
) -> StatsResponse:
    """Get knowledge base statistics — total docs and per-type breakdown."""
    try:
        stats = await knowledge_base.get_stats(db)
        return StatsResponse(**stats)

    except Exception as e:
        logger.error(f"Stats query failed: {e}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Failed to retrieve stats.",
        )


# =============================================================================
# DELETE ENDPOINTS
# =============================================================================

@router.delete(
    "/{document_id}",
    response_model=DeleteResponse,
    summary="Delete a knowledge document",
    description="Remove a specific knowledge document by its UUID.",
)
async def delete_document(
    document_id: UUID,
    user: User = Depends(require_admin),
    db: AsyncSession = Depends(get_db, scope="function"),
) -> DeleteResponse:
    """Delete a single knowledge document by ID."""
    try:
        deleted = await knowledge_base.delete_document(db, document_id)

        if not deleted:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail=f"Document {document_id} not found.",
            )

        return DeleteResponse(
            message=f"Document {document_id} deleted.",
            deleted=True,
        )

    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Delete failed: {e}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Delete failed. Please try again.",
        )


@router.delete(
    "/type/{doc_type}",
    response_model=DeleteResponse,
    summary="Delete all documents of a type",
    description="Purge all knowledge documents of a specific type (e.g., for re-ingestion).",
)
async def delete_by_type(
    doc_type: DocType,
    user: User = Depends(require_admin),
    db: AsyncSession = Depends(get_db, scope="function"),
) -> DeleteResponse:
    """
    Delete ALL documents of a specific type.

    Useful for re-ingesting an entire category with updated content.
    """
    try:
        count = await knowledge_base.delete_by_doc_type(db, doc_type)

        return DeleteResponse(
            message=f"Deleted {count} documents of type '{doc_type.value}'.",
            deleted=count,
        )

    except Exception as e:
        logger.error(f"Bulk delete failed: {e}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Bulk delete failed. Please try again.",
        )
