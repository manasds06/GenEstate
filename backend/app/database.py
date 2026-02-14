"""
GenEstate Backend - Async Database Engine

Configures SQLAlchemy async engine and session factory
with pgvector extension support for RAG embeddings.
"""

import logging
from collections.abc import AsyncGenerator

from sqlalchemy.ext.asyncio import (
    AsyncSession,
    async_sessionmaker,
    create_async_engine,
)
from sqlalchemy.orm import DeclarativeBase

from app.config import get_settings

logger = logging.getLogger("genestate.database")

# -----------------------------------------------------------------------------
# SQLAlchemy Base
# -----------------------------------------------------------------------------
class Base(DeclarativeBase):
    """Base class for all SQLAlchemy ORM models."""
    pass


# -----------------------------------------------------------------------------
# Engine & Session Factory
# -----------------------------------------------------------------------------
settings = get_settings()

engine = create_async_engine(
    settings.DATABASE_URL,
    echo=settings.DEBUG,
    pool_size=5,
    max_overflow=10,
    pool_pre_ping=True,  # verify connections before use
)

async_session_factory = async_sessionmaker(
    bind=engine,
    class_=AsyncSession,
    expire_on_commit=False,
)


# -----------------------------------------------------------------------------
# Dependency Injection
# -----------------------------------------------------------------------------
async def get_db() -> AsyncGenerator[AsyncSession, None]:
    """
    FastAPI dependency that yields an async database session.
    
    Usage in routes:
        @router.get("/items")
        async def get_items(db: AsyncSession = Depends(get_db)):
            ...
    """
    async with async_session_factory() as session:
        try:
            yield session
            await session.commit()
        except Exception:
            await session.rollback()
            raise
        finally:
            await session.close()


# -----------------------------------------------------------------------------
# Database Lifecycle
# -----------------------------------------------------------------------------
async def init_db() -> None:
    """
    Initialize database: create tables and enable pgvector extension.
    
    Called during application startup via lifespan handler.
    """
    async with engine.begin() as conn:
        # Enable pgvector extension (required for embedding storage)
        await conn.execute(
            __import__("sqlalchemy").text(
                "CREATE EXTENSION IF NOT EXISTS vector;"
            )
        )
        logger.info("✅ pgvector extension enabled")

        # Create all tables defined by Base subclasses
        await conn.run_sync(Base.metadata.create_all)
        logger.info("✅ Database tables created/verified")


async def close_db() -> None:
    """
    Dispose of the engine connection pool.
    
    Called during application shutdown via lifespan handler.
    """
    await engine.dispose()
    logger.info("🔌 Database connection pool closed")
