"""Quick city normalization test — no database deps needed."""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.dirname(__file__)))

# Inline test to avoid needing pgvector/sqlalchemy
import re

GTA_MARKETS = [
    "Toronto", "Mississauga", "Brampton", "Markham",
    "Vaughan", "Oakville", "Richmond Hill", "Burlington",
    "Oshawa", "Ajax", "Pickering", "Milton",
]

ALIASES = {
    "north york": "Toronto", "scarborough": "Toronto", "etobicoke": "Toronto",
    "east york": "Toronto", "york": "Toronto", "downtown toronto": "Toronto",
    "port credit": "Mississauga", "streetsville": "Mississauga",
    "malton": "Mississauga", "meadowvale": "Mississauga",
    "bramalea": "Brampton", "caledon": "Brampton",
    "woodbridge": "Vaughan", "maple": "Vaughan", "kleinburg": "Vaughan",
    "thornhill": "Vaughan",
    "unionville": "Markham", "stouffville": "Markham",
    "king city": "Richmond Hill", "aurora": "Richmond Hill",
    "newmarket": "Richmond Hill",
    "halton": "Oakville", "halton hills": "Milton", "georgetown": "Milton",
    "durham": "Oshawa", "whitby": "Oshawa", "clarington": "Oshawa",
    "bowmanville": "Oshawa",
}


def normalize_city(address: str) -> str:
    parts = [p.strip() for p in address.split(",")]
    candidates = parts[1:] if len(parts) > 1 else parts
    for candidate in candidates:
        clean = candidate.strip().lower()
        clean = re.sub(r"\b(on|ontario)\b", "", clean).strip()
        clean = re.sub(r"[a-z]\d[a-z]\s?\d[a-z]\d", "", clean).strip()
        if not clean:
            continue
        if clean in ALIASES:
            return ALIASES[clean]
        for market in GTA_MARKETS:
            if clean == market.lower():
                return market
    return "Toronto"


tests = [
    ("45 King St W, Toronto, ON", "Toronto"),
    ("123 Hurontario St, Mississauga, ON", "Mississauga"),
    ("100 Main St, Scarborough, ON", "Toronto"),
    ("55 Woodbridge Ave, Woodbridge, ON", "Vaughan"),
    ("10 Queen St, Brampton, ON", "Brampton"),
    ("200 Lakeshore Rd, Port Credit, ON", "Mississauga"),
    ("99 Main St, Unionville, ON", "Markham"),
    ("1 Bay St, North York, ON", "Toronto"),
    ("50 Main St, Milton, ON", "Milton"),
    ("25 Dundas St, Burlington, ON", "Burlington"),
]

all_pass = True
for addr, expected in tests:
    result = normalize_city(addr)
    status = "PASS" if result == expected else "FAIL"
    print(f"  {status}: normalize_city(\"{addr}\") = {result} (expected {expected})")
    if result != expected:
        all_pass = False

print(f"\nAll tests passed: {all_pass}")
