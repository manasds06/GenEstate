"""
GenEstate Backend - Main Application Entry Point

A professional Real Estate SaaS platform empowering realtors with:
- AI Virtual Staging (Nano Banana)
- AI Description Generator (Gemini Pro)
- Market data (Bank of Canada rates)
"""

import asyncio
import logging
from contextlib import asynccontextmanager
from datetime import datetime, timezone

from fastapi import FastAPI, Request, status
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from pydantic import BaseModel

from app.config import get_settings
from app.database import init_db, close_db
from app.routers import auth as auth_router
from app.routers import knowledge as knowledge_router
from app.routers import generator as generator_router
from app.routers import listings as listings_router
from app.routers import dashboard as dashboard_router
from app.routers import staging as staging_router
from app.routers import market as market_router
from app.services.gemini import AIServiceError
from app.models.generation import Generation  # noqa: F401 — ensures table creation
from app.models.staging import StagingJob  # noqa: F401 — ensures table creation


# -----------------------------------------------------------------------------
# Logging Configuration
# -----------------------------------------------------------------------------
logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s - %(name)s - %(levelname)s - %(message)s",
)
logger = logging.getLogger("genestate")

# Load settings
settings = get_settings()


# -----------------------------------------------------------------------------
# Pydantic Response Models
# -----------------------------------------------------------------------------
class HealthResponse(BaseModel):
    """Health check response model."""
    status: str
    timestamp: str
    version: str


# -----------------------------------------------------------------------------
# Application Lifespan
# -----------------------------------------------------------------------------
@asynccontextmanager
async def lifespan(app: FastAPI):
    """
    Application lifespan handler for startup and shutdown events.
    """
    # Startup
    logger.info("🚀 GenEstate API starting up...")
    logger.info(f"📦 Environment: {settings.APP_ENV}")
    await init_db()
    logger.info("✅ Database initialized")

    # Fire-and-forget: market data refresh runs in background
    # Server boots immediately — no blocking on external API calls
    refresh_task = None
    if settings.MARKET_REFRESH_ENABLED:
        refresh_task = asyncio.create_task(_background_market_refresh())
        logger.info("📈 Market data refresh scheduled (background)")

    yield

    # Shutdown
    if refresh_task:
        refresh_task.cancel()
    await close_db()
    logger.info("🛑 GenEstate API shutting down...")


async def _background_market_refresh():
    """
    Background loop that refreshes market data on startup and
    then re-checks every 6 hours.
    """
    from app.database import async_session_factory
    from app.services.market_data import refresh_market_data

    await asyncio.sleep(5)  # Let the server finish booting

    while True:
        try:
            async with async_session_factory() as db:
                result = await refresh_market_data(db)
                logger.info(f"📈 Background market refresh: {result}")
        except Exception as e:
            logger.error(f"❌ Background market refresh failed: {e}")

        # Re-check every 6 hours
        await asyncio.sleep(6 * 3600)


# -----------------------------------------------------------------------------
# FastAPI Application
# -----------------------------------------------------------------------------
app = FastAPI(
    title=settings.APP_NAME,
    description="Real Estate SaaS Platform API - Empowering Realtors with AI",
    version=settings.APP_VERSION,
    lifespan=lifespan,
    docs_url="/docs",
    redoc_url="/redoc",
    openapi_url="/openapi.json",
)


# -----------------------------------------------------------------------------
# CORS Middleware
# -----------------------------------------------------------------------------
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.CORS_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.exception_handler(AIServiceError)
async def ai_service_error_handler(_: Request, exc: AIServiceError) -> JSONResponse:
    """Quota, timeout and outage errors from Gemini, already worded for users."""
    return JSONResponse(status_code=exc.status_code, content={"detail": str(exc)})


# -----------------------------------------------------------------------------
# Register Routers
# -----------------------------------------------------------------------------
app.include_router(auth_router.router)
app.include_router(knowledge_router.router)
app.include_router(generator_router.router)
app.include_router(listings_router.router)
app.include_router(dashboard_router.router)
app.include_router(staging_router.router)
app.include_router(market_router.router)
app.include_router(market_router.user_router)


# -----------------------------------------------------------------------------
# Health Check Endpoint
# -----------------------------------------------------------------------------
@app.get(
    "/health",
    response_model=HealthResponse,
    status_code=status.HTTP_200_OK,
    tags=["System"],
    summary="Health Check",
    description="Returns the health status of the API service.",
)
async def health_check() -> HealthResponse:
    """
    Health check endpoint for monitoring and container orchestration.
    
    Returns:
        HealthResponse: Current health status with timestamp and version.
    """
    return HealthResponse(
        status="healthy",
        timestamp=datetime.now(timezone.utc).isoformat(),
        version=settings.APP_VERSION,
    )


# -----------------------------------------------------------------------------
# API Version Prefix Router (for future use)
# -----------------------------------------------------------------------------
@app.get(
    "/",
    status_code=status.HTTP_200_OK,
    tags=["System"],
    summary="Root Endpoint",
)
async def root():
    """
    Root endpoint providing API information.
    """
    return {
        "name": "GenEstate API",
        "version": settings.APP_VERSION,
        "docs": "/docs",
        "health": "/health",
    }
