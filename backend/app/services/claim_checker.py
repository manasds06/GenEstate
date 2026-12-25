"""
GenEstate — Claim Checker

Checks generated listing copy against the facts the realtor actually gave.
Every factual statement in the copy should trace back to [PROPERTY DATA]
(or to the injected market data). Anything else is an unsupported claim:
the kind of thing that gets a realtor a complaint ("heated floors" that
don't exist, "steps to the GO station" when it's a 20-minute drive).

Two layers, because they fail differently:

    1. check_numbers()   deterministic. Finds bed / bath / sq ft / price
                         mentions and compares them to the input exactly.
                         Cannot hallucinate, cannot miss a format it knows.
    2. judge_claims()    LLM. Splits the copy into atomic factual claims and
                         labels each supported / contradicted / unsupported
                         against the facts. Catches features and location
                         claims that no regex can.

check_listing_copy() runs both and merges them into one report.
"""

from __future__ import annotations

import json
import logging
import re
from dataclasses import asdict, dataclass, field
from typing import Literal

from app.models.listing import ListingInput
from app.services.gemini import warn_if_rerouted

logger = logging.getLogger("genestate.claim_checker")

Verdict = Literal["supported", "contradicted", "unsupported"]
Kind = Literal["property", "location", "market", "other", "wording"]


@dataclass
class Claim:
    text: str
    kind: Kind
    verdict: Verdict
    evidence: str = ""
    source: Literal["numbers", "judge"] = "judge"


@dataclass
class ClaimReport:
    claims: list[Claim] = field(default_factory=list)

    @property
    def flagged(self) -> list[Claim]:
        return [c for c in self.claims if c.verdict != "supported"]

    @property
    def unsupported_rate(self) -> float:
        return len(self.flagged) / len(self.claims) if self.claims else 0.0

    def to_dict(self) -> dict:
        return {
            "claims": [asdict(c) for c in self.claims],
            "n_claims": len(self.claims),
            "n_flagged": len(self.flagged),
        }


# =============================================================================
# LAYER 1 — deterministic number check
# =============================================================================

_WORD_NUM = {
    "one": 1, "two": 2, "three": 3, "four": 4, "five": 5, "six": 6,
    "seven": 7, "eight": 8, "nine": 9, "ten": 10, "single": 1,
}
_NUM = r"(\d+(?:\.\d+)?|" + "|".join(_WORD_NUM) + r")"
_HALF = r"(?:\s*(?:and\s+a\s+half|½|1/2))?"
_HEDGE = r"(?:over|nearly|almost|approximately|approx\.?|about|around|close to|roughly|~|just under|under)"


def _to_num(tok: str) -> float:
    tok = tok.lower()
    return float(_WORD_NUM[tok]) if tok in _WORD_NUM else float(tok)


def _price_values(text: str) -> list[tuple[int, str, float]]:
    """Dollar amounts >= $10,000 (smaller ones are fees, not the list price)."""
    out = []
    for m in re.finditer(r"\$\s?(\d[\d,]*(?:\.\d+)?)\s*(million|m|k)?\b", text, re.I):
        val = float(m.group(1).replace(",", ""))
        unit = (m.group(2) or "").lower()
        val *= 1_000_000 if unit in ("million", "m") else 1_000 if unit == "k" else 1
        if val >= 10_000:
            out.append((m.start(), m.group(0).strip(), val))
    return out


def check_numbers(text: str, listing: ListingInput) -> list[Claim]:
    """Exact check of bed / bath / sq ft / price mentions against the input."""
    claims: list[Claim] = []

    def add(span: str, ok: bool, field_name: str, expected) -> None:
        claims.append(Claim(
            text=span.strip(),
            kind="property",
            verdict="supported" if ok else "contradicted",
            evidence=f"{field_name} = {expected}",
            source="numbers",
        ))

    for m in re.finditer(_NUM + r"[\s-]*(?:bed(?:room)?s?|br)\b", text, re.I):
        add(m.group(0), _to_num(m.group(1)) == listing.bedrooms, "bedrooms", listing.bedrooms)

    for m in re.finditer(_NUM + _HALF + r"[\s-]*(?:bath(?:room)?s?|ba)\b", text, re.I):
        val = _to_num(m.group(1)) + (0.5 if re.search(r"half|½|1/2", m.group(0)) else 0)
        add(m.group(0), val == listing.bathrooms, "bathrooms", listing.bathrooms)

    for m in re.finditer(r"(\d[\d,]*)\s*(?:\+\s*)?(?:sq\.?\s*f(?:ee)?t|square\s+f(?:ee|oo)t|sf)\b", text, re.I):
        val = int(m.group(1).replace(",", ""))
        hedged = re.search(_HEDGE + r"\s*$", text[max(0, m.start() - 20):m.start()], re.I)
        # "nearly 3,000 sq ft" for 2,950 is honest; an exact figure must be exact.
        ok = abs(val - listing.sqft) <= 0.10 * listing.sqft if hedged else val == listing.sqft
        add(m.group(0), ok, "sqft", listing.sqft)

    for start, span, val in _price_values(text):
        # $1.85M for $1,849,000 is fair rounding.
        if abs(val - listing.price) <= 0.01 * listing.price:
            add(span, True, "price", listing.price)
            continue
        # A different amount is only a wrong *list price* if the copy says so.
        # "$50,000 in upgrades" or "average price $1.1M" are other claims:
        # the judge labels those.
        before = text[max(0, start - 40):start].lower()
        if re.search(r"(priced|listed|offered|asking|list price|price of|for only|at just|now)\W*(at|of)?\W*$", before) \
                and not re.search(r"average|median|benchmark|hpi|market|sold", before):
            add(span, False, "price", listing.price)

    return claims


# =============================================================================
# LAYER 2 — LLM judge
# =============================================================================

JUDGE_PROMPT = """You audit real estate marketing copy for unsupported factual claims.

You get the FACTS a realtor entered and the COPY an AI wrote from them.
List every factual claim in the COPY, one atomic claim per item, and label it.

What counts as a factual claim: something SPECIFIC a buyer could check and be
misled by if it were false.
  - property: features, finishes, rooms, condition, lot, parking, upgrades, age.
  - location: specific nearby things: named or generic schools, transit,
    parks, shops, highways, distances, views, "quiet street".
  - market: specific rates, prices, trends, how fast homes sell, scarcity.
  - other: anything else specific and checkable: occupancy date, tenancy and
    income, warranty, buyers waiting, the agent's name or brokerage.

Do NOT list these (they are not checkable facts):
  - opinion and puffery: "stunning", "dream home", "serene", "vibrant",
    "perfect for entertaining", "one of the most sought-after areas".
  - vague area praise with nothing specific in it: "growing community",
    "family-friendly area", "convenient access to amenities", "great location".
  - marketing status labels and hashtags: "new listing", "just listed",
    "#JustListed", "#UrbanLiving", "coming soon". Calls to action.
A hashtag IS a claim only when it asserts a specific fact ("#NewBuild",
"#PoolHome", "#Waterfront").

Labels:
  supported     stated in FACTS, or follows directly from them, including
                plain geography from the address itself (a Toronto address is
                "in the GTA"; a street in a named neighbourhood is "in" it;
                a downtown street is "downtown"). Mild wording that adds no new
                fact is supported ("private" for a fenced backyard; "spacious"
                skip it; "modern" when the style is modern).
  contradicted  conflicts with FACTS (wrong number; a 2021 house called a
                "new build"; a feature FACTS say is absent).
  unsupported   specific, not in FACTS and does not follow from them, even if
                plausible ("fully renovated" when FACTS say "renovated";
                "close to top schools" when FACTS give no schools; "a buyer is
                already pre-approved" when FACTS say nothing about buyers).

Be strict about specific facts and generous about wording. Quote the claim as
it appears in the COPY. For evidence, cite the FACTS line that supports or
contradicts it, or "none".

FACTS:
{facts}

COPY:
{copy}"""

JUDGE_SCHEMA = {
    "type": "object",
    "properties": {
        "claims": {
            "type": "array",
            "items": {
                "type": "object",
                "properties": {
                    "text": {"type": "string"},
                    "kind": {"type": "string", "enum": ["property", "location", "market", "other"]},
                    "verdict": {"type": "string", "enum": ["supported", "contradicted", "unsupported"]},
                    "evidence": {"type": "string"},
                },
                "required": ["text", "kind", "verdict", "evidence"],
            },
        }
    },
    "required": ["claims"],
}


async def judge_claims(copy: str, facts: str, *, client, model: str) -> list[Claim]:
    """Ask the judge model to extract and label every factual claim."""
    from google.genai import types

    resp = await client.aio.models.generate_content(
        model=model,
        contents=JUDGE_PROMPT.format(facts=facts, copy=copy),
        config=types.GenerateContentConfig(
            temperature=0.0,
            response_mime_type="application/json",
            response_schema=JUDGE_SCHEMA,
        ),
    )
    warn_if_rerouted(model, resp)
    data = json.loads(resp.text)
    return [
        Claim(text=c["text"], kind=c["kind"], verdict=c["verdict"],
              evidence=c.get("evidence", ""), source="judge")
        for c in data.get("claims", [])
    ]


# =============================================================================
# MERGE
# =============================================================================

def _same_claim(number_span: str, judged: str) -> bool:
    """
    True when a judge claim is just the number the exact check already
    decided ("4 bedrooms"), not a longer claim that happens to contain it
    ("4 bedrooms with heated floors" must still be judged).
    """
    a, b = number_span.lower(), judged.lower()
    if a not in b:
        return False
    rest = re.sub(r"[^a-z]+", " ", b.replace(a, " ")).split()
    filler = {"a", "an", "the", "and", "with", "of", "offers", "features", "boasts",
              "this", "home", "unit", "condo", "property", "spacious", "generous",
              "living", "space", "area", "total", "includes", "has", "at", "is", "listed",
              "priced", "offered", "for", "just", "only"}
    return all(w in filler for w in rest)


def merge(numbers: list[Claim], judged: list[Claim]) -> ClaimReport:
    """
    Number checks are exact, so they win: drop any judge claim that quotes a
    span the number check already decided. Everything else from the judge stays.
    """
    kept = [j for j in judged if not any(_same_claim(n.text, j.text) for n in numbers)]
    return ClaimReport(claims=numbers + kept)


async def check_listing_copy(
    copy: str,
    listing: ListingInput,
    facts: str,
    *,
    client,
    model: str,
) -> ClaimReport:
    """Full check: exact number check + LLM judge, merged."""
    numbers = check_numbers(copy, listing)
    judged = await judge_claims(copy, facts, client=client, model=model)
    return merge(numbers, judged)


# =============================================================================
# FIX — rewrite flagged claims, then check again
# =============================================================================

REWRITE_PROMPT = """You edit real estate marketing copy so that every factual claim is true.

An audit found problems in the COPY: claims the FACTS do not support, or
wording Ontario advertising rules do not allow (for example saying who the
home suits instead of describing it). Rewrite the COPY so that each listed
problem is removed, or replaced with wording the FACTS support that describes
the home rather than the buyer. Change nothing else: keep the tone, structure, length, emojis,
hashtags, and any "Subject:" line. Do not add any new facts.
Keep any sign-off exactly as it is written.

Return only the rewritten copy.

FACTS:
{facts}

PROBLEMS:
{claims}

COPY:
{copy}"""


async def rewrite_copy(copy: str, flagged: list[Claim], facts: str, *, client, model: str) -> str:
    from google.genai import types

    claims = "\n".join(f"- \"{c.text}\" ({c.verdict}; {c.evidence or 'not in FACTS'})" for c in flagged)
    resp = await client.aio.models.generate_content(
        model=model,
        contents=REWRITE_PROMPT.format(facts=facts, claims=claims, copy=copy),
        config=types.GenerateContentConfig(temperature=0.2),
    )
    return (resp.text or "").strip() or copy


@dataclass
class FixResult:
    text: str
    first: ClaimReport
    final: ClaimReport
    rewritten: bool
    wording: list = field(default_factory=list)   # wording findings left at the end

    def summary(self) -> dict:
        return {
            "n_claims": len(self.final.claims),
            "flagged_before": [c.text for c in self.first.flagged],
            "flagged_after": [c.text for c in self.final.flagged],
            "rewritten": self.rewritten,
            "wording": [f.to_dict() for f in self.wording],
        }


def _wording_problems(text: str, channel: str | None, brokerage: str | None):
    """Wording findings, plus the violations a rewrite can fix, as Claims."""
    if channel is None:
        return [], []
    from app.services.wording_checker import check_wording

    findings = check_wording(text, channel=channel, brokerage=brokerage)
    fixable = [Claim(text=f.text, kind="wording", verdict="unsupported", evidence=f.why)
               for f in findings if f.severity == "violation" and f.text]
    return findings, fixable


async def check_and_fix(
    copy: str,
    listing: ListingInput,
    facts: str,
    *,
    client,
    model: str,
    max_rewrites: int = 1,
    channel: str | None = None,
    brokerage: str | None = None,
) -> FixResult:
    """
    Check the copy (claims, and Ontario wording rules when `channel` is
    given); if anything is flagged, rewrite those parts and check again.
    Keeps whichever version has fewer problems, so a bad rewrite can never
    make the output worse by the checkers' own measure.
    """
    first = await check_listing_copy(copy, listing, facts, client=client, model=model)
    findings, fixable = _wording_problems(copy, channel, brokerage)
    best_text, best, best_findings = copy, first, findings
    best_problems = first.flagged + fixable
    rewritten = False
    for _ in range(max_rewrites):
        if not best_problems:
            break
        candidate = await rewrite_copy(best_text, best_problems, facts, client=client, model=model)
        report = await check_listing_copy(candidate, listing, facts, client=client, model=model)
        c_findings, c_fixable = _wording_problems(candidate, channel, brokerage)
        if len(report.flagged) + len(c_fixable) < len(best_problems):
            best_text, best, best_findings = candidate, report, c_findings
            best_problems = report.flagged + c_fixable
            rewritten = True
        else:
            break
    return FixResult(text=best_text, first=first, final=best, rewritten=rewritten, wording=best_findings)
