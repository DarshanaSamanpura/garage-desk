"""The person's company and garages by name, for the top bar (Decision 82)."""

from __future__ import annotations

import pytest

from agent import company
from agent.authz.capabilities import capability_of
from agent.services import workshop as w
from agent.services.errors import Invalid
from agent.transactions import connection, transactional
from tests.conftest import ListBus
from tests.services.conftest import MITSUBISHI, NISSAN, seat


def test_a_company_and_its_garages_by_name(workshop: ListBus) -> None:
    @transactional
    def names() -> None:
        connection().execute("INSERT INTO tenants (id, name) VALUES (%s, 'Nissan') "
                             "ON CONFLICT (id) DO NOTHING", (NISSAN,))

    names()
    mine = company.company_of(NISSAN)
    assert mine["company"] == "Nissan"
    assert {g["garage"] for g in mine["garages"]} == {"colombo", "jaffna"}
    assert all(g["garage"] != "main" for g in mine["garages"])      # never another company's
    assert company.company_of(None) == {"company": None, "garages": []}
    assert company.company_of(MITSUBISHI)["company"] is None         # no name recorded



def test_an_administrator_defines_and_renames_a_garage(workshop: ListBus) -> None:
    """A company's garages are defined through ``garage:define`` (Decision 86): safe to
    repeat, a rename keeps the key, and only the caller's own company is touched."""
    admin = seat(NISSAN)
    assert w.define_garage(admin, "kandy", "Kandy") == {"garage": "kandy", "name": "Kandy"}
    assert w.define_garage(admin, " kandy ", "Kandy City")["name"] == "Kandy City"
    assert ("kandy", "Kandy City") in {(g["garage"], g["name"]) for g in company.company_of(NISSAN)["garages"]}
    assert all(g["garage"] != "kandy" for g in company.company_of(MITSUBISHI)["garages"])
    for key, name in (("Kandy", "Kandy"), ("2nd", "Second"), ("kandy", " ")):
        with pytest.raises(Invalid):
            w.define_garage(admin, key, name)
    assert capability_of(w.define_garage).risk == "write"  # type: ignore[union-attr]
