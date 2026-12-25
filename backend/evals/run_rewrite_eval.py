"""
Does check-and-rewrite earn its time? A paired test: apply it to drafts that
already exist, so both arms start from the same copy.

    python -m evals.run_rewrite_eval --drafts DRAFTS --tag TAG --checker MODEL

Reads  results/gen-DRAFTS.jsonl   (from run_claim_eval --gen-only, check switched off)
Writes results/gen-TAG.jsonl      (the copy after check-and-rewrite)
       results/check-TAG.jsonl    (what the checker flagged before and after, and seconds)

Then judge both tags with run_claim_eval --judge-only. A piece the checker left
alone is identical in both arms, so its judgment is copied, not paid for twice:
pass --reuse once the drafts have been judged.
"""

from __future__ import annotations

import argparse
import asyncio
import json
import time

from evals.run_claim_eval import CHANNELS, RESULTS, ROOT, genai, generator, market_snapshot, retry, settings

from app.models.listing import ListingInput
from app.services.claim_checker import check_and_fix


def load(name: str) -> list[dict]:
    return [json.loads(line) for line in (RESULTS / name).read_text().splitlines()]


async def run(args) -> None:
    client = genai.Client(api_key=settings.GOOGLE_API_KEY)
    props = {p["id"]: p for p in map(json.loads, (ROOT / "properties.jsonl").read_text().splitlines())}
    sem = asyncio.Semaphore(args.concurrency)

    async def one(draft: dict, ch: str):
        listing = ListingInput(**{k: v for k, v in props[draft["id"]].items() if k != "id"})
        facts = generator.check_facts(listing, "\n\n[CURRENT MARKET DATA]\n" + market_snapshot())
        async with sem:
            start = time.time()
            r = await retry(check_and_fix, draft[ch], listing, facts, client=client, model=args.checker,
                            channel=ch, brokerage=listing.brokerage)
        return {"id": draft["id"], "channel": ch, "checker": args.checker, "changed": r.text != draft[ch],
                "seconds": round(time.time() - start, 1), **r.summary()}, r.text

    drafts = load(f"gen-{args.drafts}.jsonl")
    done = await asyncio.gather(*(one(d, ch) for d in drafts for ch in CHANNELS))
    text = {(row["id"], row["channel"]): t for row, t in done}
    (RESULTS / f"check-{args.tag}.jsonl").write_text("".join(json.dumps(row) + "\n" for row, _ in done))
    (RESULTS / f"gen-{args.tag}.jsonl").write_text("".join(
        json.dumps({"id": d["id"], **{ch: text[d["id"], ch] for ch in CHANNELS}}) + "\n" for d in drafts))
    print(f"{sum(row['changed'] for row, _ in done)} of {len(done)} pieces rewritten")


def reuse(args) -> None:
    """Seed the tag's judgments with those of every piece the rewrite left alone."""
    changed = {(r["id"], r["channel"]) for r in load(f"check-{args.tag}.jsonl") if r["changed"]}
    keep = [r for r in load(f"claims-{args.drafts}.jsonl") if (r["id"], r["channel"]) not in changed]
    (RESULTS / f"claims-{args.tag}.jsonl").write_text("".join(json.dumps(r) + "\n" for r in keep))
    print(f"{len(keep)} judgments reused, {len(changed)} left to judge")


if __name__ == "__main__":
    ap = argparse.ArgumentParser(description=__doc__.splitlines()[1])
    ap.add_argument("--drafts", required=True)
    ap.add_argument("--tag", required=True)
    ap.add_argument("--checker", default=settings.CLAIM_CHECK_MODEL)
    ap.add_argument("--reuse", action="store_true")
    ap.add_argument("--concurrency", type=int, default=4)
    a = ap.parse_args()
    reuse(a) if a.reuse else asyncio.run(run(a))
