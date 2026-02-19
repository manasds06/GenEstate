"""Add email_body column to generations table."""
import asyncio
from sqlalchemy import text
from app.database import async_engine


async def migrate():
    async with async_engine.begin() as conn:
        await conn.execute(
            text("ALTER TABLE generations ADD COLUMN IF NOT EXISTS email_body TEXT")
        )
        print("✅ Column 'email_body' added to generations table")


if __name__ == "__main__":
    asyncio.run(migrate())
