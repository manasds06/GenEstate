"""
Run the whole backend on this machine with no cloud accounts:

    python -m devtools.local_stack              # fake Supabase, fake AI
    python -m devtools.local_stack --real-ai    # fake Supabase, real Gemini key from .env

Starts a throwaway PostgreSQL (with pgvector), the fakes from devtools/fakes.py,
and the API on http://localhost:8000. Your .env database and Supabase project
are never touched. Data is kept in backend/.localdb between runs.
"""

import argparse
import asyncio
import os
import threading
import time
from pathlib import Path

FAKE_KEY = "eyJhbGciOiJIUzI1NiJ9.eyJyb2xlIjoiYW5vbiJ9.c2lnbmF0dXJl"  # JWT-shaped, signs nothing


def start_postgres(data_dir: str) -> str:
    """Start PostgreSQL and return an asyncpg SQLAlchemy URL for it."""
    import pgserver

    uri = pgserver.get_server(data_dir).get_uri()
    return uri.replace("postgresql://", "postgresql+asyncpg://", 1)


def start_fakes(port: int) -> str:
    import uvicorn

    from devtools.fakes import create_fakes

    server = uvicorn.Server(uvicorn.Config(create_fakes(), port=port, log_level="warning"))
    threading.Thread(target=server.run, daemon=True).start()
    while not server.started:
        time.sleep(0.05)
    return f"http://127.0.0.1:{port}"


def use_local_services(db_url: str, fakes_url: str, *, fake_ai: bool = True) -> None:
    """Point the app at the local services. Call before importing app.*"""
    os.environ.update({
        "APP_ENV": "development",
        "DATABASE_URL": db_url,
        "SUPABASE_URL": fakes_url,
        "SUPABASE_KEY": FAKE_KEY,
        "SUPABASE_SERVICE_ROLE_KEY": FAKE_KEY,
        "SUPABASE_BUCKET_NAME": "genestate-assets",
    })
    if fake_ai:
        os.environ["GOOGLE_API_KEY"] = "fake"
        os.environ["GOOGLE_GEMINI_BASE_URL"] = fakes_url


async def seed_if_empty() -> None:
    from sqlalchemy import text

    from app.database import async_session_factory, close_db, init_db
    from scripts.ingest_seed_data import run_ingestion

    await init_db()
    async with async_session_factory() as db:
        n = (await db.execute(text(
            "SELECT count(*) FROM knowledge_documents WHERE metadata ? 'seed_data'"))).scalar()
    if not n:
        await run_ingestion()
    await close_db()


async def seed_and_serve(port: int) -> None:
    # One event loop for both: the Gemini client's connections belong to the loop that opened them.
    import uvicorn

    await seed_if_empty()
    await uvicorn.Server(uvicorn.Config("app.main:app", port=port)).serve()


def main() -> None:
    ap = argparse.ArgumentParser(description="Run the backend with no cloud accounts.")
    ap.add_argument("--real-ai", action="store_true", help="use the real Gemini key (spends quota)")
    ap.add_argument("--port", type=int, default=8000)
    ap.add_argument("--fakes-port", type=int, default=8999)
    args = ap.parse_args()

    # Separate data per mode: real and fake embeddings must not mix.
    data = Path(__file__).resolve().parent.parent / ".localdb" / ("real" if args.real_ai else "fake")
    data.mkdir(parents=True, exist_ok=True)
    use_local_services(start_postgres(str(data)), start_fakes(args.fakes_port), fake_ai=not args.real_ai)
    asyncio.run(seed_and_serve(args.port))


if __name__ == "__main__":
    main()
