"""
GenEstate — Wording Checker

Flags wording in generated listing copy that Ontario's rules for real estate
advertising forbid or restrict. Deterministic (regex), so it is instant, free,
explainable, and unit-testable; it complements the claim checker, which asks
"is this true?", by asking "is this allowed to be said this way?".

Every rule cites the source it comes from. Sources (read 2026-11-27):
  RECO-5.1  https://www.reco.on.ca/agents-and-brokerages/reco-bulletins/reco-bulletin-5-1-advertising-requirements/
  RECO-5.2  https://www.reco.on.ca/agents-and-brokerages/reco-bulletins/reco-bulletin-5-2-permitted-terms/
  RECO-5.4  https://www.reco.on.ca/agents-and-brokerages/reco-bulletins/reco-bulletin-5-4-advertising-sold-property/
  RECO-AI   https://www.reco.on.ca/agents-and-brokerages/reco-bulletins/reco-guidance-use-of-artificial-intelligence/
  OHRC      https://www.ohrc.on.ca/writing-fair-rental-housing-ad-fact-sheet

Severity:
  violation  the wording breaks a stated rule as written
  review     allowed only with something the text can't show (a basis for a
             "best" claim, written consent for "sold") -- a human must check

This is a screening tool, not legal advice.
"""

from __future__ import annotations

import re
from dataclasses import asdict, dataclass
from typing import Literal

Severity = Literal["violation", "review"]

SOURCES = {
    "RECO-5.1": "https://www.reco.on.ca/agents-and-brokerages/reco-bulletins/reco-bulletin-5-1-advertising-requirements/",
    "RECO-5.2": "https://www.reco.on.ca/agents-and-brokerages/reco-bulletins/reco-bulletin-5-2-permitted-terms/",
    "RECO-5.4": "https://www.reco.on.ca/agents-and-brokerages/reco-bulletins/reco-bulletin-5-4-advertising-sold-property/",
    "RECO-AI": "https://www.reco.on.ca/agents-and-brokerages/reco-bulletins/reco-guidance-use-of-artificial-intelligence/",
    "OHRC": "https://www.ohrc.on.ca/writing-fair-rental-housing-ad-fact-sheet",
}


@dataclass
class Finding:
    rule: str
    severity: Severity
    text: str
    why: str
    source: str

    def to_dict(self) -> dict:
        return asdict(self)


@dataclass
class Rule:
    id: str
    severity: Severity
    pattern: re.Pattern
    why: str
    source: str


def _rx(p: str) -> re.Pattern:
    return re.compile(p, re.IGNORECASE)


# People the OHRC fact sheet's examples single out ("ideal for quiet couple",
# "suitable for single professional", "perfect for female student"...).
# Family status and age are Code grounds, so families / kids / seniors count too.
_PEOPLE = (
    r"(?:young|quiet|mature|retired|single|working|professional|female|male|"
    r"christian|muslim|jewish|growing|small|new|first[- ]time)?\s*"
    r"(?:couples?|singles?|professionals?|students?|famil(?:y|ies)|kids|children|"
    r"seniors|retirees|empty[- ]nesters|newlyweds|bachelors?|adults?|"
    r"working folks|individuals?|men|women|ladies|gentlemen)"
)

RULES: list[Rule] = [
    # --- Human Rights Code: describe the home, not who should live there ----
    Rule("people-preference", "violation",
         _rx(r"\b(?:ideal|perfect|suitable|suited|great|best|made|designed|tailor[- ]made)\s+for\s+(?:a\s+|the\s+|your\s+)?"
             + _PEOPLE + r"\b"),
         "Says who the home suits instead of describing it. Family status, age, sex, "
         "marital status and religion are protected grounds; describe the unit, not the buyer.",
         "OHRC"),
    Rule("people-exclusion", "violation",
         _rx(r"\b(?:adult(?:s)?[- ]only|adult building|no (?:kids|children|students|odsp)|"
             r"not suitable for (?:kids|children|families)|must (?:have|provide) (?:working income|proof of employment))\b"),
         "Excludes people on a protected ground (OHRC lists 'Adult building', "
         "'Not suitable for children', 'No ODSP').",
         "OHRC"),
    Rule("no-pets", "review",
         _rx(r"\bno pets\b"),
         "A blanket 'no pets' can exclude people who use service animals; condo rules may "
         "allow restrictions, so state the actual rule.",
         "OHRC"),
    Rule("people-targeting", "review",
         _rx(r"\b(?:with|for) (?:\w+ )?famil(?:y|ies) in mind\b|\bfamily[- ]friendly\b|"
             r"\b(?:space|room) for (?:a |any |your )?(?:growing |young |new )?famil(?:y|ies)\b"),
         "Softer version of a people preference: says the home or area is for families. "
         "Consider describing the features instead (bedrooms, yard, nearby parks).",
         "OHRC"),
    # --- RECO: claims that need a stated, verifiable basis ------------------
    Rule("superlative", "review",
         _rx(r"(?:#\s?1\b|\bnumber one\b|\b(?:the )?best (?:value|price|deal|priced|buy)\b|"
             r"\blowest[- ]priced?\b|\bcheapest\b|\btop[- ](?:producing|selling|rated) (?:agent|realtor|brokerage|team)\b)"),
         "Comparative claim. RECO requires it to be true, verifiable and to state its basis.",
         "RECO-5.1"),
    Rule("volume-or-award", "review",
         _rx(r"\b(?:i(?:'ve| have)|we(?:'ve| have)) (?:sold|closed|helped) (?:over |more than )?\d[\d,]*\b|"
             r"\btop producer\b|\baward[- ]winning (?:agent|realtor|team|brokerage)\b"),
         "Sales-volume and award claims must say how they were measured, by whom and when.",
         "RECO-5.1"),
    Rule("guarantee", "review",
         _rx(r"\b(?:guaranteed?|money[- ]back|risk[- ]free|no[- ]risk|free (?:home )?evaluation|"
             r"free (?:cma|market analysis)|complimentary (?:cma|evaluation|market analysis))\b"),
         "Promises and offers must state their conditions or where the full terms are.",
         "RECO-5.1"),
    Rule("sold", "review",
         _rx(r"\b(?:just sold|sold (?:over|above|for|in \d+ days)|\bsold\b(?! as[- ]is))\b"),
         "Advertising a property as sold, or its price, needs written consent from the buyer "
         "and/or seller.",
         "RECO-5.4"),
    # --- RECO: how registrants may describe themselves ----------------------
    Rule("non-permitted-title", "violation",
         _rx(r"\b(?:real estate|property|housing|home|listing)\s+(?:expert|specialist|consultant|advisor|adviser|guru|pro)\b|"
             r"\brealtor\b(?!®|\.ca)"),
         "Registrants may only describe themselves with RECO's permitted terms "
         "(e.g. salesperson, real estate agent, broker); 'REALTOR' needs the ® and CREA membership.",
         "RECO-5.2"),
]


def _brokerage_present(text: str, brokerage: str | None) -> bool:
    if brokerage:
        return brokerage.lower() in text.lower()
    # No registered name supplied: accept the template placeholder only.
    return "[brokerage]" in text.lower()


def check_wording(
    text: str,
    *,
    channel: Literal["mls", "instagram", "email"],
    brokerage: str | None = None,
) -> list[Finding]:
    """
    Check one piece of copy. `brokerage` is the realtor's registered
    brokerage name, if known; without it the template placeholder must
    be present on the channels that need identification.
    """
    findings: list[Finding] = []
    for rule in RULES:
        for m in rule.pattern.finditer(text):
            findings.append(Finding(rule.id, rule.severity, m.group(0).strip(),
                                    rule.why, SOURCES[rule.source]))

    # Brokerage identification. RECO requires it on all advertising; MLS
    # descriptions sit on a listing page that already carries the brokerage,
    # so only the self-contained channels are checked here.
    if channel in ("instagram", "email") and not _brokerage_present(text, brokerage):
        findings.append(Finding(
            "brokerage-missing", "violation", "",
            "Every ad, including social posts and AI-written content, must name the brokerage.",
            SOURCES["RECO-AI"],
        ))
    return findings
