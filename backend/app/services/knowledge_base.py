"""
GenEstate - Knowledge Base Service

The core RAG engine. Handles the full pipeline:
  1. EMBED:    Convert text → 3072-dim vector via Google gemini-embedding-001
  2. CHUNK:    Split documents into overlapping chunks for better retrieval
  3. INGEST:   Chunk + embed + store in pgvector
  4. RETRIEVE: Semantic search with metadata filtering

This is a CUSTOM RAG implementation — no LangChain chains.
We control every step explicitly for transparency and debuggability.
"""

import io
import logging
from collections import OrderedDict
from uuid import UUID, uuid4

from pypdf import PdfReader
from langchain_text_splitters import RecursiveCharacterTextSplitter
from sqlalchemy import delete, select, text
from sqlalchemy.ext.asyncio import AsyncSession

from app.config import get_settings
from app.models.knowledge import DocType, KnowledgeDocument
from app.services.gemini import ai_error, client

logger = logging.getLogger("genestate.knowledge_base")
settings = get_settings()

# One listing searches with the same text three times, and the market query never
# changes. Remembering recent query embeddings saves those API calls.
_query_cache: OrderedDict[str, list[float]] = OrderedDict()
_QUERY_CACHE_SIZE = 64


# =============================================================================
# 1. TEXT EXTRACTION
# =============================================================================

def extract_text_from_pdf(file_bytes: bytes) -> str:
    """
    Extract all text content from a PDF file.

    Args:
        file_bytes: Raw PDF file content as bytes.

    Returns:
        Concatenated text from all pages, separated by newlines.

    Raises:
        ValueError: If the PDF is empty or unreadable.
    """
    try:
        reader = PdfReader(io.BytesIO(file_bytes))
        pages_text = []
        for page in reader.pages:
            page_text = page.extract_text()
            if page_text:
                pages_text.append(page_text.strip())

        full_text = "\n\n".join(pages_text)
        if not full_text.strip():
            raise ValueError("PDF contained no extractable text.")
        return full_text

    except Exception as e:
        logger.error(f"PDF extraction failed: {e}")
        raise ValueError(f"Failed to extract text from PDF: {e}")


def extract_text_from_csv(file_bytes: bytes) -> str:
    """
    Extract text from a CSV file for embedding.

    Converts each row into a natural language sentence so embeddings
    capture the semantic meaning, not just raw numbers.

    Args:
        file_bytes: Raw CSV file content as bytes.

    Returns:
        Natural language representation of the CSV data.

    TODO (Phase 3 - Market Analysis):
        - Currently converts rows to "Column: Value" format
        - Future: Use pandas for smarter column-aware formatting
        - Future: Support typed parsing (dates, currencies, sqft)
        - Future: Generate per-property summaries for richer embeddings
    """
    import pandas as pd

    try:
        df = pd.read_csv(io.BytesIO(file_bytes))

        if df.empty:
            raise ValueError("CSV file is empty.")

        # Convert each row to a readable string
        # e.g., "Address: 123 Main St | Price: $450,000 | Beds: 3 | ..."
        rows_text = []
        columns = df.columns.tolist()

        for _, row in df.iterrows():
            row_parts = [f"{col}: {row[col]}" for col in columns if pd.notna(row[col])]
            rows_text.append(" | ".join(row_parts))

        return "\n".join(rows_text)

    except Exception as e:
        logger.error(f"CSV extraction failed: {e}")
        raise ValueError(f"Failed to extract text from CSV: {e}")


# =============================================================================
# 2. CHUNKING
# =============================================================================

def chunk_text(text: str) -> list[str]:
    """
    Split text into overlapping chunks for embedding.

    Uses RecursiveCharacterTextSplitter which tries to split on natural
    boundaries (paragraphs → sentences → words) before falling back to
    character count.

    Overlap ensures context isn't lost at chunk boundaries — if a key
    fact spans two paragraphs, the overlap captures it in at least one chunk.

    Args:
        text: The full document text to chunk.

    Returns:
        List of text chunks, each approximately RAG_CHUNK_SIZE tokens.
    """
    splitter = RecursiveCharacterTextSplitter(
        chunk_size=settings.RAG_CHUNK_SIZE * 4,    # ~4 chars per token
        chunk_overlap=settings.RAG_CHUNK_OVERLAP * 4,
        length_function=len,
        separators=["\n\n", "\n", ". ", " ", ""],
    )
    chunks = splitter.split_text(text)

    logger.info(f"📄 Split text into {len(chunks)} chunks "
                f"(chunk_size={settings.RAG_CHUNK_SIZE}, "
                f"overlap={settings.RAG_CHUNK_OVERLAP})")
    return chunks


# =============================================================================
# 3. EMBEDDING
# =============================================================================

async def embed_text(text: str) -> list[float]:
    """
    Generate a 3072-dimensional embedding vector for a text string.

    Uses Google's gemini-embedding-001 model. This is the SAME model used
    for both ingestion (storing documents) and retrieval (embedding queries),
    which ensures vectors are in the same semantic space.

    Args:
        text: The text to embed (chunk or query).

    Returns:
        3072-dimensional float vector.

    Raises:
        AIServiceError: If the embedding API call fails.
    """
    try:
        result = await client.aio.models.embed_content(
            model=settings.EMBEDDING_MODEL,
            contents=text,
        )
        return result.embeddings[0].values

    except Exception as e:
        raise ai_error(e, "Embedding") from e


async def embed_query(query: str) -> list[float]:
    """
    Generate an embedding for a search query, reusing recent ones.

    Args:
        query: The user's search query.

    Returns:
        3072-dimensional float vector.
    """
    if query in _query_cache:
        _query_cache.move_to_end(query)
        return _query_cache[query]

    try:
        result = await client.aio.models.embed_content(
            model=settings.EMBEDDING_MODEL,
            contents=query,
        )
        embedding = result.embeddings[0].values

    except Exception as e:
        raise ai_error(e, "Query embedding") from e

    _query_cache[query] = embedding
    if len(_query_cache) > _QUERY_CACHE_SIZE:
        _query_cache.popitem(last=False)
    return embedding


# =============================================================================
# 4. INGESTION (Chunk → Embed → Store)
# =============================================================================

async def ingest_text(
    db: AsyncSession,
    content: str,
    doc_type: DocType,
    metadata: dict | None = None,
) -> list[UUID]:
    """
    Full ingestion pipeline: chunk text, embed each chunk, store in pgvector.

    This is the main entry point for adding knowledge to the RAG system.
    It handles the complete flow:
      1. Split the document into overlapping chunks
      2. Generate an embedding for each chunk
      3. Store each chunk + embedding + metadata in the database

    Args:
        db:       Async database session.
        content:  The full text to ingest.
        doc_type: Classification (e.g., DocType.MLS_DESCRIPTION).
        metadata: Optional dict with source info (file name, market area, etc.).

    Returns:
        List of UUIDs for the created knowledge document records.
    """
    meta = metadata or {}
    chunks = chunk_text(content)
    created_ids: list[UUID] = []

    for i, chunk in enumerate(chunks):
        # Generate embedding for this chunk
        embedding = await embed_text(chunk)

        # Create the database record
        doc = KnowledgeDocument(
            id=uuid4(),  # set here: the column default only applies at flush
            content=chunk,
            embedding=embedding,
            doc_type=doc_type.value,
            doc_metadata={
                **meta,
                "chunk_index": i,
                "total_chunks": len(chunks),
            },
        )
        db.add(doc)
        created_ids.append(doc.id)

    # Flush to assign IDs (actual commit handled by get_db dependency)
    await db.flush()

    logger.info(
        f"✅ Ingested {len(chunks)} chunks as '{doc_type.value}' "
        f"(metadata: {meta})"
    )
    return created_ids


async def ingest_pdf(
    db: AsyncSession,
    file_bytes: bytes,
    doc_type: DocType,
    metadata: dict | None = None,
) -> list[UUID]:
    """
    Ingest a PDF document: extract text → chunk → embed → store.

    Args:
        db:         Async database session.
        file_bytes: Raw PDF file bytes.
        doc_type:   Document classification.
        metadata:   Optional source info.

    Returns:
        List of UUIDs for created records.
    """
    text = extract_text_from_pdf(file_bytes)
    meta = {**(metadata or {}), "source_format": "pdf"}
    return await ingest_text(db, text, doc_type, meta)


async def ingest_csv(
    db: AsyncSession,
    file_bytes: bytes,
    doc_type: DocType,
    metadata: dict | None = None,
) -> list[UUID]:
    """
    Ingest a CSV file: extract text → chunk → embed → store.

    Each row is converted to natural language before embedding.

    Args:
        db:         Async database session.
        file_bytes: Raw CSV file bytes.
        doc_type:   Document classification.
        metadata:   Optional source info.

    Returns:
        List of UUIDs for created records.
    """
    text = extract_text_from_csv(file_bytes)
    meta = {**(metadata or {}), "source_format": "csv"}
    return await ingest_text(db, text, doc_type, meta)


# =============================================================================
# 5. RETRIEVAL (Query → Embed → Semantic Search)
# =============================================================================

async def retrieve(
    db: AsyncSession,
    query: str,
    doc_type: DocType | None = None,
    top_k: int | None = None,
    similarity_threshold: float | None = None,
) -> list[dict]:
    """
    Retrieve the most relevant knowledge chunks for a query.

    This is the "R" in RAG. The flow:
      1. Embed the query using retrieval-optimized embedding
      2. Filter by doc_type if specified (narrows search space)
      3. Find top-k most similar chunks via cosine similarity
      4. Return chunks above the similarity threshold

    Args:
        db:                   Async database session.
        query:                The search query (natural language).
        doc_type:             Optional filter — only search this document type.
        top_k:                Number of results to return (default from config).
        similarity_threshold: Minimum cosine similarity (default from config).

    Returns:
        List of dicts, each containing:
          - id:         Document chunk UUID
          - content:    The text content
          - doc_type:   Document classification
          - metadata:   Associated metadata
          - similarity: Cosine similarity score (0.0 to 1.0)
    """
    k = top_k or settings.RAG_TOP_K
    threshold = similarity_threshold or settings.RAG_SIMILARITY_THRESHOLD

    # Step 1: Embed the query
    query_embedding = await embed_query(query)

    # Step 2: Build the similarity search query
    # Using pgvector's <=> operator for cosine distance
    # Cosine similarity = 1 - cosine distance
    # Note: We embed the vector literal directly into the SQL string
    # because asyncpg's parameter binding doesn't support ::vector casts
    embedding_literal = "[" + ",".join(str(v) for v in query_embedding) + "]"

    query_str = f"""
        SELECT
            id,
            content,
            doc_type,
            metadata,
            1 - (embedding <=> '{embedding_literal}'::vector) AS similarity
        FROM knowledge_documents
        WHERE 1=1
    """

    params: dict = {}

    # Optional: filter by document type
    if doc_type is not None:
        query_str += " AND doc_type = :doc_type"
        params["doc_type"] = doc_type.value

    # Filter by similarity threshold and order by relevance
    query_str += f"""
        AND 1 - (embedding <=> '{embedding_literal}'::vector) >= :threshold
        ORDER BY embedding <=> '{embedding_literal}'::vector
        LIMIT :limit
    """
    params["threshold"] = threshold
    params["limit"] = k

    # Step 3: Execute
    result = await db.execute(text(query_str), params)
    rows = result.fetchall()

    # Step 4: Format results
    documents = [
        {
            "id": str(row.id),
            "content": row.content,
            "doc_type": row.doc_type,
            "metadata": row.metadata,
            "similarity": round(float(row.similarity), 4),
        }
        for row in rows
    ]

    logger.info(
        f"🔍 Retrieved {len(documents)} chunks for query "
        f"(doc_type={doc_type}, top_k={k}, threshold={threshold})"
    )
    return documents


async def retrieve_with_metadata(
    db: AsyncSession,
    query: str,
    doc_type: DocType,
    metadata_filters: dict,
    top_k: int | None = None,
    similarity_threshold: float | None = None,
) -> list[dict]:
    """
    Metadata-first retrieval: SQL WHERE on JSON metadata fields,
    THEN rank by cosine similarity within those results.

    This is critical for statistical data where pure vector search
    can't distinguish "Toronto Condo" from "Mississauga Condo"
    since the text is too semantically similar.

    Args:
        db:                 Async database session.
        query:              Search query (natural language).
        doc_type:           Filter by document type.
        metadata_filters:   Exact-match filters on metadata JSONB fields.
                            e.g. {"area": "Toronto", "property_type": "Condo"}
        top_k:              Number of results to return.
        similarity_threshold: Minimum cosine similarity.

    Returns:
        List of matching document chunks, ordered by similarity.
    """
    k = top_k or settings.RAG_TOP_K
    threshold = similarity_threshold or settings.RAG_SIMILARITY_THRESHOLD

    query_embedding = await embed_query(query)
    embedding_literal = "[" + ",".join(str(v) for v in query_embedding) + "]"

    query_str = f"""
        SELECT
            id, content, doc_type, metadata,
            1 - (embedding <=> '{embedding_literal}'::vector) AS similarity
        FROM knowledge_documents
        WHERE doc_type = :doc_type
    """
    params: dict = {"doc_type": doc_type.value}

    # Add metadata filters as SQL WHERE clauses
    for i, (key, value) in enumerate(metadata_filters.items()):
        param_name = f"meta_{i}"
        query_str += f" AND metadata->>'{key}' = :{param_name}"
        params[param_name] = str(value)

    query_str += f"""
        AND 1 - (embedding <=> '{embedding_literal}'::vector) >= :threshold
        ORDER BY embedding <=> '{embedding_literal}'::vector
        LIMIT :limit
    """
    params["threshold"] = threshold
    params["limit"] = k

    result = await db.execute(text(query_str), params)
    rows = result.fetchall()

    documents = [
        {
            "id": str(row.id),
            "content": row.content,
            "doc_type": row.doc_type,
            "metadata": row.metadata,
            "similarity": round(float(row.similarity), 4),
        }
        for row in rows
    ]

    logger.info(
        f"🔍 Metadata-filtered retrieval: {len(documents)} chunks "
        f"(doc_type={doc_type}, filters={metadata_filters})"
    )
    return documents


# =============================================================================
# 6. MANAGEMENT
# =============================================================================

async def delete_document(db: AsyncSession, document_id: UUID) -> bool:
    """
    Delete a single knowledge document by ID.

    Args:
        db:          Async database session.
        document_id: UUID of the document to delete.

    Returns:
        True if a document was deleted, False if not found.
    """
    result = await db.execute(
        delete(KnowledgeDocument).where(KnowledgeDocument.id == document_id)
    )
    deleted = result.rowcount > 0
    if deleted:
        logger.info(f"🗑️ Deleted document {document_id}")
    else:
        logger.warning(f"⚠️ Document {document_id} not found for deletion")
    return deleted


async def delete_by_doc_type(db: AsyncSession, doc_type: DocType) -> int:
    """
    Delete ALL knowledge documents of a specific type.

    Useful for re-ingesting an entire category (e.g., refreshing all
    market reports with new data).

    Args:
        db:       Async database session.
        doc_type: The document type to purge.

    Returns:
        Number of documents deleted.
    """
    result = await db.execute(
        delete(KnowledgeDocument).where(
            KnowledgeDocument.doc_type == doc_type.value
        )
    )
    count = result.rowcount
    logger.info(f"🗑️ Deleted {count} documents of type '{doc_type.value}'")
    return count


async def get_stats(db: AsyncSession) -> dict:
    """
    Get knowledge base statistics.

    Returns:
        Dict with total document count and per-type breakdown.
    """
    result = await db.execute(
        text("""
            SELECT doc_type, COUNT(*) as count
            FROM knowledge_documents
            GROUP BY doc_type
            ORDER BY count DESC
        """)
    )
    rows = result.fetchall()

    by_type = {row.doc_type: row.count for row in rows}
    total = sum(by_type.values())

    return {
        "total_documents": total,
        "by_type": by_type,
    }
