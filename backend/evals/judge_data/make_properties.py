"""
Write the made-up properties for the local judge, already split.

    python -m evals.judge_data.make_properties

The split is decided here, before any copy exists, so no property (or street,
or test-only feature) can appear on both sides. Same seed, same file.
"""

from __future__ import annotations

import json
import random
from pathlib import Path

OUT = Path(__file__).resolve().parent / "properties.jsonl"
SPLITS = {"train": 140, "val": 20, "test": 40}
SEED = 20261224

# (feature, topic, where it fits). One feature per topic, so facts never clash.
HOUSE, CONDO, ANY = "house", "condo", "any"
FEATURES = [
    ("finished basement", "basement", HOUSE), ("unfinished basement", "basement", HOUSE),
    ("walk-out basement", "basement", HOUSE), ("basement apartment", "basement", HOUSE),
    ("single car garage", "parking", HOUSE), ("double car garage", "parking", HOUSE),
    ("heated garage", "parking", HOUSE), ("laneway parking", "parking", HOUSE),
    ("driveway parking for four cars", "parking", HOUSE), ("one underground parking spot", "parking", CONDO),
    ("two parking spots", "parking", CONDO), ("no parking", "parking", CONDO),
    ("fenced backyard", "yard", HOUSE), ("large deck", "yard", HOUSE), ("stone patio", "yard", HOUSE),
    ("in-ground pool", "yard", HOUSE), ("hot tub", "yard", HOUSE), ("perennial gardens", "yard", HOUSE),
    ("corner lot", "lot", HOUSE), ("ravine lot", "lot", HOUSE), ("pie-shaped lot", "lot", HOUSE),
    ("backs onto a park", "lot", HOUSE), ("mature trees", "lot", HOUSE),
    ("new roof 2022", "roof", HOUSE), ("new roof 2024", "roof", HOUSE), ("metal roof", "roof", HOUSE),
    ("new furnace 2021", "systems", HOUSE), ("heat pump 2023", "systems", HOUSE),
    ("central air conditioning", "systems", ANY), ("radiant floor heating", "systems", ANY),
    ("updated electrical panel", "wiring", HOUSE), ("EV charger", "wiring", HOUSE),
    ("solar panels", "wiring", HOUSE), ("new windows 2020", "windows", HOUSE),
    ("floor-to-ceiling windows", "windows", CONDO), ("bay window", "windows", HOUSE), ("skylights", "windows", HOUSE),
    ("quartz countertops", "kitchen", ANY), ("granite countertops", "kitchen", ANY),
    ("renovated kitchen", "kitchen", ANY), ("gas stove", "kitchen", ANY),
    ("walk-in pantry", "kitchen", HOUSE), ("stainless steel appliances", "kitchen", ANY),
    ("hardwood floors", "floors", ANY), ("laminate floors", "floors", ANY), ("new carpet", "floors", ANY),
    ("wood-burning fireplace", "fireplace", HOUSE), ("gas fireplace", "fireplace", ANY),
    ("electric fireplace", "fireplace", ANY), ("walk-in closet", "bedroom", ANY),
    ("ensuite bathroom", "bedroom", ANY), ("main floor bedroom", "bedroom", HOUSE),
    ("ensuite laundry", "laundry", CONDO), ("second floor laundry", "laundry", HOUSE), ("main floor laundry", "laundry", HOUSE),
    ("home office", "rooms", ANY), ("den", "rooms", CONDO), ("mudroom", "rooms", HOUSE), ("sunroom", "rooms", HOUSE),
    ("balcony", "outdoor", CONDO), ("rooftop terrace", "outdoor", CONDO), ("south-facing balcony", "outdoor", CONDO),
    ("lake view", "view", CONDO), ("city view", "view", CONDO), ("courtyard view", "view", CONDO),
    ("locker", "storage", CONDO), ("garden shed", "storage", HOUSE),
    ("concierge", "building", CONDO), ("building gym", "building", CONDO), ("pet-friendly building", "building", CONDO),
    ("maintenance fees $640/month", "fees", CONDO), ("maintenance fees $815/month", "fees", CONDO),
    ("built 1928", "age", HOUSE), ("built 1974", "age", HOUSE), ("built 2008", "age", ANY), ("built 2019", "age", ANY),
    ("vacant possession", "status", ANY), ("currently tenanted", "status", ANY),
    ("sold as-is", "condition", ANY), ("needs updating", "condition", ANY), ("freshly painted 2024", "condition", ANY),
    ("renovated 2021", "condition", ANY),
]
# Never seen in training: tests whether the judge reads the facts or remembers features.
TEST_ONLY = [
    ("sauna", "yard", HOUSE), ("detached workshop", "storage", HOUSE), ("coffered ceilings", "ceilings", HOUSE),
    ("exposed brick wall", "ceilings", ANY), ("wine fridge", "kitchen", ANY), ("dog wash station", "building", CONDO),
    ("bike storage", "storage", CONDO), ("tankless water heater", "systems", HOUSE), ("cedar siding", "exterior", HOUSE),
    ("wraparound porch", "outdoor", HOUSE), ("juliette balcony", "outdoor", CONDO), ("butler's pantry", "kitchen", HOUSE),
    ("sprinkler system", "wiring", HOUSE), ("murphy bed", "bedroom", CONDO), ("spiral staircase", "rooms", ANY),
    ("heritage designation", "age", HOUSE),
]
PLACES = {
    "Toronto": ["Leslieville", "The Junction", "Leaside", "Corktown", None], "Mississauga": ["Port Credit", "Meadowvale", "Lorne Park", None],
    "Brampton": ["Springdale", "Mount Pleasant", None], "Vaughan": ["Maple", "Woodbridge", None],
    "Markham": ["Unionville", "Cornell", None], "Richmond Hill": ["Oak Ridges", "Jefferson", None],
    "Oakville": ["Bronte", "Glen Abbey", None], "Burlington": ["Aldershot", "Millcroft", None],
    "Milton": ["Timberlea", None], "Ajax": ["Pickering Village", None], "Pickering": ["Rosebank", None],
    "Oshawa": ["Kedron", "Northglen", None], "Whitby": ["Brooklin", None],
}
FIRST = ["Alder", "Amber", "Bramble", "Briar", "Candle", "Clover", "Copper", "Drift", "Ember", "Fallow", "Fern", "Flint",
         "Garnet", "Hazel", "Heron", "Juniper", "Lantern", "Linden", "Marble", "Mossy", "Nettle", "Otter", "Pebble",
         "Quill", "Russet", "Saffron", "Sparrow", "Thistle", "Tumble", "Willow"]
SECOND = ["brook", "crest", "dale", "field", "gate", "glen", "haven", "hollow", "mere", "ridge", "stone", "wick", "wood"]
KINDS = ["Avenue", "Crescent", "Court", "Drive", "Road", "Street", "Way", "Lane"]
TONES = ["professional"] * 3 + ["warm", "witty", "urgent", "bold"]
STYLES = {HOUSE: ["family", "classic", "modern", "luxury", "cozy", "investment", "farmhouse"],
          CONDO: ["urban", "modern", "luxury", "cozy", "investment"]}


def make(rng: random.Random, pid: str, split: str, street: str) -> dict:
    kind = rng.choices(["detached", "semi_detached", "townhouse", "condo", "multi_family"], [40, 14, 16, 26, 4])[0]
    where = CONDO if kind == "condo" else HOUSE
    beds = rng.randint(1, 3) if where == CONDO else rng.randint(2, 5)
    baths = min(beds + 0.5, rng.choice([1, 1.5, 2, 2.5, 3, 3.5]))
    sqft = 420 + beds * 210 + rng.randrange(0, 260, 10) if where == CONDO else 700 + beds * 420 + rng.randrange(0, 900, 10)
    city = rng.choice(list(PLACES))
    number = rng.randint(2, 240)
    unit = f"{rng.randint(2, 38)}{rng.randint(1, 14):02d}-" if where == CONDO else ""

    fits = [f for f in FEATURES if f[2] in (where, ANY)]
    rng.shuffle(fits)
    if split == "test":  # roughly every other test home gets unseen features
        extra = [f for f in TEST_ONLY if f[2] in (where, ANY)]
        fits = rng.sample(extra, rng.choice([0, 1, 1, 2])) + fits
    chosen, topics = [], set()
    for name, topic, _ in fits:
        if topic not in topics:
            chosen.append(name)
            topics.add(topic)
    chosen = chosen[: rng.choice([1, 2, 3, 3, 4, 4, 5, 6])]
    rng.shuffle(chosen)
    return {
        "id": pid, "split": split, "address": f"{unit}{number} {street}, {city}, ON",
        "price": round(sqft * rng.uniform(520, 980) / 1000) * 1000, "bedrooms": beds, "bathrooms": baths, "sqft": sqft,
        "property_type": kind, "style": rng.choice(STYLES[where]), "tone": rng.choice(TONES),
        "neighborhood": rng.choice(PLACES[city]), "features": chosen,
    }


def build() -> list[dict]:
    rng = random.Random(SEED)
    names = [a + b for a in FIRST for b in SECOND]
    streets = [f"{n} {rng.choice(KINDS)}" for n in rng.sample(names, sum(SPLITS.values()))]
    order = [s for s, n in SPLITS.items() for _ in range(n)]
    return [make(rng, f"j{i:03d}", split, street) for i, (split, street) in enumerate(zip(order, streets), 1)]


if __name__ == "__main__":
    rows = build()
    OUT.write_text("".join(json.dumps(r) + "\n" for r in rows))
    print(f"wrote {len(rows)} properties to {OUT}")
