"""
GenEstate Backend - Application Configuration

Centralized configuration using Pydantic Settings.
All environment variables are validated at startup.
"""

from functools import lru_cache

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    """
    Application settings loaded from environment variables.
    
    Pydantic Settings will automatically read from a .env file
    and validate types at startup — no silent misconfigurations.
    """

    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        case_sensitive=False,
        extra="ignore",
    )

    # -------------------------------------------------------------------------
    # Application
    # -------------------------------------------------------------------------
    APP_NAME: str = "GenEstate API"
    APP_VERSION: str = "0.1.0"
    APP_ENV: str = "development"  # development | staging | production
    DEBUG: bool = True

    # -------------------------------------------------------------------------
    # Supabase / PostgreSQL
    # -------------------------------------------------------------------------
    SUPABASE_URL: str
    SUPABASE_KEY: str
    SUPABASE_SERVICE_ROLE_KEY: str # Service role key for storage (bypasses RLS)
    SUPABASE_JWT_SECRET: str
    DATABASE_URL: str  # postgresql+asyncpg://user:pass@host:port/dbname

    # -------------------------------------------------------------------------
    # Google AI
    # -------------------------------------------------------------------------
    GOOGLE_API_KEY: str
    EMBEDDING_MODEL: str = "models/gemini-embedding-001"
    EMBEDDING_DIMENSIONS: int = 3072
    GEMINI_MODEL: str = "gemini-2.5-flash"
    IMAGE_MODEL: str = "gemini-2.5-flash-image"

    # -------------------------------------------------------------------------
    # RAG Configuration
    # -------------------------------------------------------------------------
    RAG_CHUNK_SIZE: int = 500       # tokens per chunk
    RAG_CHUNK_OVERLAP: int = 50     # overlapping tokens between chunks
    RAG_TOP_K: int = 5              # default number of results to retrieve
    RAG_SIMILARITY_THRESHOLD: float = 0.3  # minimum cosine similarity

    # Claim check: verify generated copy against the input facts and rewrite
    # any unsupported claims before returning it (see services/claim_checker.py)
    CLAIM_CHECK_ENABLED: bool = True
    CLAIM_CHECK_MODEL: str = "gemini-2.5-flash"

    # -------------------------------------------------------------------------
    # Market Data Pipeline
    # -------------------------------------------------------------------------
    BOC_REFRESH_HOURS: int = 24             # Bank of Canada rates: daily
    MARKET_DATA_REFRESH_HOURS: int = 168    # CREA/TRREB: weekly (7 days)
    GTA_MARKETS: list[str] = [
        "Toronto", "Mississauga", "Brampton", "Markham",
        "Vaughan", "Oakville", "Richmond Hill", "Burlington",
        "Oshawa", "Ajax", "Pickering", "Milton",
    ]
    ZILLOW_RAPIDAPI_KEY: str = ""           # Optional — Zillow comps (free tier)

    # -------------------------------------------------------------------------
    # Supabase Storage
    # -------------------------------------------------------------------------
    SUPABASE_BUCKET_NAME: str = "genestate-assets"

    # -------------------------------------------------------------------------
    # Stripe (future — not required for development)
    # -------------------------------------------------------------------------
    STRIPE_SECRET_KEY: str = ""       # sk_test_... or sk_live_...
    STRIPE_WEBHOOK_SECRET: str = ""   # whsec_...
    STRIPE_PRICE_STARTER: str = ""    # price_...
    STRIPE_PRICE_PRO: str = ""        # price_...
    STRIPE_PRICE_AGENCY: str = ""     # price_...

    # -------------------------------------------------------------------------
    # CORS
    # -------------------------------------------------------------------------
    CORS_ORIGINS: list[str] = [
        "http://localhost:3000",
        "http://localhost:5173",
        "http://127.0.0.1:3000",
        "http://127.0.0.1:5173",
    ]


@lru_cache
def get_settings() -> Settings:
    """
    Cached settings instance.
    
    Using lru_cache ensures we only parse the .env file once.
    Call get_settings() anywhere to access configuration.
    """
    return Settings()
