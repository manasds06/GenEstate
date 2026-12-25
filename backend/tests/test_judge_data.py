"""The training data for the local judge: no leaks between splits, labels that follow from the facts."""
import json
import random

import pytest

from app.models.listing import ListingInput
from evals.judge_data.build_examples import examples_for
from evals.judge_data.make_properties import OUT, SPLITS, TEST_ONLY, build
from evals.judge_data.november_prompts import STYLE_ONLY_RULE

HOME = {"id": "x1", "split": "train", "address": "9 Test Road, Milton, ON", "price": 900000, "bedrooms": 3,
        "bathrooms": 2, "sqft": 1500, "property_type": "detached", "style": "family", "tone": "warm",
        "neighborhood": None, "features": ["finished basement", "metal roof"]}


def claim(text, evidence, verdict="supported"):
    return {"text": text, "kind": "property", "verdict": verdict, "evidence": evidence, "source": "judge"}


def test_properties_are_valid_reproducible_and_split_without_leaks():
    props = build()
    assert "".join(json.dumps(p) + "\n" for p in props) == OUT.read_text()
    streets, unseen = {}, {name for name, _, _ in TEST_ONLY}
    for p in props:
        ListingInput(**{k: v for k, v in p.items() if k not in ("id", "split")})
        streets.setdefault(p["address"].split(",")[0].split(" ", 1)[1], set()).add(p["split"])
        assert p["split"] == "test" or not unseen & set(p["features"])
    assert all(len(s) == 1 for s in streets.values())
    assert {s: sum(p["split"] == s for p in props) for s in SPLITS} == SPLITS


def test_deleting_the_fact_behind_a_sentence_flags_it_and_deleting_another_does_not():
    made = examples_for(HOME, "mls", "Relax in the finished basement.",
                        [claim("finished basement", "Notable Features: finished basement, metal roof")], random.Random(0))
    by = {e["source"]: e for e in made}
    assert by["natural"]["label"] == by["control"]["label"] == "supported"
    assert by["removal"]["label"] == "flagged"
    assert "basement" not in by["removal"]["facts"] and "metal roof" in by["removal"]["facts"]
    assert "basement" in by["control"]["facts"] and "metal roof" not in by["control"]["facts"]


def test_no_removal_example_when_another_fact_still_supports_the_sentence():
    home = {**HOME, "features": ["finished basement", "basement apartment"]}
    made = examples_for(home, "mls", "Relax in the finished basement.",
                        [claim("finished basement", "finished basement, basement apartment")], random.Random(0))
    assert "removal" not in {e["source"] for e in made}


def test_changed_number_is_flagged_and_judge_flags_are_kept():
    made = examples_for(HOME, "mls", "This home has 3 bedrooms. It has heated floors throughout.",
                        [claim("3 bedrooms", "bedrooms = 3"), claim("heated floors", "none", "unsupported")], random.Random(0))
    assert [(e["source"], e["label"]) for e in made] == [
        ("natural", "supported"), ("number", "flagged"), ("natural", "flagged")]
    assert "Bedrooms: 3" not in made[1]["facts"]


@pytest.mark.parametrize("text", ["[Agent Name], [Brokerage] here for you", "I am representing the seller here"])
def test_sign_off_flags_are_not_training_errors(text):
    assert examples_for(HOME, "email", text, [claim(text, "none", "unsupported")], random.Random(0)) == []


def test_the_rule_left_out_of_train_copy_is_still_in_the_live_prompt():
    from app.services.rag_pipeline import OutputFormat, _assemble_prompt
    assert STYLE_ONLY_RULE in _assemble_prompt("facts", "refs", OutputFormat.PLAIN_TEXT)


def _fake_judging(tmp_path, monkeypatch, fail_after=None):
    """A small judge-data folder and a stand-in for the paid judge call."""
    from types import SimpleNamespace

    from google.genai import errors

    from evals import run_claim_eval
    from evals.judge_data import run

    props = [{**HOME, "id": f"{s}{i}", "split": s} for s in ("test", "val", "train") for i in range(3)]
    (tmp_path / "properties.jsonl").write_text("".join(json.dumps(p) + "\n" for p in props))
    for s in ("test", "val", "train"):
        (tmp_path / f"copy-{s}.jsonl").write_text("".join(
            json.dumps({"id": p["id"], "mls": "a", "instagram": "b", "email": "c"}) + "\n" for p in props if p["split"] == s))
    calls = []

    async def fake(*args, **kwargs):
        if fail_after is not None and len(calls) >= fail_after:
            raise errors.ClientError(429, {"error": {"message": "quota"}})
        calls.append(1)
        return SimpleNamespace(to_dict=lambda: {"claims": []})

    async def no_wait(fn, *a, **kw):
        return await fn(*a, **kw)

    monkeypatch.setattr(run, "HERE", tmp_path)
    monkeypatch.setattr(run_claim_eval, "check_listing_copy", fake)
    monkeypatch.setattr(run_claim_eval, "retry", no_wait)

    def judged(split):
        path = tmp_path / f"judged-{split}.jsonl"
        return [json.loads(x)["id"] for x in path.read_text().splitlines()] if path.exists() else []
    return run, calls, judged


def test_a_second_day_keeps_the_first_days_judgments(tmp_path, monkeypatch):
    import asyncio
    run, calls, judged = _fake_judging(tmp_path, monkeypatch)
    asyncio.run(run.judge("test", 2, 1))
    asyncio.run(run.judge("test", 2, 1))
    assert len(judged("test")) == len(calls) == 9 and set(judged("test")) == {"test0", "test1", "test2"}


def test_daily_fills_test_then_val_then_train_and_stays_in_budget(tmp_path, monkeypatch):
    import asyncio
    run, calls, judged = _fake_judging(tmp_path, monkeypatch)
    asyncio.run(run.daily(5, 1))
    assert (len(judged("test")), len(judged("val")), len(judged("train")), len(calls)) == (9, 6, 0, 15)


def test_daily_stops_at_the_quota_and_keeps_what_was_judged(tmp_path, monkeypatch, capsys):
    import asyncio
    run, calls, judged = _fake_judging(tmp_path, monkeypatch, fail_after=4)
    asyncio.run(run.daily(9, 1))
    assert len(judged("test")) == 4 and judged("val") == [] and "quota" in capsys.readouterr().out
