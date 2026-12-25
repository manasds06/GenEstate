"""Small pure functions in the listing generator."""

import pytest

from app.services.generator import _extract_email_body, _extract_email_subject, normalize_city


@pytest.mark.parametrize("line", [
    "Subject: Open house Sunday", "Subject Line: Open house Sunday",
    "**Subject:** Open house Sunday", "**Subject**: Open house Sunday", "**Subject: Open house Sunday**",
])
def test_email_subject_and_body(line):
    email = f"{line}\n\nHi there,\n\nThis price is subject: to change."
    assert _extract_email_subject(email) == "Open house Sunday"
    assert _extract_email_body(email) == "Hi there,\n\nThis price is subject: to change."


@pytest.mark.parametrize("address,city", [
    ("45 King St W, Toronto, ON", "Toronto"),
    ("123 Hurontario St, Mississauga, ON L5B 1A1", "Mississauga"),
    ("100 Main St, Scarborough, ON", "Toronto"),
    ("55 Woodbridge Ave, Woodbridge, ON", "Vaughan"),
    ("200 Lakeshore Rd, Port Credit, ON", "Mississauga"),
    ("99 Main St, Unionville, ON", "Markham"),
    ("25 Dundas St, Burlington, ON", "Burlington"),
])
def test_normalize_city(address, city):
    assert normalize_city(address) == city
