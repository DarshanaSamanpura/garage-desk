"""The standard labour list: operations, garage rates, planned labour and estimates
priced from labour lines (AGENT.md §5, Decision 97)."""

from __future__ import annotations

import pytest

from agent.services import workshop as w
from agent.services.errors import Invalid, NotFound, Refused
from tests.conftest import ListBus
from tests.services.conftest import ALL, MITSUBISHI, NISSAN, seat

COLOMBO = seat(NISSAN, garage="colombo")
JAFFNA = seat(NISSAN, garage="jaffna")
COMPANY = seat(NISSAN)
FOREMAN = seat(NISSAN, ALL, garage="colombo", denied={"estimate": frozenset({"amount", "discount_pct", "rate"})})


def _list() -> None:
    w.save_labour_operation(COMPANY, "brk-01", "Replace front brake pads", 1.0)
    w.save_labour_operation(COMPANY, "DIA-01", "Diagnostic scan", 0.5)
    w.save_labour_operation(COMPANY, "OIL-01", "Oil and filter change", 0.75)


def _job(principal=COLOMBO) -> str:  # type: ignore[no-untyped-def]
    customer = w.create_customer(principal, "Ruwan Fernando")
    vehicle = w.add_vehicle(principal, customer["id"], "CBH-4521", "Nissan", "Sunny")
    return str(w.check_in(principal, vehicle["id"], "Brakes squeal")["id"])


def test_the_list_is_the_companys_by_code_with_search_and_retired_hidden(workshop: ListBus) -> None:
    _list()
    assert [o["code"] for o in w.list_labour(COLOMBO)["items"]] == ["BRK-01", "DIA-01", "OIL-01"]
    page = w.list_labour(JAFFNA, limit=2)  # one list for every garage of the company
    assert [o["code"] for o in page["items"]] == ["BRK-01", "DIA-01"] and page["next_cursor"]
    assert [o["code"] for o in w.list_labour(COLOMBO, "brake")["items"]] == ["BRK-01"]
    changed = w.save_labour_operation(COMPANY, "OIL-01", "Oil and filter change", 1.0, retired=True)
    assert changed["hours"] == 1.0 and changed["retired"] is True
    assert [o["code"] for o in w.list_labour(COLOMBO)["items"]] == ["BRK-01", "DIA-01"]
    assert len(w.list_labour(COLOMBO, include_retired=True)["items"]) == 3
    assert w.list_labour(seat(MITSUBISHI))["items"] == []


@pytest.mark.parametrize(("code", "name", "hours"), [("brake pads", "x", 1), ("BRK-01", " ", 1),
                                                     ("BRK-01", "x", 0), ("BRK-01", "x", 101)])
def test_an_operation_needs_a_code_a_name_and_sensible_hours(workshop: ListBus, code: str, name: str,
                                                             hours: float) -> None:
    with pytest.raises(Invalid):
        w.save_labour_operation(COMPANY, code, name, hours)


def test_a_garage_seat_sets_and_reads_only_its_own_rate(workshop: ListBus) -> None:
    assert [(r["garage"], r["rate"]) for r in w.list_labour_rates(COMPANY)["items"]] == [
        ("colombo", None), ("jaffna", None)]
    assert w.set_labour_rate(COLOMBO, "colombo", 4500)["rate"] == 4500.0
    with pytest.raises(NotFound):
        w.set_labour_rate(COLOMBO, "jaffna", 1)
    with pytest.raises(Invalid):
        w.set_labour_rate(COLOMBO, "colombo", -1)
    assert [(r["garage"], r["rate"]) for r in w.list_labour_rates(COLOMBO)["items"]] == [("colombo", 4500.0)]


def test_planned_labour_comes_only_from_the_list_and_shows_on_the_job(workshop: ListBus) -> None:
    _list()
    job = _job()
    planned = w.plan_labour(COLOMBO, job, ["dia-01", "BRK-01", "DIA-01"])["planned_labour"]
    assert [(p["code"], p["hours"], p["by_agent"]) for p in planned] == [
        ("BRK-01", 1.0, False), ("DIA-01", 0.5, False)]
    with pytest.raises(Invalid, match="not on the standard labour list: XYZ-9, NOPE"):
        w.plan_labour(COLOMBO, job, ["BRK-01", "XYZ-9", "NOPE"])
    w.save_labour_operation(COMPANY, "OIL-01", "Oil and filter change", 0.75, retired=True)
    with pytest.raises(Invalid, match="OIL-01"):
        w.plan_labour(COLOMBO, job, ["OIL-01"])
    w.plan_labour(COLOMBO, job, ["BRK-01"])  # replaces
    assert [p["code"] for p in w.get_job(COLOMBO, job)["planned_labour"]] == ["BRK-01"]
    with pytest.raises(NotFound):
        w.plan_labour(JAFFNA, job, ["BRK-01"])


def test_an_estimate_prices_labour_at_the_garages_rate_plus_parts_and_other(workshop: ListBus) -> None:
    _list()
    job = _job()
    with pytest.raises(Refused, match="colombo has no labour rate yet"):
        w.create_estimate(COLOMBO, job, "Front brakes", 8200, ["BRK-01"])
    w.set_labour_rate(COMPANY, "colombo", 4500)
    estimate = w.create_estimate(COLOMBO, job, "Front brakes", 8200, ["BRK-01", "DIA-01"])
    assert estimate["amount"] == 14950.0  # 1.0 h + 0.5 h at 4,500, plus 8,200
    assert [(line["code"], line["hours"], line["rate"], line["amount"]) for line in estimate["labour"]] == [
        ("BRK-01", 1.0, 4500.0, 4500.0), ("DIA-01", 0.5, 4500.0, 2250.0)]

    # the list and the rate change; the estimate keeps what it was priced at
    w.save_labour_operation(COMPANY, "BRK-01", "Replace front brake pads", 2.0)
    w.set_labour_rate(COMPANY, "colombo", 5000)
    kept = w.get_estimate(COLOMBO, estimate["id"])
    assert kept["amount"] == 14950.0 and kept["labour"][0]["hours"] == 1.0

    repriced = w.price_estimate(COLOMBO, estimate["id"], 1000, ["BRK-01"])
    assert repriced["amount"] == 11000.0 and [line["amount"] for line in repriced["labour"]] == [10000.0]
    assert w.price_estimate(COLOMBO, estimate["id"], 3000)["labour"] == []  # an amount only, as before
    assert w.list_estimates(COLOMBO, job)[0]["amount"] == 3000.0


def test_a_workshop_role_sees_a_lines_hours_never_its_rate_or_amount(workshop: ListBus) -> None:
    _list()
    w.set_labour_rate(COMPANY, "colombo", 4500)
    job = _job()
    finding = w.raise_supplementary(FOREMAN, job, "Rear discs scored")
    w.price_estimate(COLOMBO, finding["id"], 0, ["BRK-01"])
    seen = w.get_estimate(FOREMAN, finding["id"])
    assert "amount" not in seen
    assert seen["labour"] == [{"code": "BRK-01", "name": "Replace front brake pads", "hours": 1.0}]
    assert w.list_estimates(FOREMAN, job)[0]["labour"] == seen["labour"]


def test_labour_is_planned_and_priced_only_while_the_job_is_open(workshop: ListBus) -> None:
    _list()
    job = _job()
    w.assign_job(COLOMBO, job, "Sunil")
    w.complete_job(COLOMBO, job)
    with pytest.raises(Refused, match="completed"):
        w.plan_labour(COLOMBO, job, ["BRK-01"])
