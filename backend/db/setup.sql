-- =============================================================================
-- GenEstate database setup (Supabase / PostgreSQL 13+ with pgvector)
-- =============================================================================
-- Run once: Supabase Dashboard -> SQL Editor -> paste -> Run.
-- Safe to run again: it never drops or changes existing tables or rows.
--
-- The app also creates missing tables on startup, but only this file turns on
-- row level security, so run it for any database that Supabase exposes.
-- Column types mirror app/models/; tests/test_schema.py checks they agree.
-- =============================================================================

CREATE EXTENSION IF NOT EXISTS vector;

-- Accounts. id is the Supabase Auth user id.
CREATE TABLE IF NOT EXISTS users (
    id                  UUID PRIMARY KEY,
    email               VARCHAR(255) NOT NULL,
    full_name           VARCHAR(255),
    stripe_customer_id  VARCHAR(255),
    subscription_tier   VARCHAR(20) NOT NULL DEFAULT 'free',
    credits             INTEGER NOT NULL DEFAULT 50,
    initial_credits     INTEGER NOT NULL DEFAULT 50,
    created_at          TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at          TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS ix_users_email ON users (email);
CREATE UNIQUE INDEX IF NOT EXISTS ix_users_stripe_customer_id ON users (stripe_customer_id);

-- Saved listings
CREATE TABLE IF NOT EXISTS generations (
    id                  UUID PRIMARY KEY,
    user_id             UUID NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    address             VARCHAR(500) NOT NULL,
    price               INTEGER NOT NULL,
    bedrooms            INTEGER NOT NULL,
    bathrooms           DOUBLE PRECISION NOT NULL,
    sqft                INTEGER NOT NULL,
    style               VARCHAR(50),
    tone                VARCHAR(50),
    features            JSONB,
    mls_description     TEXT NOT NULL,
    instagram_caption   TEXT NOT NULL,
    email_subject_line  VARCHAR(500) NOT NULL,
    email_body          TEXT,
    key_selling_points  JSONB NOT NULL,
    staging_images      JSONB,
    created_at          TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS ix_generations_user_id ON generations (user_id);

-- Virtual staging jobs
CREATE TABLE IF NOT EXISTS staging_jobs (
    id                  UUID PRIMARY KEY,
    user_id             UUID NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    status              VARCHAR(20) NOT NULL,
    original_image_url  VARCHAR(2000) NOT NULL,
    style               VARCHAR(50) NOT NULL,
    detected_room_type  VARCHAR(100),
    prompt              TEXT,
    generated_image_url VARCHAR(2000),
    error_message       TEXT,
    credits_charged     INTEGER NOT NULL,
    created_at          TIMESTAMPTZ NOT NULL DEFAULT now(),
    completed_at        TIMESTAMPTZ
);
CREATE INDEX IF NOT EXISTS ix_staging_jobs_user_id ON staging_jobs (user_id);

-- Knowledge base: one row per text chunk.
-- 3072 dimensions = gemini-embedding-001. pgvector's HNSW and IVFFlat indexes
-- stop at 2000 dimensions, so searches scan the table. That is fine for the few
-- hundred chunks here; past ~50k, index a halfvec cast instead.
CREATE TABLE IF NOT EXISTS knowledge_documents (
    id          UUID PRIMARY KEY,
    content     TEXT NOT NULL,
    embedding   vector(3072) NOT NULL,
    doc_type    VARCHAR(50) NOT NULL,
    metadata    JSONB NOT NULL DEFAULT '{}',
    created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS ix_knowledge_documents_doc_type ON knowledge_documents (doc_type);
CREATE INDEX IF NOT EXISTS idx_knowledge_metadata ON knowledge_documents USING gin (metadata);

-- Row level security. Supabase serves every public table over its REST API to
-- anyone holding the anon key. With RLS on and no policies, that API returns
-- nothing. The backend connects as the table owner, which RLS does not limit.
ALTER TABLE users               ENABLE ROW LEVEL SECURITY;
ALTER TABLE generations         ENABLE ROW LEVEL SECURITY;
ALTER TABLE staging_jobs        ENABLE ROW LEVEL SECURITY;
ALTER TABLE knowledge_documents ENABLE ROW LEVEL SECURITY;

-- An earlier version of this file added a policy that let everyone in.
DROP POLICY IF EXISTS "Allow backend full access" ON knowledge_documents;
