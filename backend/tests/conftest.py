"""
API tests run the real app, SDK clients and SQL against a throwaway PostgreSQL
and the fakes in devtools/. No network, no quota, no .env needed.
"""

import atexit
import os
import shutil
import socket
import sys
import tempfile
import uuid
from pathlib import Path

import httpx
import pytest

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from devtools.local_stack import start_fakes, start_postgres, use_local_services  # noqa: E402

ADMIN = "admin@example.com"


def _free_port() -> int:
    with socket.socket() as s:
        s.bind(("127.0.0.1", 0))
        return s.getsockname()[1]


# Settings are read when app modules are imported, so this must happen first.
_data = tempfile.mkdtemp(prefix="genestate-pg-")
atexit.register(shutil.rmtree, _data, ignore_errors=True)
DB_URL = start_postgres(_data)
FAKES = start_fakes(_free_port())
use_local_services(DB_URL, FAKES)
os.environ.update({
    "ADMIN_EMAILS": f'["{ADMIN}"]', "MARKET_REFRESH_ENABLED": "false",
    "MARKET_SOURCES": '["bank_of_canada"]', "CLAIM_CHECK_ENABLED": "true",
    "GEMINI_TIMEOUT_SECONDS": "30",
})


@pytest.fixture(scope="session")
def client():
    from fastapi.testclient import TestClient

    from app.main import app
    with TestClient(app) as c:
        yield c


@pytest.fixture(autouse=True)
def fakes():
    """Reset the fakes and return a function that switches failures on."""
    httpx.post(f"{FAKES}/_reset")
    from app.services import knowledge_base
    knowledge_base._query_cache.clear()

    def control(**modes):
        httpx.post(f"{FAKES}/_control", json=modes)
    control.state = lambda: httpx.get(f"{FAKES}/_state").json()
    control.expire = lambda: httpx.post(f"{FAKES}/_expire_access_tokens")
    return control


@pytest.fixture
def new_user(client):
    """Sign up a user and return their auth headers."""
    def make(email: str | None = None) -> dict:
        body = {"email": email or f"u{uuid.uuid4().hex[:10]}@example.com",
                "password": "test-password", "full_name": "Test Realtor"}
        r = client.post("/api/v1/auth/signup", json=body)
        if r.status_code != 201:
            r = client.post("/api/v1/auth/login", json=body)
        return {"Authorization": f"Bearer {r.json()['access_token']}"}
    return make


@pytest.fixture
def auth(new_user):
    return new_user()


@pytest.fixture
def admin(new_user):
    return new_user(ADMIN)
