"""Unit tests for the claim eval's summary (no API calls)."""

import pytest

from evals.run_claim_eval import is_placeholder, summarize


@pytest.mark.parametrize("text", [
    "[Agent Name], [Brokerage]", "[Agent Name]", "[Brokerage]", " [Agent Name],\n[Brokerage] ",
])
def test_template_slots_are_placeholders(text):
    assert is_placeholder(text)


@pytest.mark.parametrize("text", [
    "GenEstate Realty", "", "[Brokerage] has buyers waiting", "[Agent Name], GenEstate Realty",
    "[heated floors]",
])
def test_real_claims_are_not_placeholders(text):
    assert not is_placeholder(text)


def claim(text, verdict, kind="other"):
    return {"text": text, "kind": kind, "verdict": verdict}


def test_summary_leaves_placeholders_out_of_every_count():
    rows = [
        {"id": "p1", "channel": "mls", "n_claims": 3, "n_flagged": 2, "claims": [
            claim("3 bedrooms", "supported", "property"),
            claim("near transit", "unsupported", "location"),
            claim("[Brokerage]", "unsupported")]},
        {"id": "p1", "channel": "instagram", "n_claims": 2, "n_flagged": 1, "claims": [
            claim("3 bedrooms", "supported", "property"),
            claim("[Agent Name], [Brokerage]", "unsupported")]},
    ]
    s = summarize(rows, n_boot=40)
    assert s["n_claims"] == 3
    assert s["n_placeholders_excluded"] == 2
    assert s["flagged_rate"] == pytest.approx(1 / 3)
    assert s["outputs_with_any_flag"] == 0.5
    assert s["verdicts"] == {"supported": 2, "unsupported": 1}
    assert s["flagged_by_kind"] == {"location": 1}
    assert s["by_channel"]["mls"] == {"flagged_rate": 0.5, "outputs_with_any_flag": 1.0}
    assert s["by_channel"]["instagram"] == {"flagged_rate": 0.0, "outputs_with_any_flag": 0.0}
