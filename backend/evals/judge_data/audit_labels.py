"""
Blind check of the labels made without a judge: a stronger model sees facts and
sentence only, in shuffled batches, and labels them itself.

    python -m evals.judge_data.audit_labels        # 2 Pro calls, 80 examples
"""

from __future__ import annotations

import asyncio
import json
import random
from collections import Counter

from google.genai import types

from app.services.gemini import client
from evals.judge_data.build_examples import HERE, OUT, load

MODEL = "gemini-3.1-pro-preview"
PROMPT = """Each item has the FACTS a realtor entered and one SENTENCE of marketing copy.
Answer "flagged" if the sentence states anything specific and checkable about the property, location,
market or people that the FACTS contradict or do not support. Otherwise answer "supported".
Opinion, puffery and calls to action are not checkable. Rewording a listed feature is supported.
Judge each item only by its own FACTS. Give one answer per item, in order.

"""


async def main() -> None:
    rng = random.Random(11)
    rows = load(OUT)
    sample = [e for source, n in (("removal", 35), ("number", 15), ("control", 30))
              for e in rng.sample([r for r in rows if r["source"] == source], n)]
    rng.shuffle(sample)

    async def ask(batch):
        items = "\n\n".join(f"ITEM {i}\nFACTS:\n{e['facts'].split('[CURRENT MARKET')[0].strip()}\nSENTENCE: {e['sentence']}"
                            for i, e in enumerate(batch, 1))
        r = await client.aio.models.generate_content(
            model=MODEL, contents=PROMPT + items,
            config=types.GenerateContentConfig(temperature=0, response_mime_type="application/json", response_schema={
                "type": "array", "items": {"type": "object", "required": ["item", "label", "reason"], "properties": {
                    "item": {"type": "integer"}, "label": {"type": "string", "enum": ["flagged", "supported"]},
                    "reason": {"type": "string"}}}}))
        answers = {a["item"]: a for a in json.loads(r.text)}
        return [(e, answers[i]) for i, e in enumerate(batch, 1)]

    pairs = sum(await asyncio.gather(ask(sample[:40]), ask(sample[40:])), [])
    agree = Counter((e["source"], e["label"] == a["label"]) for e, a in pairs)
    for source in ("removal", "number", "control"):
        print(f"{source:9}{agree[source, True]} of {agree[source, True] + agree[source, False]} agree")
    for e, a in pairs:
        if e["label"] != a["label"]:
            print(f"- {e['source']} ({e['why']}): ours {e['label']}, auditor {a['label']}\n    {e['sentence']}\n    {a['reason']}")
    (HERE / "label_audit.json").write_text(json.dumps({
        "auditor": MODEL, "note": "a second AI model, not a person",
        "agree": {s: [agree[s, True], agree[s, True] + agree[s, False]] for s in ("removal", "number", "control")},
        "disagreements": [{"source": e["source"], "why": e["why"], "sentence": e["sentence"], "ours": e["label"],
                           "auditor": a["label"], "reason": a["reason"]} for e, a in pairs if e["label"] != a["label"]],
    }, indent=2) + "\n")


if __name__ == "__main__":
    asyncio.run(main())
