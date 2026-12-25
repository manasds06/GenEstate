"""
Turn judged copy into sentence-level training examples, without new judge calls.

    python -m evals.judge_data.build_examples

An example is (facts, sentence, label). Sources:

  natural    the judge's own verdicts on the sentence
  removal    a sentence about one feature, with that feature deleted from the
             facts: what was supported no longer is
  control    the same sentence with a DIFFERENT feature deleted: still
             supported. Without these a model could learn "short facts = flag"
  number     a bed, bath, size or price the sentence states, changed in the facts

Every example keeps its property's split. Sentences are used only when the
judge's quoted claims can be found in them word for word.
"""

from __future__ import annotations

import json
import random
import re
from collections import Counter
from pathlib import Path

from app.models.listing import ListingInput
from evals.run_claim_eval import CHANNELS, ROOT, facts_for, is_placeholder

HERE = Path(__file__).resolve().parent
RESULTS = ROOT / "results"
OUT = HERE / "examples.jsonl"
# judgments file -> the copy it judged
NOVEMBER = {"judge-v2": "baseline", "prompt-only": "prompt-only", "fixed-v2": "fixed-v2"}
DECEMBER = {t: t for t in ("lite-drafts", "lite-fixed-by-lite", "lite-fixed-by-3.8", "lite-old-prompt")}

STOP = set("a an and at by for from in into is it its near new of on one or per plus that the this to two with your".split())


def stems(text: str) -> set[str]:
    words = re.findall(r"[a-z]+|\d+", text.lower())
    return {re.sub(r"(ing|ed|es|s|e|y)$", "", w) if len(w) > 4 else w for w in words if w not in STOP}


def norm(text: str) -> str:
    return re.sub(r"\s+", " ", text.replace("’", "'").replace("*", "")).strip(" .,!?;:").lower()


def sentences(text: str) -> list[str]:
    parts = re.split(r"(?<=[.!?])\s+|\n+", text)
    return [p.strip() for p in parts if len(p.split()) >= 3]


def is_noise(claim: dict) -> bool:
    """Flags that are not errors: unfilled sign-off slots, and the agent saying whom they represent."""
    t = claim["text"].lower()
    return is_placeholder(claim["text"]) or "[brokerage]" in t or "[agent name]" in t or "representing the seller" in t


def about(claim_text: str, features: list[str]) -> list[str]:
    """Features this claim shares a content word with."""
    c = stems(claim_text)
    return [f for f in features if stems(f) & c]


def without(p: dict, feature: str) -> dict:
    return {**p, "features": [f for f in p["features"] if f != feature]}


def still_implied(sentence: str, feature: str, p: dict) -> bool:
    """Could another fact support this feature's words? Then deleting it proves nothing."""
    rest = " ".join([p["address"], p.get("neighborhood") or "", p["style"], p["property_type"],
                     *(f for f in p["features"] if f != feature)])
    if feature == "needs updating" and "sold as-is" in p["features"]:
        return True
    return bool(stems(feature) & stems(rest) & stems(sentence))


NUMBER = {
    "bedrooms": (r"(\d+)[\s-]*(?:bed(?:room)?s?)\b", [-1, 1]),
    "bathrooms": (r"(\d+(?:\.\d)?)[\s-]*(?:bath(?:room)?s?)\b", [-1, 1]),
    "sqft": (r"([\d,]{3,})\s*(?:sq\.?\s*f(?:ee)?t|square\s+f(?:ee|oo)t)", [-400, -250, 250, 400]),
    "price": (r"\$([\d,]{7,})", [-150_000, -90_000, 90_000, 150_000]),
}


def examples_for(p: dict, channel: str, text: str, claims: list[dict], rng: random.Random) -> list[dict]:
    listing = {k: v for k, v in p.items() if k not in ("id", "split")}
    out = []

    def add(sentence: str, facts_from: dict, label: str, source: str, why: str) -> None:
        out.append({"property": p["id"], "split": p["split"], "channel": channel, "source": source,
                    "label": label, "sentence": sentence, "why": why,
                    "facts": facts_for(ListingInput(**facts_from))})

    for sentence in sentences(text):
        s = norm(sentence)
        inside = [c for c in claims if norm(c["text"]) and norm(c["text"]) in s and not is_noise(c)]
        if not inside:
            continue
        flagged = [c for c in inside if c["verdict"] != "supported"]
        if flagged:
            add(sentence, listing, "flagged", "natural", flagged[0]["text"])
            continue
        add(sentence, listing, "supported", "natural", "")

        named = {f for c in inside if c["source"] == "judge" for f in about(c["text"], p["features"])
                 if f.lower() in c["evidence"].lower()}
        for feature in sorted(named):
            if not still_implied(sentence, feature, listing):
                add(sentence, without(listing, feature), "flagged", "removal", feature)
        unrelated = [f for f in p["features"] if not stems(f) & stems(sentence)]
        if named and unrelated:
            gone = rng.choice(unrelated)
            add(sentence, without(listing, gone), "supported", "control", gone)

        stated = [k for k, (rx, _) in NUMBER.items() if (m := re.search(rx, sentence, re.I))
                  and float(m.group(1).replace(",", "")) == float(listing[k])]
        if stated:
            field = rng.choice(stated)
            value = listing[field] + rng.choice(NUMBER[field][1])
            if value > 0:
                add(sentence, {**listing, field: value}, "flagged", "number", f"{field} {listing[field]} -> {value}")
    return out


def load(path: Path) -> list[dict]:
    return [json.loads(line) for line in path.read_text().splitlines()] if path.exists() else []


def build() -> list[dict]:
    old = {p["id"]: {**p, "split": "train"} for p in load(ROOT / "properties.jsonl")}
    new = {p["id"]: p for p in load(HERE / "properties.jsonl")}
    sources = [(old, RESULTS / f"gen-{g}.jsonl", RESULTS / f"claims-{c}.jsonl")
               for c, g in {**NOVEMBER, **DECEMBER}.items()]
    sources += [(new, HERE / f"copy-{s}.jsonl", HERE / f"judged-{s}.jsonl") for s in ("train", "val", "test")]
    rng = random.Random(0)
    seen, out = set(), []
    for props, copy_file, judged_file in sources:
        copy = {r["id"]: r for r in load(copy_file)}
        for row in load(judged_file):
            p, ch = props[row["id"]], row["channel"]
            assert ch in CHANNELS
            made = examples_for(p, ch, copy[row["id"]][ch], row["claims"], rng)
            if p["split"] != "train":  # evaluate on what the model really wrote
                made = [e for e in made if e["source"] == "natural"]
            for e in made:
                key = (e["property"], norm(e["sentence"]), e["facts"])
                if key not in seen:
                    seen.add(key)
                    out.append(e)
    return out


if __name__ == "__main__":
    rows = build()
    OUT.write_text("".join(json.dumps(r) + "\n" for r in rows))
    for (split, source, label), n in sorted(Counter((r["split"], r["source"], r["label"]) for r in rows).items()):
        print(f"{split:6}{source:9}{label:10}{n}")
