"""
GenEstate - Seed Data Ingestion Script

Run this script to populate the knowledge base with curated seed data.
This bootstraps the RAG system so AI features have high-quality examples
to learn from immediately.

Usage:
    cd backend
    python -m scripts.ingest_seed_data

What it does:
    1. Reads data/seed_knowledge.json
    2. Chunks + embeds each document
    3. Stores everything in the knowledge_documents table via pgvector
    4. Reports ingestion stats
"""

import asyncio
import json
import logging
import sys
from pathlib import Path

# Add the backend directory to path so we can import app modules
sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from app.config import get_settings
from app.database import init_db, close_db, async_session_factory
from app.models.knowledge import DocType
from app.services.knowledge_base import ingest_text, get_stats

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s - %(name)s - %(levelname)s - %(message)s",
)
logger = logging.getLogger("genestate.seed")

# Map JSON keys to DocType enum values
DOC_TYPE_MAP = {
    "mls_descriptions": DocType.MLS_DESCRIPTION,
    "instagram_captions": DocType.INSTAGRAM_CAPTION,
    "cold_emails": DocType.COLD_EMAIL,
    "staging_guides": DocType.STAGING_GUIDE,
}


async def run_ingestion():
    """Load seed data and ingest into the knowledge base."""

    # Initialize database
    await init_db()
    logger.info("✅ Database connected")

    # Load seed data
    seed_file = Path(__file__).resolve().parent.parent / "data" / "seed_knowledge.json"
    if not seed_file.exists():
        logger.error(f"❌ Seed file not found: {seed_file}")
        return

    with open(seed_file, "r", encoding="utf-8") as f:
        seed_data = json.load(f)

    logger.info(f"📂 Loaded seed data from {seed_file}")

    # Track totals
    total_chunks = 0
    total_docs = 0

    async with async_session_factory() as db:
        for category, doc_type in DOC_TYPE_MAP.items():
            documents = seed_data.get(category, [])
            if not documents:
                logger.warning(f"⚠️ No documents found for '{category}'")
                continue

            logger.info(f"\n{'='*60}")
            logger.info(f"📝 Ingesting {len(documents)} {category}...")
            logger.info(f"{'='*60}")

            for i, doc in enumerate(documents, 1):
                content = doc["content"]
                metadata = doc.get("metadata", {})
                metadata["seed_data"] = True  # Mark as seed data
                metadata["category"] = category

                logger.info(
                    f"  [{i}/{len(documents)}] Ingesting "
                    f"({len(content)} chars, metadata: {list(metadata.keys())})"
                )

                try:
                    doc_ids = await ingest_text(
                        db=db,
                        content=content,
                        doc_type=doc_type,
                        metadata=metadata,
                    )
                    total_chunks += len(doc_ids)
                    total_docs += 1
                    logger.info(f"  ✅ Created {len(doc_ids)} chunks")

                except Exception as e:
                    logger.error(f"  ❌ Failed: {e}")
                    continue

        # Commit all changes
        await db.commit()
        logger.info("\n💾 All changes committed to database")

        # Print final stats
        stats = await get_stats(db)

    logger.info(f"\n{'='*60}")
    logger.info("📊 INGESTION COMPLETE")
    logger.info(f"{'='*60}")
    logger.info(f"  Total documents ingested: {total_docs}")
    logger.info(f"  Total chunks created: {total_chunks}")
    logger.info(f"  Knowledge base stats: {stats}")

    # Cleanup
    await close_db()
    logger.info("✅ Database connection closed")


if __name__ == "__main__":
    logger.info("🚀 Starting seed data ingestion...")
    asyncio.run(run_ingestion())
    logger.info("🎉 Done!")
