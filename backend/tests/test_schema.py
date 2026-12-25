"""db/setup.sql and the SQLAlchemy models must describe the same tables."""

import asyncio
from pathlib import Path

from sqlalchemy import inspect, text
from sqlalchemy.ext.asyncio import create_async_engine
from sqlalchemy.pool import NullPool

from tests.conftest import DB_URL

SETUP = Path(__file__).resolve().parent.parent / "db" / "setup.sql"


async def _run():
    from app.database import Base
    from app.main import app  # noqa: F401 — registers every model

    engine = create_async_engine(DB_URL, poolclass=NullPool)
    async with engine.begin() as conn:
        await conn.execute(text("CREATE SCHEMA setup_check"))
        await conn.execute(text("SET search_path TO setup_check, public"))
        raw = (await conn.get_raw_connection()).driver_connection
        await raw.execute(SETUP.read_text())
        await raw.execute(SETUP.read_text())  # safe to run twice

        def columns(sync):
            insp = inspect(sync)
            return {t: {c["name"]: str(c["type"]) for c in insp.get_columns(t, schema="setup_check")}
                    for t in insp.get_table_names(schema="setup_check")}
        got = await conn.run_sync(columns)
        rls = (await conn.execute(text(
            "SELECT relname FROM pg_class c JOIN pg_namespace n ON n.oid = relnamespace "
            "WHERE nspname = 'setup_check' AND relkind = 'r' AND NOT relrowsecurity"))).all()
        await conn.execute(text("DROP SCHEMA setup_check CASCADE"))
    want = {t.name: {c.name: c.type.compile(engine.dialect) for c in t.columns}
            for t in Base.metadata.sorted_tables}
    await engine.dispose()
    return got, want, rls


def test_setup_sql_matches_models():
    got, want, rls = asyncio.run(_run())
    norm = lambda d: {t: {c: ty.replace("DOUBLE PRECISION", "FLOAT").replace("DOUBLE_PRECISION", "FLOAT")  # noqa: E731
                             .split(" WITH")[0].upper() for c, ty in cols.items()} for t, cols in d.items()}
    # reflected TIMESTAMP prints without its time zone; pgvector types reflect as VECTOR(n)
    assert norm(got) == norm(want)
    assert rls == []  # every table has row level security on
