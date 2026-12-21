"""Nothing crosses a company or a garage, and hidden columns stay hidden
(AGENT.md §10 → Access & visibility)."""

from __future__ import annotations

from typing import Any

import pytest

from agent.authz.records import loader_for
from agent.seats.piles import get as pile
from agent.services import workshop as w
from agent.services.errors import Invalid, NotFound, Refused
from agent.transactions import connection, transactional
from tests.conftest import ListBus
from tests.services.conftest import ALL, MITSUBISHI, NISSAN, seat

COLOMBO = seat(NISSAN, garage="colombo")
JAFFNA = seat(NISSAN, garage="jaffna")
SERVICE_MANAGER = seat(NISSAN)  # company-wide, no garage filter
MITSU = seat(MITSUBISHI)


def _colombo_job() -> dict[str, Any]:
    customer = w.create_customer(COLOMBO, "Nimal Perera", phone="0771234567")
    vehicle = w.add_vehicle(COLOMBO, customer["id"], "CAB-4521", "Toyota", "Prado")
    return w.check_in(COLOMBO, vehicle["id"], complaint="noise")


def test_another_garage_reads_as_not_found(workshop: ListBus) -> None:
    job = _colombo_job()
    with pytest.raises(NotFound):
        w.get_job(JAFFNA, job["id"])
    with pytest.raises(NotFound):
        w.assign_job(JAFFNA, job["id"], "Ravi")
    with pytest.raises(NotFound):
        w.get_vehicle(JAFFNA, job["vehicle_id"])
    assert w.list_jobs(JAFFNA)["items"] == [] and w.find_customers(JAFFNA, "Nimal")["items"] == []
    assert [j["id"] for j in w.list_jobs(SERVICE_MANAGER)["items"]] == [job["id"]]


def test_another_company_reads_as_not_found(workshop: ListBus) -> None:
    job = _colombo_job()
    for call in (lambda: w.get_job(MITSU, job["id"]),
                 lambda: w.get_customer(MITSU, job["customer_id"]),
                 lambda: w.raise_supplementary(MITSU, job["id"], "x")):
        with pytest.raises(NotFound):
            call()
    assert w.list_jobs(MITSU)["items"] == []


def test_a_new_record_goes_in_a_garage_the_caller_can_read(workshop: ListBus) -> None:
    with pytest.raises(Invalid, match="which garage"):
        w.create_customer(SERVICE_MANAGER, "Company walk-in")
    assert w.create_customer(SERVICE_MANAGER, "Jaffna walk-in", garage="jaffna")["garage"] == "jaffna"
    with pytest.raises(NotFound):
        w.create_customer(COLOMBO, "Smuggled", garage="jaffna")
    with pytest.raises(Exception):  # noqa: B017 — the garages FK refuses an unknown one
        w.create_customer(SERVICE_MANAGER, "Nowhere", garage="kandy")


def test_nobody_without_a_company_sees_anything(workshop: ListBus) -> None:
    with pytest.raises(Refused, match="no company"):
        w.list_jobs(seat(None))["items"]


def test_hidden_columns_are_stripped(workshop: ListBus) -> None:
    job = _colombo_job()
    w.assign_job(COLOMBO, job["id"], "Kamal")
    extra = w.raise_supplementary(COLOMBO, job["id"], "Wiper motor")
    w.price_estimate(COLOMBO, extra["id"], 18500)
    mechanic = seat(NISSAN, ALL, garage="colombo",
                    denied={"estimate": frozenset({"amount", "discount_pct"}),
                            "customer": frozenset({"phone", "email", "address"})})
    shown = w.list_estimates(mechanic, job["id"])[0]
    assert "amount" not in shown and "discount_pct" not in shown and shown["status"]
    customer = w.get_customer(mechanic, job["customer_id"])
    assert customer["name"] == "Nimal Perera" and "phone" not in customer


def test_an_estimate_is_read_by_its_id_with_its_customer(workshop: ListBus) -> None:
    job = _colombo_job()
    w.assign_job(COLOMBO, job["id"], "Kamal")
    extra = w.raise_supplementary(COLOMBO, job["id"], "Wiper motor")
    w.price_estimate(COLOMBO, extra["id"], 18500)
    read = w.get_estimate(COLOMBO, extra["id"])
    assert (read["customer_id"], read["registration"]) == (job["customer_id"], "CAB-4521")
    assert (read["amount"], read["status"]) == (18500, "awaiting_customer")
    mechanic = seat(NISSAN, ALL, garage="colombo",
                    denied={"estimate": frozenset({"amount", "discount_pct"})})
    assert "amount" not in w.get_estimate(mechanic, extra["id"])
    with pytest.raises(NotFound):
        w.get_estimate(JAFFNA, extra["id"])
    with pytest.raises(NotFound):
        w.get_estimate(MITSU, extra["id"])


def test_case_records_and_the_service_due_pile(workshop: ListBus) -> None:
    job = _colombo_job()
    vehicle_id = job["vehicle_id"]
    w.record_service_due(COLOMBO, vehicle_id, next_service_on="2026-01-01")

    @transactional
    def read() -> tuple[Any, Any, Any, list[Any], list[Any]]:
        conn = connection()
        due = pile("vehicle:service_due")
        assert due is not None
        return (loader_for("job")(conn, job["id"]),  # type: ignore[misc]
                loader_for("estimate")(conn, "nonsense"),  # type: ignore[misc]
                loader_for("customer")(conn, job["customer_id"]),  # type: ignore[misc]
                list(due(conn, COLOMBO)), list(due(conn, JAFFNA)))

    record, missing, customer, colombo, jaffna = read()
    assert record["garage"] == "colombo" and customer["garage"] == "colombo" and missing is None
    assert [entry for entry, _ in colombo] == [vehicle_id] and jaffna == []


def test_every_workshop_tool_is_backed_by_its_capability() -> None:
    from agent.authz.capabilities import capability_of
    from agent.toolkits.workshop import WORKSHOP_TOOLS

    keys = {capability_of(t.handler).key for t in WORKSHOP_TOOLS}  # type: ignore[union-attr]
    # No agent tools: photos come from a camera or a file, never through a chat; and
    # time on a job is the person's own (an agent clocking on would clock itself). The labour
    # list and the garages' rates are kept by people, never an agent (Decision 97); reading
    # the rates is a tool, for the price dialog's Screen Assistant (Decision 106).
    assert keys == ALL - {"estimate:attach_photo", "estimate:view_photo", "garage:define",
                          "job:clock_on", "job:clock_off", "labour:manage", "labour_rate:set"}
    assert "job:promise" in keys                    # an advisor's assistant can change a promise
