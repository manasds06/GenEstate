"""
Check the AI judge against a person, on the test homes.

    python -m evals.judge_data.human_labels make     # writes label_claims.html
    python -m evals.judge_data.human_labels score    # reads human_labels.json

The page shows 50 claims: every one the judge flagged plus a random sample of
the rest, shuffled, with the verdicts left out so they cannot sway the reader.
"""

from __future__ import annotations

import argparse
import json
import random
from pathlib import Path

from app.models.listing import ListingInput
from evals.judge_data.build_examples import HERE, is_noise, load, norm, sentences
from evals.run_claim_eval import facts_for

TOTAL = 50
PAGE = HERE / "label_claims.html"
ANSWERS = HERE / "human_labels.json"


def pick() -> list[dict]:
    """The claims to label. Same list every time, so answers can be matched later."""
    props = {p["id"]: p for p in load(HERE / "properties.jsonl")}
    copy = {r["id"]: r for r in load(HERE / "copy-test.jsonl")}
    flagged, rest = [], []
    for row in load(HERE / "judged-test.jsonl"):
        listing = {k: v for k, v in props[row["id"]].items() if k not in ("id", "split")}
        text = sentences(copy[row["id"]][row["channel"]])
        for i, c in enumerate(row["claims"]):
            # Numbers are checked by exact code, not by the judge.
            if c["source"] != "judge" or is_noise(c):
                continue
            sentence = next((s for s in text if norm(c["text"]) in norm(s)), None)
            if sentence:
                (rest if c["verdict"] == "supported" else flagged).append({
                    "key": f"{row['id']}-{row['channel']}-{i}", "claim": c["text"], "sentence": sentence,
                    "facts": facts_for(ListingInput(**listing)), "verdict": c["verdict"]})
    rng = random.Random(7)
    chosen = flagged + rng.sample(rest, 120)[:TOTAL - len(flagged)]
    rng.shuffle(chosen)
    return chosen


def make() -> None:
    shown = [{k: v for k, v in c.items() if k != "verdict"} for c in pick()]
    data = json.dumps(shown).replace("<", "\\u003c")
    PAGE.write_text((HERE / "label_page.html").read_text().replace("/*CLAIMS*/[]", data))
    print(f"{len(shown)} claims in {PAGE}")


def score() -> None:
    answers = json.loads(ANSWERS.read_text())
    rows = [(c["verdict"] != "supported", answers[c["key"]] == "no")
            for c in pick() if answers.get(c["key"]) in ("yes", "no")]
    both = sum(j and h for j, h in rows)
    judge, person = sum(j for j, _ in rows), sum(h for _, h in rows)
    print(f"{len(rows)} labelled, {sum(a == 'unsure' for a in answers.values())} marked unsure")
    print(f"agree on {sum(j == h for j, h in rows)} of {len(rows)}")
    print(f"judge flagged {judge}, the person agreed on {both}")
    # Supported claims were sampled, flagged ones were not, so this is not a recall for all copy.
    print(f"the person flagged {person - both} claims the judge passed, in a sample of {len(rows) - judge}")


if __name__ == "__main__":
    ap = argparse.ArgumentParser(description=__doc__.splitlines()[1])
    ap.add_argument("step", choices=("make", "score"))
    {"make": make, "score": score}[ap.parse_args().step]()
