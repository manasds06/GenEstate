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
