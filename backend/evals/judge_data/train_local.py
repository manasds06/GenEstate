"""
Train and score the local judge: a small entailment model that reads the facts
and one sentence and says whether the sentence claims something the facts do
not support. Runs on this computer and makes no API calls.

    .venv-judge/bin/python -m evals.judge_data.train_local score --tag untrained
    .venv-judge/bin/python -m evals.judge_data.train_local train --tag made --data made
    .venv-judge/bin/python -m evals.judge_data.train_local train --tag all --data all
    .venv-judge/bin/python -m evals.judge_data.train_local test --tag all      # once, for the chosen run

Rules fixed before training: the epoch, the run and the flag threshold are
chosen on the validation homes only. Test homes are scored once, at the end.
"""

from __future__ import annotations

import argparse
import json
import math
import random
import time
from pathlib import Path

import torch
from sklearn.metrics import average_precision_score
from transformers import AutoModelForSequenceClassification, AutoTokenizer

HERE = Path(__file__).resolve().parent
BASE = "cross-encoder/nli-deberta-v3-small"
DEVICE = "mps" if torch.backends.mps.is_available() else "cpu"
MAX_LEN = 448
if DEVICE == "mps":
    torch.mps.set_per_process_memory_fraction(0.45)  # leave room for everything else that is open
# Exact code already checks numbers (app.services.claim_checker.check_numbers),
# so they get a smaller share of the made examples.
MAX_NUMBER = 700


def examples(split: str, data: str = "all") -> list[dict]:
    rows = [json.loads(line) for line in (HERE / "examples.jsonl").read_text().splitlines()]
    rows = [r for r in rows if r["split"] == split]
    if split != "train":
        return rows
    random.Random(0).shuffle(rows)
    number = [r for r in rows if r["source"] == "number"][:MAX_NUMBER]
    rest = [r for r in rows if r["source"] != "number"]
    if data == "made":  # no real errors: only what fact removal and number changes can teach
        rest = [r for r in rest if not (r["source"] == "natural" and r["label"] == "flagged")]
    return number + rest


def load_model(where: str | Path):
    tok = AutoTokenizer.from_pretrained(where)
    model = AutoModelForSequenceClassification.from_pretrained(where, dtype=torch.float32).to(DEVICE)
    return tok, model


def flag_logit(model, tok, rows: list[dict]) -> torch.Tensor:
    """Log-odds that the facts do not entail the sentence (neutral or contradiction)."""
    enc = tok([r["facts"] for r in rows], [r["sentence"] for r in rows], truncation="only_first",
              max_length=MAX_LEN, padding=True, pad_to_multiple_of=64, return_tensors="pt").to(DEVICE)
    logits = model(**enc).logits
    yes = next(i for i, name in model.config.id2label.items() if name.lower() == "entailment")
    no = [i for i in range(logits.shape[1]) if i != yes]
    return torch.logsumexp(logits[:, no], dim=1) - logits[:, yes]


def batches(rows: list[dict], size: int, rng: random.Random | None = None) -> list[list[dict]]:
    """Batches of similar length, to waste little on padding."""
    rows = sorted(rows, key=lambda r: len(r["facts"]) + len(r["sentence"]) + (rng.random() * 120 if rng else 0))
    out = [rows[i:i + size] for i in range(0, len(rows), size)]
    if rng:
        rng.shuffle(out)
    return out


@torch.no_grad()
def predict(model, tok, rows: list[dict]) -> list[dict]:
    model.eval()
    return [{**{k: r[k] for k in ("property", "channel", "sentence", "label", "why")}, "score": s}
            for b in batches(rows, 32) for r, s in zip(b, torch.sigmoid(flag_logit(model, tok, b)).tolist())]


def ap(preds: list[dict]) -> float:
    return float(average_precision_score([p["label"] == "flagged" for p in preds], [p["score"] for p in preds]))


def at(preds: list[dict], threshold: float) -> dict:
    hit = [p for p in preds if p["score"] >= threshold]
    tp, pos = sum(p["label"] == "flagged" for p in hit), sum(p["label"] == "flagged" for p in preds)
    return {"flagged": len(hit), "correct": tp, "real": pos,
            "precision": tp / len(hit) if hit else 0.0, "recall": tp / pos}


def best_threshold(preds: list[dict], precision: float = 0.9) -> float:
    """The lowest threshold that keeps this precision; if none does, the best F1."""
    options = [(t, at(preds, t)) for t in sorted({p["score"] for p in preds})]
    good = [(m["recall"], t) for t, m in options if m["precision"] >= precision]
    if good:
        return max(good)[1]
    return max(options, key=lambda o: 2 * o[1]["correct"] / (o[1]["flagged"] + o[1]["real"]))[0]


def save(tag: str, name: str, value) -> None:
    (HERE / "model" / tag).mkdir(parents=True, exist_ok=True)
    (HERE / "model" / tag / name).write_text(json.dumps(value, indent=2) + "\n")


def train(tag: str, data: str, epochs: int, lr: float, size: int, seed: int) -> None:
    torch.manual_seed(seed)
    rng = random.Random(seed)
    tok, model = load_model(BASE)
    rows, val = examples("train", data), examples("val")
    steps = epochs * math.ceil(len(rows) / size)
    opt = torch.optim.AdamW(model.parameters(), lr=lr, weight_decay=0.01)
    warm = max(1, steps // 10)
    sched = torch.optim.lr_scheduler.LambdaLR(
        opt, lambda s: (s + 1) / warm if s < warm else max(0.0, (steps - s) / (steps - warm)))
    log = [{"epoch": 0, "val_ap": ap(predict(model, tok, val))}]
    print(f"{tag}: {len(rows)} examples, {steps} steps, untrained val AP {log[0]['val_ap']:.3f}", flush=True)
    best, start, step = -1.0, time.time(), 0
    for epoch in range(1, epochs + 1):
        model.train()
        for b in batches(rows, size, rng):
            loss = 0.0
            for part in (b[i:i + 8] for i in range(0, len(b), 8)):  # same gradient, half the memory
                y = torch.tensor([float(r["label"] == "flagged") for r in part], device=DEVICE)
                part_loss = torch.nn.functional.binary_cross_entropy_with_logits(
                    flag_logit(model, tok, part), y, reduction="sum") / len(b)
                part_loss.backward()
                loss += part_loss.item()
            torch.nn.utils.clip_grad_norm_(model.parameters(), 1.0)
            opt.step()
            sched.step()
            opt.zero_grad()
            step += 1
            if step % 20 == 0 and DEVICE == "mps":
                torch.mps.empty_cache()
            if step in (20, 100) or step % 250 == 0:
                print(f"  step {step}/{steps} loss {loss:.3f} {time.time() - start:.0f}s", flush=True)
        preds = predict(model, tok, val)
        log.append({"epoch": epoch, "val_ap": ap(preds)})
        print(f"  epoch {epoch}: val AP {log[-1]['val_ap']:.3f} {at(preds, best_threshold(preds))}", flush=True)
        if log[-1]["val_ap"] > best:
            best = log[-1]["val_ap"]
            model.save_pretrained(HERE / "model" / tag)
            tok.save_pretrained(HERE / "model" / tag)
            save(tag, "val.json", preds)
            save(tag, "run.json", {"base": BASE, "data": data, "examples": len(rows), "lr": lr, "batch": size,
                                   "seed": seed, "best_epoch": epoch, "threshold": best_threshold(preds), "log": log})


if __name__ == "__main__":
    a = argparse.ArgumentParser(description=__doc__.splitlines()[1])
    a.add_argument("step", choices=("score", "train", "test"))
    a.add_argument("--tag", required=True)
    a.add_argument("--data", choices=("all", "made"), default="all")
    a.add_argument("--epochs", type=int, default=3)
    a.add_argument("--lr", type=float, default=2e-5)
    a.add_argument("--batch", type=int, default=16)
    a.add_argument("--seed", type=int, default=0)
    a = a.parse_args()
    if a.step == "train":
        train(a.tag, a.data, a.epochs, a.lr, a.batch, a.seed)
    else:
        split = "val" if a.step == "score" else "test"
        where = HERE / "model" / a.tag
        tok, model = load_model(where if (where / "config.json").exists() else BASE)
        preds = predict(model, tok, examples(split))
        save(a.tag, f"{split}.json", preds)
        # Always the validation threshold: never one tuned on the test homes.
        t = best_threshold(json.loads((HERE / "model" / a.tag / "val.json").read_text()))
        print(f"{a.tag} {split}: AP {ap(preds):.3f}, threshold {t:.3f}, {at(preds, t)}")
