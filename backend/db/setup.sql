-- =============================================================================
-- GenEstate Database Setup
-- Source of Truth for Database Schema
-- =============================================================================
-- Run this ONCE against your Supabase PostgreSQL instance.
-- The application also runs these extensions programmatically on startup,
-- but this file serves as documentation and manual setup reference.
--
-- HOW TO RUN:
--   Option A: Paste into Supabase Dashboard → SQL Editor → Run
--   Option B: psql -h db.your-project.supabase.co -U postgres -f setup.sql
-- =============================================================================


-- ---------------------------------------------------------------------------
-- 1. Enable Required Extensions
-- ---------------------------------------------------------------------------

-- pgvector: Enables vector data type and similarity search operators
-- Required for storing and querying embedding vectors (768-dim from text-embedding-004)
CREATE EXTENSION IF NOT EXISTS vector;

-- uuid-ossp: Generates UUIDs for primary keys (Supabase usually has this enabled)
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";


-- ---------------------------------------------------------------------------
-- 2. Knowledge Documents Table (RAG Vector Store)
-- ---------------------------------------------------------------------------
-- Stores chunked documents with their embedding vectors for semantic search.
-- Each row = one chunk of a source document.

CREATE TABLE IF NOT EXISTS knowledge_documents (
    id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),

    -- The actual text content of this chunk
    content         TEXT NOT NULL,

    -- 768-dimensional embedding vector from Google text-embedding-004
    embedding       vector(768) NOT NULL,

    -- Document classification
    -- Controls which context gets retrieved for each AI feature
    doc_type        VARCHAR(50) NOT NULL,
    -- Valid values:
    --   'mls_description'    → High-performing MLS listing examples
    --   'instagram_caption'  → Engaging real estate social media captions
    --   'cold_email'         → Proven agent outreach email templates
    --   'staging_guide'      → Style guides (Modern, Scandinavian, etc.)
    --   'market_report'      → Neighborhood/market analysis data
    --   'hoa_document'       → HOA rules, CC&Rs, restrictions
    --   'property_data'      → CSV-ingested property records

    -- Flexible metadata for filtering (source file, market area, style, etc.)
    metadata        JSONB DEFAULT '{}',

    -- Tracking
    created_at      TIMESTAMPTZ DEFAULT NOW(),
    updated_at      TIMESTAMPTZ DEFAULT NOW()
);


-- ---------------------------------------------------------------------------
-- 3. Indexes for Performance
-- ---------------------------------------------------------------------------

-- IVFFlat index for approximate nearest neighbor search on embeddings
-- lists = 100 is a good starting point; increase as data grows
-- NOTE: This index requires data to exist first. Run AFTER initial seed ingestion.
-- CREATE INDEX IF NOT EXISTS idx_knowledge_embedding
--     ON knowledge_documents
--     USING ivfflat (embedding vector_cosine_ops)
--     WITH (lists = 100);

-- HNSW index (alternative to IVFFlat — better recall, slightly more memory)
-- Uncomment this instead of IVFFlat if you prefer accuracy over speed:
CREATE INDEX IF NOT EXISTS idx_knowledge_embedding_hnsw
    ON knowledge_documents
    USING hnsw (embedding vector_cosine_ops);

-- B-tree index on doc_type for fast metadata filtering
CREATE INDEX IF NOT EXISTS idx_knowledge_doc_type
    ON knowledge_documents (doc_type);

-- GIN index on metadata JSONB for flexible queries
CREATE INDEX IF NOT EXISTS idx_knowledge_metadata
    ON knowledge_documents
    USING gin (metadata);


-- ---------------------------------------------------------------------------
-- 4. Auto-update timestamp trigger
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE OR REPLACE TRIGGER trigger_knowledge_updated_at
    BEFORE UPDATE ON knowledge_documents
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at_column();


-- ---------------------------------------------------------------------------
-- 5. Row Level Security (RLS) — Supabase Best Practice
-- ---------------------------------------------------------------------------
-- Enable RLS but allow all access via service role key (backend-only access)
ALTER TABLE knowledge_documents ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Allow backend full access"
    ON knowledge_documents
    FOR ALL
    USING (true)
    WITH CHECK (true);


-- ===========================================================================
-- NOTES
-- ===========================================================================
-- • The HNSW index works without pre-existing data (unlike IVFFlat).
-- • For production with 10k+ documents, consider switching to IVFFlat with
--   appropriate lists count (sqrt of total rows is a good heuristic).
-- • The embedding dimension (768) matches Google text-embedding-004 output.
-- • JSONB metadata enables filtering by: source_file, market_area, style,
--   price_range, property_type, etc. without schema changes.
-- ===========================================================================
