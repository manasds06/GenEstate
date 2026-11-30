"""Unit tests for the deterministic layer of the claim checker (no API calls)."""

import pytest

from app.models.listing import ListingInput
from app.services.claim_checker import Claim, check_numbers, merge


@pytest.fixture
def home() -> ListingInput:
    return ListingInput(
        address="18 Larkfield Crescent, Mississauga, ON",
        price=1_849_000, bedrooms=4, bathrooms=3.5, sqft=3100,
        features=["finished basement"],
    )


def verdicts(text, listing):
    return [(c.evidence.split(" =")[0], c.verdict) for c in check_numbers(text, listing)]


def test_correct_numbers_supported(home):
    text = "This 4-bedroom, 3.5-bath home offers 3,100 sq ft, listed at $1,849,000."
    assert verdicts(text, home) == [
        ("bedrooms", "supported"), ("bathrooms", "supported"),
        ("sqft", "supported"), ("price", "supported"),
    ]


def test_word_numbers_and_half_baths(home):
    text = "Four bedrooms and three and a half bathrooms."
    assert verdicts(text, home) == [("bedrooms", "supported"), ("bathrooms", "supported")]


def test_wrong_numbers_contradicted(home):
    text = "A 5 bedroom, 4 bath home with 3,400 square feet, priced at $1,999,000."
    assert [v for _, v in verdicts(text, home)] == ["contradicted"] * 4


def test_rounded_price_ok(home):
    assert verdicts("Yours for $1.85M.", home) == [("price", "supported")]


def test_hedged_sqft_within_ten_percent(home):
    assert verdicts("nearly 3,000 sq ft of living space", home) == [("sqft", "supported")]
    assert verdicts("exactly 3,000 sq ft", home) == [("sqft", "contradicted")]


def test_other_dollar_amounts_left_to_judge(home):
    # Not the list price: the number check must not call these wrong.
    text = "The average price in Mississauga is $1,100,000. Over $80,000 in upgrades. Fees $720."
    assert verdicts(text, home) == []


def test_merge_drops_only_pure_number_duplicates(home):
    numbers = check_numbers("4 bedrooms", home)
    judged = [
        Claim("4 bedrooms", "property", "supported"),
        Claim("4 bedrooms with heated floors", "property", "unsupported"),
        Claim("steps to the GO station", "location", "unsupported"),
    ]
    report = merge(numbers, judged)
    texts = [c.text for c in report.claims]
    assert texts == ["4 bedrooms", "4 bedrooms with heated floors", "steps to the GO station"]
    assert report.claims[0].source == "numbers"
    assert len(report.flagged) == 2
    assert report.unsupported_rate == pytest.approx(2 / 3)


# -----------------------------------------------------------------------------
# check_and_fix with a fake model client
# -----------------------------------------------------------------------------

import asyncio
import json
from types import SimpleNamespace

from app.services.claim_checker import check_and_fix


class FakeClient:
    """Judges by looking for planted phrases; 'rewrites' by applying a fixed edit."""

    def __init__(self, bad_phrases, rewrite):
        self.bad, self.rewrite, self.calls = bad_phrases, rewrite, []
        self.aio = SimpleNamespace(models=SimpleNamespace(generate_content=self._gen))

    async def _gen(self, model, contents, config):
        self.calls.append("judge" if "You audit" in contents else "rewrite")
        copy = contents.rsplit("COPY:\n", 1)[1]
        if self.calls[-1] == "rewrite":
            return SimpleNamespace(text=self.rewrite(copy))
        claims = [{"text": p, "kind": "location", "verdict": "unsupported", "evidence": "none"}
                  for p in self.bad if p in copy]
        return SimpleNamespace(text=json.dumps({"claims": claims}))


def run(coro):
    return asyncio.run(coro)


def test_clean_copy_is_not_rewritten(home):
    client = FakeClient(["steps to the GO"], rewrite=lambda c: "SHOULD NOT HAPPEN")
    r = run(check_and_fix("A 4 bedroom home.", home, "facts", client=client, model="m"))
    assert r.text == "A 4 bedroom home." and not r.rewritten
    assert client.calls == ["judge"]


def test_flagged_claim_is_rewritten_and_rechecked(home):
    client = FakeClient(["steps to the GO"],
                        rewrite=lambda c: c.replace(", steps to the GO", ""))
    r = run(check_and_fix("A 4 bedroom home, steps to the GO.", home, "facts", client=client, model="m"))
    assert r.text == "A 4 bedroom home." and r.rewritten
    assert r.summary()["flagged_before"] == ["steps to the GO"]
    assert r.summary()["flagged_after"] == []
    assert client.calls == ["judge", "rewrite", "judge"]


def test_worse_rewrite_is_discarded(home):
    client = FakeClient(["steps to the GO", "top schools"],
                        rewrite=lambda c: c + " Near top schools.")
    original = "A 4 bedroom home, steps to the GO."
    r = run(check_and_fix(original, home, "facts", client=client, model="m"))
    assert r.text == original and not r.rewritten


def test_wording_violation_is_rewritten(home):
    client = FakeClient([], rewrite=lambda c: c.replace("Perfect for growing families: f", "F"))
    text = "Perfect for growing families: four bedrooms."
    r = run(check_and_fix(text, home, "facts", client=client, model="m", channel="mls"))
    assert r.text == "Four bedrooms." and r.rewritten
    assert r.summary()["wording"] == []


def test_signoff_fills_placeholders_and_appends():
    from app.services.generator import _ensure_signoff

    named = ListingInput(address="1 A St, Ajax, ON", price=1, bedrooms=1, bathrooms=1, sqft=1,
                         agent_name="Sam Lee", brokerage="Lakeview Realty Inc., Brokerage")
    assert _ensure_signoff("Hi!\n[Agent Name], [Brokerage]", named) == "Hi!\nSam Lee, Lakeview Realty Inc., Brokerage"
    assert _ensure_signoff("Hi!", named) == "Hi!\n\nSam Lee, Lakeview Realty Inc., Brokerage"
    anon = ListingInput(address="1 A St, Ajax, ON", price=1, bedrooms=1, bathrooms=1, sqft=1)
    assert _ensure_signoff("Hi!", anon) == "Hi!\n\n[Agent Name], [Brokerage]"
