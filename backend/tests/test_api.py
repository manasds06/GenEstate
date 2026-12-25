"""What a realtor does, and what happens when something goes wrong."""

import uuid
from concurrent.futures import ThreadPoolExecutor

import httpx
import pytest

from devtools.fakes import png

HOME = {"address": "18 Larkfield Crescent, Mississauga, ON", "price": 1_849_000, "bedrooms": 3,
        "bathrooms": 2.5, "sqft": 2100, "features": ["finished basement"], "property_type": "condo",
        "agent_name": "Jo Lee", "brokerage": "Maple Realty Inc."}
PHOTO = png((200, 200, 200))


def credits(client, h):
    return client.get("/api/v1/auth/me", headers=h).json()["credits"]


def generate(client, h, **changes):
    return client.post("/api/v1/generate/listing", headers=h, json={**HOME, **changes})


def stage(client, h, data=PHOTO, name="room.png", ctype="image/png", style="modern"):
    return client.post("/api/v1/staging/generate", headers=h,
                       files={"file": (name, data, ctype)}, data={"style": style})


# --- accounts ----------------------------------------------------------------

def test_signup_login_refresh(client):
    body = {"email": f"{uuid.uuid4().hex}@example.com", "password": "test-password", "full_name": "A B"}
    assert client.post("/api/v1/auth/signup", json=body).status_code == 201
    r = client.post("/api/v1/auth/login", json=body).json()
    assert r["user"]["credits"] == 50 and r["user"]["full_name"] == "A B"
    r2 = client.post("/api/v1/auth/refresh", json={"refresh_token": r["refresh_token"]})
    assert r2.status_code == 200
    again = client.post("/api/v1/auth/refresh", json={"refresh_token": r["refresh_token"]})
    assert again.status_code == 401


def test_wrong_password_and_duplicate_signup(client):
    body = {"email": f"{uuid.uuid4().hex}@example.com", "password": "test-password"}
    client.post("/api/v1/auth/signup", json=body)
    r = client.post("/api/v1/auth/login", json={**body, "password": "not-the-password"})
    assert (r.status_code, r.json()["detail"]) == (401, "Invalid email or password.")
    r = client.post("/api/v1/auth/signup", json=body)
    assert (r.status_code, r.json()["detail"]) == (400, "Registration failed: User already registered")


def test_signup_with_email_confirmation_hides_existing_accounts(client, fakes):
    body = {"email": f"{uuid.uuid4().hex}@example.com", "password": "test-password"}
    client.post("/api/v1/auth/signup", json=body)
    fakes(supabase="confirm_email")
    r = client.post("/api/v1/auth/signup", json=body)
    assert r.status_code == 201 and r.json()["requires_confirmation"]


def test_auth_outage_is_not_reported_as_wrong_password_or_expired(client, fakes, auth):
    fakes(supabase="down")
    body = {"email": "a@example.com", "password": "test-password"}
    assert client.post("/api/v1/auth/login", json=body).status_code == 503
    assert client.post("/api/v1/auth/refresh", json={"refresh_token": "x"}).status_code == 503
    assert client.get("/api/v1/auth/me", headers=auth).status_code == 503


def test_expired_token_is_401(client, fakes, auth):
    fakes.expire()
    assert client.get("/api/v1/auth/me", headers=auth).status_code == 401


# --- listing copy ------------------------------------------------------------

def test_generate_save_open_delete(client, auth, fakes):
    r = generate(client, auth)
    assert r.status_code == 200, r.text
    out = r.json()
    assert out["email_subject_line"] == "New listing on your street"
    assert "Subject" not in out["email_body"]
    assert "Jo Lee, Maple Realty Inc." in out["instagram_caption"]
    assert out["claim_check"]["mls"]["flagged_after"] == []
    assert credits(client, auth) == 49
    # The same search text is embedded once, not once per channel.
    assert fakes.state()["calls"]["batchEmbedContents"] <= 2

    saved = client.post("/api/v1/listings", headers=auth, json={
        **{k: HOME[k] for k in ("address", "price", "bedrooms", "bathrooms", "sqft", "features")},
        **{k: out[k] for k in ("mls_description", "instagram_caption", "email_subject_line",
                               "email_body", "key_selling_points")},
        "staging_images": [{"original_url": "https://x/a.png", "staged_url": "https://x/b.png",
                            "style": "modern", "room_type": "Kitchen"}]})
    assert saved.status_code == 201, saved.text
    lid = saved.json()["id"]
    assert client.get("/api/v1/listings", headers=auth).json()[0]["has_staged_images"]
    assert client.get("/api/v1/dashboard/stats", headers=auth).json()["total_listings"] == 1
    assert client.delete(f"/api/v1/listings/{lid}", headers=auth).status_code == 204
    assert client.get(f"/api/v1/listings/{lid}", headers=auth).status_code == 404


def test_unsupported_claim_is_rewritten(client, auth, fakes):
    fakes(gemini="bad_claim")
    out = generate(client, auth).json()
    assert "heated floors" not in out["mls_description"]
    assert out["claim_check"]["mls"]["flagged_before"] == ["heated floors"]
    assert out["claim_check"]["mls"]["rewritten"]


@pytest.mark.parametrize("mode", ["ok", "bad_claim"])
@pytest.mark.parametrize("names", [
    {"agent_name": "Pat Lee", "brokerage": "Example Realty Inc., Brokerage"},
    {"agent_name": None, "brokerage": None}])
def test_signoff_is_filled_and_never_flagged(client, auth, fakes, mode, names):
    fakes(gemini=mode)
    out = generate(client, auth, **names).json()
    signoff = f"{names['agent_name'] or '[Agent Name]'}, {names['brokerage'] or '[Brokerage]'}"
    for text in (out["mls_description"], out["instagram_caption"], out["email_body"]):
        assert signoff in text
    for check in out["claim_check"].values():
        assert check["flagged_before"] == (["heated floors"] if mode == "bad_claim" else [])
        assert check["rewritten"] == (mode == "bad_claim")
        assert check["wording"] == []


@pytest.mark.parametrize("bad", [
    {"address": "      "}, {"address": "x" * 501}, {"price": 0}, {"price": 3_000_000_000},
    {"bedrooms": -1}, {"bathrooms": 21}, {"sqft": 0}, {"features": ["x"] * 21},
    {"features": ["x" * 201]}, {"style": "castle"},
])
def test_bad_listing_input_is_rejected_free_of_charge(client, auth, bad):
    assert generate(client, auth, **bad).status_code == 422
    assert credits(client, auth) == 50


@pytest.mark.parametrize("mode,status", [("quota", 429), ("down", 503), ("badkey", 503), ("empty", 502)])
def test_ai_failures_are_clear_and_free(client, auth, fakes, mode, status):
    fakes(gemini=mode)
    for r in (generate(client, auth), stage(client, auth)):
        assert r.status_code == status, r.text
        assert "not charged" in r.json()["detail"]
        assert "SECRET" not in r.text
    assert credits(client, auth) == 50
    assert fakes.state()["files"] == []


def test_parallel_requests_cannot_overspend(client, auth):
    """50 credits buy ten 5-credit stagings, however many arrive at once."""
    with ThreadPoolExecutor(6) as pool:
        codes = list(pool.map(lambda _: stage(client, auth).status_code, range(14)))
    assert codes.count(201) == 10 and codes.count(402) == 4
    assert credits(client, auth) == 0


# --- staging -----------------------------------------------------------------

def test_stage_photo(client, auth, fakes):
    r = stage(client, auth)
    assert r.status_code == 201, r.text
    job = r.json()
    assert (job["status"], job["detected_room_type"]) == ("completed", "Living Room")
    assert len(fakes.state()["files"]) == 2
    assert credits(client, auth) == 45
    assert client.get(f"/api/v1/staging/jobs/{job['id']}", headers=auth).status_code == 200


@pytest.mark.parametrize("kw", [
    {"data": b"%PDF-1.7 not a photo", "name": "room.jpg", "ctype": "image/jpeg"},
    {"data": b""}, {"data": PHOTO + b"0" * (10 * 1024 * 1024)}, {"style": "castle"},
])
def test_bad_photo_is_rejected_free_of_charge(client, auth, kw):
    assert stage(client, auth, **kw).status_code == 400
    assert credits(client, auth) == 50


def test_photo_that_is_not_a_room(client, auth, fakes):
    fakes(gemini="not_a_room")
    r = stage(client, auth)
    assert r.status_code == 422 and "not look like a room" in r.json()["detail"]
    assert credits(client, auth) == 50


# --- access ------------------------------------------------------------------

def test_users_cannot_see_each_others_work(client, new_user):
    a, b = new_user(), new_user()
    job = stage(client, a).json()["id"]
    assert client.get(f"/api/v1/staging/jobs/{job}", headers=b).status_code == 404


@pytest.mark.parametrize("method,path", [
    ("DELETE", "/api/v1/knowledge/type/mls_description"),
    ("DELETE", f"/api/v1/knowledge/{uuid.uuid4()}"),
    ("GET", "/api/v1/knowledge/stats"),
    ("POST", "/api/market/refresh"),
    ("GET", "/api/market/status"),
])
def test_shared_data_is_admin_only(client, auth, method, path):
    assert client.request(method, path).status_code == 401
    assert client.request(method, path, headers=auth).status_code == 403


def test_admin_can_manage_shared_data(client, admin):
    r = client.post("/api/v1/knowledge/ingest/text", headers=admin,
                    json={"content": "A bright corner suite.", "doc_type": "mls_description"})
    assert r.status_code == 201, r.text
    doc = r.json()["document_ids"][0]
    assert client.delete(f"/api/v1/knowledge/{doc}", headers=admin).status_code == 200
    sources = client.get("/api/market/status", headers=admin).json()["sources"]
    assert [k for k, v in sources.items() if v["enabled"]] == ["bank_of_canada"]


def test_made_up_market_data_endpoint_is_gone(client, admin):
    assert client.post("/api/market/seed-trreb", headers=admin).status_code == 404


# --- market data -------------------------------------------------------------

def test_market_page_without_data(client):
    r = client.get("/api/v1/market/insights", params={"area": "Toronto"})
    assert r.status_code == 200
    assert r.json() == {"rates": None, "national_stats": None, "area_stats": None, "available_areas": []}


def test_market_rates_are_fetched_shown_and_survive_an_outage(client, admin, monkeypatch):
    """The Bank of Canada API is mocked; everything after the HTTP call is real."""
    from functools import partial
    from types import SimpleNamespace

    from app.services.scrapers import boc

    rates = {"V122667786": "4.73", "V122667784": "5.19", "V122667782": "4.02", "V39079": "2.75"}
    bank = {"up": True}

    def reply(request: httpx.Request) -> httpx.Response:
        if not bank["up"]:
            return httpx.Response(503)
        series = request.url.path.split("/")[-2]
        return httpx.Response(200, json={"observations": [{"d": "2026-01-02", series: {"v": rates[series]}}]})

    monkeypatch.setattr(boc, "httpx", SimpleNamespace(
        AsyncClient=partial(httpx.AsyncClient, transport=httpx.MockTransport(reply))))
    expected = {"five_year_fixed": 4.73, "one_to_three_year_fixed": 5.19,
                "variable_rate": 4.02, "overnight_rate": 2.75, "as_of": "2026-01-02"}

    def shown() -> dict:
        return client.get("/api/v1/market/insights").json()["rates"]

    try:
        assert client.post("/api/market/refresh", headers=admin).status_code == 200
        assert shown() == expected
        bank["up"] = False
        client.post("/api/market/refresh", headers=admin)
        assert shown() == expected
    finally:
        client.delete("/api/v1/knowledge/type/market_trends", headers=admin)
    assert shown() is None
