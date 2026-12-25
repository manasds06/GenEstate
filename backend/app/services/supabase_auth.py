"""
GenEstate — Supabase clients for authentication

supabase-py is synchronous, so callers run it with asyncio.to_thread.

A client that signs a user in keeps that user's session and refreshes it on a
timer. Supabase refresh tokens work once, so a shared client would use up the
token the browser is holding and log the user out. Sign-in calls therefore get
a fresh client with no stored session; the shared one only verifies tokens.
"""

from functools import lru_cache

from supabase import Client, ClientOptions, create_client

from app.config import get_settings


def new_auth_client() -> Client:
    s = get_settings()
    return create_client(
        s.SUPABASE_URL, s.SUPABASE_KEY,
        options=ClientOptions(auto_refresh_token=False, persist_session=False),
    )


@lru_cache
def verifier() -> Client:
    return new_auth_client()
