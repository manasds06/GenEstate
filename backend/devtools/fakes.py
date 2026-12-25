"""
Fake Supabase (auth + storage) and fake Gemini, in one small server.

They speak just enough of the real HTTP APIs for the app's own SDK clients to
work unchanged, so tests and local development need no accounts or quota.
Failures can be switched on:  POST /_control {"gemini": "quota"}

  gemini:    ok | quota | down | badkey | slow | empty | not_a_room | bad_claim
  supabase:  ok | down | confirm_email
"""

import asyncio
import json
import struct
import uuid
import zlib
from datetime import datetime, timezone

from fastapi import FastAPI, Request, Response
from fastapi.responses import JSONResponse

EMBED_DIM = 3072
SLOW_SECONDS = 20


def png(rgb: tuple[int, int, int], w: int = 320, h: int = 240) -> bytes:
    """A plain coloured PNG."""
    def chunk(tag: bytes, data: bytes) -> bytes:
        return struct.pack(">I", len(data)) + tag + data + struct.pack(">I", zlib.crc32(tag + data))
    rows = b"".join(b"\0" + bytes(rgb) * w for _ in range(h))
    return (b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", struct.pack(">IIBBBBB", w, h, 8, 2, 0, 0, 0))
            + chunk(b"IDAT", zlib.compress(rows)) + chunk(b"IEND", b""))


def create_fakes() -> FastAPI:
    app = FastAPI()
    mode = {"gemini": "ok", "supabase": "ok"}
    calls: dict[str, int] = {}
    prompts: list[str] = []
    users: dict[str, dict] = {}            # email -> {id, password, name}
    access: dict[str, str] = {}            # access token -> email
    refresh: dict[str, str] = {}           # refresh token -> email (single use)
    files: dict[str, tuple[bytes, str]] = {}

    def count(name: str) -> None:
        calls[name] = calls.get(name, 0) + 1

    # --- control -------------------------------------------------------------
    @app.post("/_control")
    async def control(req: Request):
        mode.update(await req.json())
        return mode

    @app.get("/_state")
    async def state():
        return {"mode": mode, "calls": calls, "files": sorted(files), "prompts": prompts[-20:]}

    @app.post("/_reset")
    async def reset():
        mode.update(gemini="ok", supabase="ok")
        calls.clear()
        prompts.clear()
        files.clear()

    # --- Supabase auth -------------------------------------------------------
    def user_json(email: str) -> dict:
        now = datetime.now(timezone.utc).isoformat()
        u = users[email]
        return {"id": u["id"], "aud": "authenticated", "role": "authenticated", "email": email,
                "app_metadata": {}, "user_metadata": {"full_name": u["name"]},
                "identities": [], "created_at": now, "updated_at": now}

    def session(email: str) -> dict:
        a, r = uuid.uuid4().hex, uuid.uuid4().hex
        access[a], refresh[r] = email, email
        return {"access_token": a, "refresh_token": r, "token_type": "bearer",
                "expires_in": 3600, "user": user_json(email)}

    def auth_error(status: int, code: str, msg: str) -> JSONResponse:
        return JSONResponse({"code": status, "error_code": code, "msg": msg}, status)

    @app.post("/auth/v1/signup")
    async def signup(req: Request):
        if mode["supabase"] == "down":
            return Response(status_code=503)
        b = await req.json()
        email = b["email"]
        if mode["supabase"] == "confirm_email":
            if email in users:             # what Supabase does: a made-up user, no error
                return {**user_json(email), "id": str(uuid.uuid4())}
            users[email] = {"id": str(uuid.uuid4()), "password": b["password"],
                            "name": (b.get("data") or {}).get("full_name", "")}
            return user_json(email)
        if email in users:
            return auth_error(422, "user_already_exists", "User already registered")
        users[email] = {"id": str(uuid.uuid4()), "password": b["password"],
                        "name": (b.get("data") or {}).get("full_name", "")}
        return session(email)

    @app.post("/auth/v1/token")
    async def token(req: Request, grant_type: str):
        if mode["supabase"] == "down":
            return Response(status_code=503)
        b = await req.json()
        if grant_type == "refresh_token":
            email = refresh.pop(b["refresh_token"], None)
            if not email:
                return auth_error(400, "refresh_token_not_found", "Invalid Refresh Token")
            return session(email)
        u = users.get(b["email"])
        if not u or u["password"] != b["password"]:
            return auth_error(400, "invalid_credentials", "Invalid login credentials")
        return session(b["email"])

    @app.get("/auth/v1/user")
    async def get_user(req: Request):
        if mode["supabase"] == "down":
            return Response(status_code=503)
        email = access.get(req.headers.get("authorization", "").removeprefix("Bearer "))
        if not email:
            return auth_error(403, "bad_jwt", "invalid JWT")
        return user_json(email)

    @app.post("/_expire_access_tokens")
    async def expire():
        access.clear()

    # --- Supabase storage ----------------------------------------------------
    @app.get("/storage/v1/object/public/{path:path}")
    async def download(path: str):
        if path not in files:
            return Response(status_code=404)
        body, ctype = files[path]
        return Response(body, media_type=ctype)

    @app.post("/storage/v1/object/{path:path}")
    async def upload(path: str, req: Request):
        if req.headers.get("content-type", "").startswith("multipart/"):
            f = next(v for v in (await req.form()).values() if hasattr(v, "read"))
            files[path] = (await f.read(), f.content_type)
        else:
            files[path] = (await req.body(), req.headers.get("content-type", ""))
        return {"Key": path, "Id": uuid.uuid4().hex}

    # --- Gemini --------------------------------------------------------------
    def gem_error(status: int, name: str, msg: str) -> JSONResponse:
        return JSONResponse({"error": {"code": status, "status": name, "message": msg}}, status)

    def text_reply(text: str) -> dict:
        return {"candidates": [{"content": {"role": "model", "parts": [{"text": text}]},
                                "finishReason": "STOP"}]}

    @app.post("/v1beta/models/{call:path}")
    async def gemini(call: str, req: Request):
        model, action = call.rsplit(":", 1)
        m = mode["gemini"]
        count(action)
        if m == "quota":
            return gem_error(429, "RESOURCE_EXHAUSTED", "Quota exceeded for metric SECRET_INTERNAL_DETAIL")
        if m == "down":
            return gem_error(503, "UNAVAILABLE", "The model is overloaded SECRET_INTERNAL_DETAIL")
        if m == "badkey":
            return gem_error(400, "INVALID_ARGUMENT", "API key not valid. SECRET_INTERNAL_DETAIL")
        if m == "slow":
            await asyncio.sleep(SLOW_SECONDS)

        b = await req.json()
        if "mbed" in action:
            vec = [1.0 + (i % 7) / 100 for i in range(EMBED_DIM)]
            if action == "batchEmbedContents":
                return {"embeddings": [{"values": vec} for _ in b["requests"]]}
            return {"embedding": {"values": vec}}

        cfg = b.get("generationConfig", {})
        prompt = " ".join(p.get("text", "") for c in b["contents"] for p in c["parts"])
        prompts.append(prompt)
        if m == "empty":
            return {"candidates": [{"finishReason": "SAFETY"}]}
        if "Image" in (cfg.get("responseModalities") or []):
            import base64
            count("image")
            return {"candidates": [{"content": {"role": "model", "parts": [{"inlineData": {
                "mimeType": "image/png", "data": base64.b64encode(png((150, 120, 80))).decode()}}]}}]}
        if "What type of room" in prompt:
            return text_reply("Unknown" if m == "not_a_room" else "Living Room")
        if "You audit real estate marketing copy" in prompt:
            count("judge")
            facts, copy = prompt.split("FACTS:")[-1].split("COPY:")
            claims = [{"text": "3 bedrooms", "kind": "property", "verdict": "supported", "evidence": "Bedrooms: 3"}]
            if "heated floors" in copy:
                claims.append({"text": "heated floors", "kind": "property",
                               "verdict": "unsupported", "evidence": "none"})
            # Like the real judge, which treats a name it was not given as a claim.
            signoff = copy.strip().splitlines()[-1]
            for name in signoff.split(", ", 1):
                known = name in facts
                claims.append({"text": name, "kind": "other", "evidence": "none",
                               "verdict": "supported" if known else "unsupported"})
            return text_reply(json.dumps({"claims": claims}))
        if "You edit real estate marketing copy" in prompt:
            count("rewrite")
            return text_reply(prompt.split("COPY:")[-1].strip().replace(" with heated floors", ""))

        facts = prompt.split("[PROPERTY DATA]\n")[-1]
        def fact(name: str) -> str:
            return next((l.split(":", 1)[1].strip() for l in facts.splitlines()
                         if l.startswith(name + ":")), "")
        extra = " with heated floors" if m == "bad_claim" else ""
        body = (f"Welcome to {fact('Address')}{extra}.\n\n{fact('Bedrooms')} bedrooms and "
                f"{fact('Bathrooms')} bathrooms across {fact('Square Footage')}, offered at {fact('Price')}."
                f"\n\nFeatures: {fact('Notable Features')}.")
        system = json.dumps(b.get("systemInstruction", ""))
        if "outreach emails" in system:
            return text_reply(f"**Subject:** New listing on your street\n\nHi [Name],\n\n{body}\n\n"
                              "[Agent Name], [Brokerage]")
        if "social media" in system:
            return text_reply(f"🏡 {body}\n\n#GTA #NewListing\n[Agent Name], [Brokerage]")
        return text_reply(f"{body}\n\n[Agent Name], [Brokerage]")

    return app
