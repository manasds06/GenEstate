"""Unit tests for the Ontario advertising wording checker."""

import pytest

from app.services.wording_checker import check_wording


def rules(text, channel="mls", brokerage=None):
    return [f.rule for f in check_wording(text, channel=channel, brokerage=brokerage)]


@pytest.mark.parametrize("text", [
    "Ideal for a quiet couple.",
    "Perfect for growing families!",
    "Suitable for a single professional.",
    "Great for first-time buyers... and perfect for young families.",
    "Designed for empty nesters.",
    "Perfect for students near campus.",
])
def test_people_preference_flagged(text):
    assert "people-preference" in rules(text)


@pytest.mark.parametrize("text", [
    "Adult building with a gym.",
    "Not suitable for children.",
    "No ODSP.",
])
def test_exclusions_flagged(text):
    assert "people-exclusion" in rules(text)


@pytest.mark.parametrize("text", [
    # Describing the home, not the buyer: must stay clean.
    "Perfect for entertaining, with an open-concept main floor.",
    "Ideal for a home office or nursery.",
    "Great for investors: currently tenanted.",
    "Three bedrooms, a fenced backyard and a finished basement.",
    "Sold as-is. Bring your ideas.",
    "Browse more homes on Realtor.ca or call your REALTOR®.",
    "Steps from parks, schools and transit.",
])
def test_ordinary_listing_language_is_clean(text):
    assert rules(text) == []


def test_reco_review_rules():
    assert "superlative" in rules("The best value in Ajax, priced lowest on the street.")
    assert "volume-or-award" in rules("I've sold 120 homes in Erin Mills.")
    assert "guarantee" in rules("Guaranteed sale or I'll buy it! Free home evaluation.")
    assert "sold" in rules("Just sold over asking in 4 days!")
    assert "no-pets" in rules("No pets allowed.")


def test_non_permitted_titles():
    assert "non-permitted-title" in rules("Your local real estate expert.")
    assert "non-permitted-title" in rules("Call your Realtor today.")
    assert rules("Call your REALTOR® today.") == []


def test_brokerage_identification():
    caption = "New on the market in Ajax! DM for details."
    assert "brokerage-missing" in rules(caption, channel="instagram")
    assert "brokerage-missing" not in rules(caption + "\n[Agent Name], [Brokerage]", channel="instagram")
    assert "brokerage-missing" not in rules(caption + " Lakeview Realty Inc., Brokerage",
                                            channel="instagram", brokerage="Lakeview Realty Inc.")
    # An invented brokerage name does not count when the real one is known.
    assert "brokerage-missing" in rules(caption + " GenEstate Realty", channel="email",
                                        brokerage="Lakeview Realty Inc.")
    # MLS text sits on a page that already shows the brokerage.
    assert "brokerage-missing" not in rules(caption, channel="mls")


def test_findings_cite_sources():
    f = check_wording("Ideal for a quiet couple.", channel="mls")[0]
    assert f.severity == "violation" and f.source.startswith("https://www.ohrc.on.ca/")
