"""
Generate and judge copy for the judge-data properties. Both steps save as they
go and carry on where they stopped, so a used-up daily quota costs nothing.

    python -m evals.judge_data.run generate --split test
    python -m evals.judge_data.run judge --split test --listings 15   # 3 Pro calls each
    python -m evals.judge_data.run daily                              # 35 listings, 105 calls
    python -m evals.judge_data.run status
"""

from __future__ import annotations

import argparse
import asyncio

from google.genai import errors

from app.services import generator, rag_pipeline
from evals.judge_data.build_examples import HERE, load
from evals.judge_data.november_prompts import PROMPTS, STYLE_ONLY_RULE
from evals.run_claim_eval import CHANNELS, SeedIndex, fake_market, generate_all, judge_all

SPLITS = ("train", "val", "test")
JUDGE = "gemini-3.1-pro-preview"


def use_november_prompts() -> None:
    assemble = rag_pipeline._assemble_prompt

    def without_rule(*args, **kwargs) -> str:
        prompt = assemble(*args, **kwargs)
        assert STYLE_ONLY_RULE in prompt, "the prompt wording changed: update november_prompts.py"
        return prompt.replace(STYLE_ONLY_RULE, "")

    rag_pipeline._assemble_prompt = without_rule
    rag_pipeline.SYSTEM_PROMPTS.update(PROMPTS)


async def generate(split: str, concurrency: int) -> None:
    generator.settings.CLAIM_CHECK_ENABLED = False  # raw drafts: the mistakes are the data
    if split == "train":
        use_november_prompts()
    index = SeedIndex()
    await index.build()
    rag_pipeline.retrieve = index.retrieve
    generator.retrieve_with_metadata = fake_market
    props = [p for p in load(HERE / "properties.jsonl") if p["split"] == split]
    await generate_all(props, HERE / f"copy-{split}.jsonl", concurrency)


async def judge(split: str, listings: int, concurrency: int) -> int | None:
    """Judge up to this many listings. Returns how many, or None when the quota ran out."""
    out = HERE / f"judged-{split}.jsonl"
    done = {(r["id"], r["channel"]) for r in load(out)}
    copy = sorted(load(HERE / f"copy-{split}.jsonl"), key=lambda r: r["id"])
    todo = [c for c in copy if any((c["id"], ch) not in done for ch in CHANNELS)][:listings]
    props = [p for p in load(HERE / "properties.jsonl") if p["split"] == split]
    try:
        await judge_all(props, todo, out, JUDGE, concurrency)
    except errors.APIError as e:
        if e.code != 429:
            raise
        print("Daily Pro quota is used up. Run the same command tomorrow.")
        return None
    return len(todo)


async def daily(listings: int, concurrency: int) -> None:
    """One day's share: the test set first, then validation, then train."""
    for split in ("test", "val", "train"):
        if listings <= 0:
            return
        judged = await judge(split, listings, concurrency)
        if judged is None:
            return
        listings -= judged


def status() -> None:
    for split in SPLITS:
        n = sum(p["split"] == split for p in load(HERE / "properties.jsonl"))
        print(f"{split:6}{n} properties, {len(load(HERE / f'copy-{split}.jsonl'))} written, "
              f"{len(load(HERE / f'judged-{split}.jsonl'))} of {n * len(CHANNELS)} pieces judged")


if __name__ == "__main__":
    ap = argparse.ArgumentParser(description=__doc__.splitlines()[1])
    ap.add_argument("step", choices=("generate", "judge", "daily", "status"))
    ap.add_argument("--split", choices=SPLITS, default="test")
    ap.add_argument("--listings", type=int, default=35)
    ap.add_argument("--concurrency", type=int, default=5)
    a = ap.parse_args()
    if a.step == "status":
        status()
    elif a.step == "daily":
        asyncio.run(daily(a.listings, a.concurrency))
        status()
    else:
        asyncio.run(generate(a.split, a.concurrency) if a.step == "generate" else judge(a.split, a.listings, a.concurrency))
