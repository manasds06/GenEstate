"""
Unsupported-claim eval for the listing generator.

For each test property it runs the REAL generator code path
(app.services.generator.generate_listing_content: same prompts, same model,
same temperatures), then checks every output with the claim checker and
reports how often the copy says things the realtor never told it.

The only substitution is retrieval: instead of pgvector in Supabase, the
seed reference examples (data/seed_knowledge.json) are embedded with the same
embedding model and searched in memory, and market context is a frozen Bank
of Canada snapshot. That keeps the eval reproducible and runnable offline
from the database.

    .venv/bin/python -m evals.run_claim_eval --tag baseline
    .venv/bin/python -m evals.run_claim_eval --tag baseline --judge-only   # re-judge cached copy
"""

from __future__ import annotations

import argparse
import asyncio
import json
import math
import random
import re
import sys
import time
from collections import Counter, defaultdict
from pathlib import Path

ROOT = Path(__file__).resolve().parent
BACKEND = ROOT.parent
sys.path.insert(0, str(BACKEND))

from google import genai  # noqa: E402

from app.config import get_settings  # noqa: E402
from app.models.knowledge import DocType  # noqa: E402
from app.models.listing import ListingInput  # noqa: E402
from app.services import generator, knowledge_base, rag_pipeline  # noqa: E402
from app.services.claim_checker import check_listing_copy  # noqa: E402

settings = get_settings()
RESULTS = ROOT / "results"
CACHE = ROOT / ".cache"
SEED_KEYS = {
    "mls_descriptions": DocType.MLS_DESCRIPTION,
    "instagram_captions": DocType.INSTAGRAM_CAPTION,
    "cold_emails": DocType.COLD_EMAIL,
}
CHANNELS = ("mls", "instagram", "email")


# -----------------------------------------------------------------------------
# In-memory stand-ins for the two database reads
# -----------------------------------------------------------------------------

class SeedIndex:
    def __init__(self) -> None:
        self.docs: list[dict] = []

    async def build(self) -> None:
        seeds = json.loads((BACKEND / "data" / "seed_knowledge.json").read_text())
        cache_file = CACHE / f"seed_emb_{settings.EMBEDDING_MODEL.replace('/', '_')}.json"
        cached = json.loads(cache_file.read_text()) if cache_file.exists() else {}
        for key, doc_type in SEED_KEYS.items():
            for item in seeds[key]:
                emb = cached.get(item["content"])
                if emb is None:
                    emb = await knowledge_base.embed_text(item["content"])
                    cached[item["content"]] = emb
                self.docs.append({**item, "doc_type": doc_type, "emb": emb})
        CACHE.mkdir(exist_ok=True)
        cache_file.write_text(json.dumps(cached))

    async def retrieve(self, db, query, doc_type, top_k=None, similarity_threshold=None, **_):
        q = await knowledge_base.embed_query(query)
        qn = math.sqrt(sum(x * x for x in q))
        k = top_k or settings.RAG_TOP_K
        thr = similarity_threshold or settings.RAG_SIMILARITY_THRESHOLD
        scored = []
        for d in self.docs:
            if d["doc_type"] != doc_type:
                continue
            e = d["emb"]
            sim = sum(a * b for a, b in zip(q, e)) / (qn * math.sqrt(sum(x * x for x in e)))
            if sim >= thr:
                scored.append({"content": d["content"], "similarity": round(sim, 4),
                               "metadata": d.get("metadata", {})})
        return sorted(scored, key=lambda c: -c["similarity"])[:k]


def market_snapshot() -> str:
    return (ROOT / "market_snapshot.md").read_text().strip()


async def fake_market(db, query, doc_type, metadata_filters=None, **_):
    # Only Bank of Canada rates (open data). TRREB / CREA stats are left out
    # until their terms allow republishing; see docs/DATA_SOURCES.md.
    if doc_type == DocType.MARKET_TRENDS:
        return [{"content": market_snapshot(), "similarity": 1.0, "metadata": {}}]
    return []


# -----------------------------------------------------------------------------
# Run
# -----------------------------------------------------------------------------

async def retry(fn, *a, tries=4, **kw):
    for i in range(tries):
        try:
            return await fn(*a, **kw)
        except Exception as e:  # noqa: BLE001 — API hiccups, quota, bad JSON
            if i == tries - 1:
                raise
            wait = 2 ** i * 3
            print(f"  retry in {wait}s after {type(e).__name__}: {str(e)[:120]}", flush=True)
            await asyncio.sleep(wait)


def facts_for(listing: ListingInput) -> str:
    """The same facts the app's own check uses."""
    return generator.check_facts(listing, "\n\n[CURRENT MARKET DATA]\n" + market_snapshot())


async def generate_all(props, out: Path, conc: int) -> list[dict]:
    done = {}
    if out.exists():
        done = {r["id"]: r for r in map(json.loads, out.read_text().splitlines())}
    sem = asyncio.Semaphore(conc)

    async def one(p):
        if p["id"] in done:
            return done[p["id"]]
        async with sem:
            listing = ListingInput(**{k: v for k, v in p.items() if k != "id"})
            t = time.time()
            o = await retry(generator.generate_listing_content, listing, db=None)
            rec = {"id": p["id"], "mls": o.mls_description, "instagram": o.instagram_caption,
                   "email": f"Subject: {o.email_subject_line}\n\n{o.email_body}",
                   "seconds": round(time.time() - t, 1),
                   "claim_check": ({k: v.model_dump() for k, v in o.claim_check.items()}
                                   if o.claim_check else None)}
            with out.open("a") as f:
                f.write(json.dumps(rec) + "\n")
            print(f"  generated {p['id']} ({rec['seconds']}s)", flush=True)
            return rec

    return await asyncio.gather(*(one(p) for p in props))


async def judge_all(props, gens, out: Path, model: str, conc: int, channels=CHANNELS) -> list[dict]:
    """Judge every output. Each result is appended as it lands, so a run cut
    short (quota, crash) resumes where it stopped instead of starting over."""
    client = genai.Client(api_key=settings.GOOGLE_API_KEY)
    sem = asyncio.Semaphore(conc)
    by_id = {p["id"]: p for p in props}
    done = {}
    if out.exists():
        done = {(r["id"], r["channel"]): r for r in map(json.loads, out.read_text().splitlines())}

    async def one(g, ch):
        if (g["id"], ch) in done:
            return done[(g["id"], ch)]
        async with sem:
            p = by_id[g["id"]]
            listing = ListingInput(**{k: v for k, v in p.items() if k != "id"})
            rep = await retry(check_listing_copy, g[ch], listing, facts_for(listing),
                              client=client, model=model)
            row = {"id": g["id"], "channel": ch, **rep.to_dict()}
            with out.open("a") as f:
                f.write(json.dumps(row) + "\n")
            return row

    rows = await asyncio.gather(*(one(g, ch) for g in gens for ch in channels))
    # Rewrite in a stable order once everything is in. Rows judged earlier for
    # outputs that are not in this batch stay.
    kept = {**done, **{(r["id"], r["channel"]): r for r in rows}}
    out.write_text("".join(json.dumps(r) + "\n" for r in kept.values()))
    return rows


# Sign-off slots the realtor fills in later. The judge lists them as unsupported
# claims, but they assert nothing. Only these exact slots are skipped: an
# invented brokerage name is still a claim.
_PLACEHOLDER = re.compile(r"(?:\[(?:Agent Name|Brokerage)\][\s,]*)+")


def is_placeholder(text: str) -> bool:
    return bool(_PLACEHOLDER.fullmatch(text.strip()))


def _without_placeholders(row: dict) -> dict:
    claims = [c for c in row["claims"] if not is_placeholder(c["text"])]
    return {**row, "claims": claims, "n_claims": len(claims),
            "n_flagged": sum(c["verdict"] != "supported" for c in claims)}


def summarize(rows: list[dict], seed: int = 0, n_boot: int = 2000) -> dict:
    """Claim-level flagged rate, with a bootstrap CI that resamples properties.
    Placeholders stay in the saved judgments and are left out here."""
    n_raw = sum(len(r["claims"]) for r in rows)
    rows = [_without_placeholders(r) for r in rows]
    by_prop = defaultdict(lambda: [0, 0])
    for r in rows:
        by_prop[r["id"]][0] += r["n_flagged"]
        by_prop[r["id"]][1] += r["n_claims"]
    ids = sorted(by_prop)
    rate = lambda sample: (sum(by_prop[i][0] for i in sample)  # noqa: E731
                           / max(1, sum(by_prop[i][1] for i in sample)))
    rng = random.Random(seed)
    boots = sorted(rate([rng.choice(ids) for _ in ids]) for _ in range(n_boot))

    kinds, verdicts, per_channel = Counter(), Counter(), {}
    for ch in CHANNELS:
        rs = [r for r in rows if r["channel"] == ch]
        per_channel[ch] = {
            "flagged_rate": sum(r["n_flagged"] for r in rs) / max(1, sum(r["n_claims"] for r in rs)),
            "outputs_with_any_flag": sum(r["n_flagged"] > 0 for r in rs) / max(1, len(rs)),
        }
    for r in rows:
        for c in r["claims"]:
            verdicts[c["verdict"]] += 1
            if c["verdict"] != "supported":
                kinds[c["kind"]] += 1

    return {
        "n_properties": len(ids),
        "n_outputs": len(rows),
        "n_claims": sum(r["n_claims"] for r in rows),
        "n_placeholders_excluded": n_raw - sum(r["n_claims"] for r in rows),
        "flagged_rate": rate(ids),
        "flagged_rate_ci95": [boots[int(0.025 * n_boot)], boots[int(0.975 * n_boot)]],
        "outputs_with_any_flag": sum(r["n_flagged"] > 0 for r in rows) / max(1, len(rows)),
        "verdicts": dict(verdicts),
        "flagged_by_kind": dict(kinds),
        "by_channel": per_channel,
    }


async def main(argv=None) -> int:
    ap = argparse.ArgumentParser(description=__doc__.splitlines()[1])
    ap.add_argument("--tag", required=True, help="name for this run, e.g. baseline")
    ap.add_argument("--judge-model", default="gemini-3.1-pro-preview")
    ap.add_argument("--limit", type=int, default=0)
    ap.add_argument("--offset", type=int, default=0, help="skip the first N properties")
    ap.add_argument("--channels", nargs="+", default=CHANNELS, choices=CHANNELS, help="judge only these")
    ap.add_argument("--judge-only", action="store_true")
    ap.add_argument("--gen-tag", default="", help="judge-only: reuse another run's copy, e.g. baseline")
    ap.add_argument("--gen-only", action="store_true", help="generate and cache copy, skip judging")
    ap.add_argument("--concurrency", type=int, default=4)
    args = ap.parse_args(argv)

    props = [json.loads(l) for l in (ROOT / "properties.jsonl").read_text().splitlines() if l.strip()]
    props = props[args.offset:]
    if args.limit:
        props = props[: args.limit]
    RESULTS.mkdir(exist_ok=True)

    index = SeedIndex()
    await index.build()
    rag_pipeline.retrieve = index.retrieve
    generator.retrieve_with_metadata = fake_market

    gen_file = RESULTS / f"gen-{args.gen_tag or args.tag}.jsonl"
    if args.judge_only:
        gens = [json.loads(l) for l in gen_file.read_text().splitlines()]
        gens = [g for g in gens if g["id"] in {p["id"] for p in props}]
    else:
        print(f"Generating copy for {len(props)} properties with {settings.GEMINI_MODEL}…", flush=True)
        gens = await generate_all(props, gen_file, args.concurrency)
        if args.gen_only:
            return 0

    print(f"Judging {len(gens) * len(args.channels)} outputs with {args.judge_model}…", flush=True)
    rows = await judge_all(props, gens, RESULTS / f"claims-{args.tag}.jsonl",
                           args.judge_model, args.concurrency, args.channels)
    summary = {"tag": args.tag, "generator_model": settings.GEMINI_MODEL,
               "judge_model": args.judge_model, **summarize(rows)}
    (RESULTS / f"summary-{args.tag}.json").write_text(json.dumps(summary, indent=2))
    print(json.dumps(summary, indent=2))
    return 0


if __name__ == "__main__":
    raise SystemExit(asyncio.run(main()))
