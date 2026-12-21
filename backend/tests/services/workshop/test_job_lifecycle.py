"""A Colombo car from booking to a closed job — AGENT.md §5's lifecycle, and the
rule that extra work waits for the customer's yes (§10)."""

from __future__ import annotations

from datetime import UTC, date, datetime, timedelta
from typing import Any

import pytest

from agent import garage_day
from agent.services import accounts as a
from agent.services import workshop as w
from agent.services.errors import Invalid, NotFound, Refused
from tests.conftest import ListBus
from tests.services.conftest import NISSAN, seat

ADVISOR = seat(NISSAN, garage="colombo")


def _car(principal: Any = ADVISOR, registration: str = "CAB-4521") -> dict[str, Any]:
    customer = w.create_customer(principal, "Nimal Perera", phone="0771234567")
    return w.add_vehicle(principal, customer["id"], registration, "Toyota", "Prado")


def test_a_car_goes_from_booking_to_a_closed_job(workshop: ListBus) -> None:
    vehicle = _car()
    tomorrow = garage_day.today() + timedelta(days=1)
    booking = w.create_booking(ADVISOR, vehicle["id"], f"{tomorrow.isoformat()}T09:00",
                               "squeal when braking")
    assert [b["id"] for b in w.list_bookings(ADVISOR)["items"]] == [booking["id"]]  # still to arrive
    job = w.check_in(ADVISOR, vehicle["id"], mileage_in_km=48200, booking_id=booking["id"])
    assert (job["garage"], job["status"], job["complaint"]) == ("colombo", "open",
                                                               "squeal when braking")
    assert job["registration"] == "CAB-4521" and job["customer_name"] == "Nimal Perera"
    assert w.list_bookings(ADVISOR)["items"] == []  # checked in, no longer waiting

    w.draft_job_card(ADVISOR, job["id"], "Inspect front pads and discs.")
    w.assign_job(ADVISOR, job["id"], "Kamal")
    w.record_work(ADVISOR, job["id"], "Replaced front pads")
    w.create_estimate(ADVISOR, job["id"], "Front pads", 9800)
    w.complete_job(ADVISOR, job["id"])
    with pytest.raises(Refused, match="invoice the job"):
        w.close_job(ADVISOR, job["id"])
    invoice = a.issue_invoice(ADVISOR, job["id"])
    with pytest.raises(Refused, match="not settled"):
        w.close_job(ADVISOR, job["id"])
    a.take_payment(ADVISOR, invoice["id"], 9800, "card")
    closed = w.close_job(ADVISOR, job["id"])
    assert closed["status"] == "closed"

    card = w.get_job(ADVISOR, job["id"])
    assert [line["description"] for line in card["lines"]] == ["Replaced front pads"]
    assert w.get_vehicle(ADVISOR, vehicle["id"])["mileage_km"] == 48200
    assert ("booking:create", "succeeded") in workshop.outcomes
    assert ("job:check_in", "succeeded") in workshop.outcomes


def test_a_booking_time_without_an_offset_is_colombo_time(workshop: ListBus) -> None:
    """The booking form sends the time the advisor typed, with no offset; it is 09:00
    in Colombo, not 09:00 UTC (found writing the user manual)."""
    booking = w.create_booking(ADVISOR, _car()["id"], "2026-10-12T09:00", "service")
    assert datetime.fromisoformat(booking["due_at"]) == datetime(2026, 10, 12, 3, 30, tzinfo=UTC)
    with pytest.raises(Invalid, match="ISO 8601"):
        w.create_booking(ADVISOR, _car(registration="CAB-4522")["id"], "tomorrow", "service")


def test_bookings_are_listed_on_their_colombo_day(workshop: ListBus) -> None:
    """02:00 on the 13th in Colombo is still the 12th in UTC: it is the 13th's booking,
    and it goes out in Colombo time (A1, A10)."""
    booking = w.create_booking(ADVISOR, _car()["id"], "2099-10-13T02:00", "early drop-off")
    assert booking["due_at"] == "2099-10-13T02:00:00+05:30"
    assert [b["id"] for b in w.list_bookings(ADVISOR, day="2099-10-13")["items"]] == [booking["id"]]
    assert w.list_bookings(ADVISOR, day="2099-10-12")["items"] == []
    with pytest.raises(Invalid, match="day is a date, YYYY-MM-DD"):
        w.list_bookings(ADVISOR, day="13/10/2099")["items"]


def test_a_due_date_is_checked_before_it_reaches_the_database(workshop: ListBus) -> None:
    with pytest.raises(Invalid, match="next_service_on is a date"):
        w.record_service_due(ADVISOR, _car()["id"], next_service_on="next month")


def test_piles_wait_from_colombo_midnight() -> None:
    """A vehicle due on the 20th has waited since midnight on the 20th in Colombo (A9)."""
    from agent.services.workshop._records import _since
    assert _since(date(2026, 10, 20)) == garage_day.start_of(date(2026, 10, 20))
    assert _since(None) is None


def test_extra_work_waits_for_the_customer(workshop: ListBus) -> None:
    job = w.check_in(ADVISOR, _car()["id"], complaint="service")
    w.assign_job(ADVISOR, job["id"], "Kamal")
    extra = w.raise_supplementary(ADVISOR, job["id"], "Rear wiper motor seized")
    assert (extra["status"], extra["amount"]) == ("draft", None)

    with pytest.raises(Refused, match="not approved"):
        w.record_work(ADVISOR, job["id"], "Fitted wiper motor", kind="part",
                      estimate_id=extra["id"])
    with pytest.raises(Refused, match="price the estimate"):
        w.record_customer_decision(ADVISOR, extra["id"], approved=True, source="advisor")

    w.price_estimate(ADVISOR, extra["id"], 18500)
    decided = w.record_customer_decision(ADVISOR, extra["id"], approved=True, source="advisor")
    assert (decided["status"], decided["approval_source"]) == ("approved", "advisor")
    w.record_work(ADVISOR, job["id"], "Fitted wiper motor", kind="part", estimate_id=extra["id"])
    with pytest.raises(Refused, match="is approved"):
        w.record_customer_decision(ADVISOR, extra["id"], approved=False, source="advisor")


def test_a_declined_estimate_never_lets_the_work_start(workshop: ListBus) -> None:
    job = w.check_in(ADVISOR, _car()["id"])
    w.assign_job(ADVISOR, job["id"], "Kamal")
    extra = w.raise_supplementary(ADVISOR, job["id"], "Timing belt")
    w.price_estimate(ADVISOR, extra["id"], 42000)
    w.record_customer_decision(ADVISOR, extra["id"], approved=False, source="advisor")
    with pytest.raises(Refused):
        w.record_work(ADVISOR, job["id"], "Timing belt", estimate_id=extra["id"])


def test_discounts_above_ten_percent_need_the_large_discount(workshop: ListBus) -> None:
    job = w.check_in(ADVISOR, _car()["id"])
    estimate = w.create_estimate(ADVISOR, job["id"], "Full service", 25000)
    assert w.apply_discount(ADVISOR, estimate["id"], 10)["discount_pct"] == 10
    with pytest.raises(Refused, match="Garage Manager"):
        w.apply_discount(ADVISOR, estimate["id"], 15)
    assert w.apply_large_discount(ADVISOR, estimate["id"], 15)["discount_pct"] == 15
    with pytest.raises(Invalid):
        w.apply_large_discount(ADVISOR, estimate["id"], 120)
    assert [e["id"] for e in w.list_estimates(ADVISOR, job["id"])] == [estimate["id"]]


def test_steps_out_of_order_are_refused(workshop: ListBus) -> None:
    job = w.check_in(ADVISOR, _car()["id"])
    with pytest.raises(Refused, match="in progress"):
        w.record_work(ADVISOR, job["id"], "Something")
    with pytest.raises(Refused):
        w.close_job(ADVISOR, job["id"])
    w.assign_job(ADVISOR, job["id"], "Kamal")
    w.complete_job(ADVISOR, job["id"])
    with pytest.raises(Refused, match="open work"):
        w.raise_supplementary(ADVISOR, job["id"], "Too late")
    with pytest.raises(Invalid):
        w.assign_job(ADVISOR, job["id"], "  ")
    with pytest.raises(Invalid):
        w.record_work(ADVISOR, job["id"], "x", kind="magic")


def test_bad_input_is_refused_plainly(workshop: ListBus) -> None:
    with pytest.raises(Invalid):
        w.create_customer(ADVISOR, "   ")
    vehicle = _car()
    with pytest.raises(Exception, match="already exists"):
        w.add_vehicle(ADVISOR, w.find_customers(ADVISOR, "Nimal")["items"][0]["id"], "cab-4521", "x", "y")
    with pytest.raises(NotFound):
        w.get_job(ADVISOR, "not-a-uuid")
    job = w.check_in(ADVISOR, vehicle["id"])
    with pytest.raises(Invalid):
        w.create_estimate(ADVISOR, job["id"], "Negative", -5)
    with pytest.raises(Invalid):
        w.record_customer_decision(ADVISOR, w.create_estimate(ADVISOR, job["id"], "x", 1)["id"],
                                   approved=True, source="carrier pigeon")


def test_contact_and_service_due_are_recorded(workshop: ListBus) -> None:
    vehicle = _car()
    customer = w.find_customers(ADVISOR, "CAB-4521")["items"][0]
    changed = w.update_customer_contact(ADVISOR, customer["id"], email="nimal@example.com")
    assert (changed["email"], changed["phone"]) == ("nimal@example.com", "0771234567")
    due = w.record_service_due(ADVISOR, vehicle["id"], mileage_km=50000,
                               next_service_on="2026-12-01", next_service_km=55000)
    assert (due["next_service_on"], due["next_service_km"]) == ("2026-12-01", 55000)
    assert w.get_customer(ADVISOR, customer["id"])["vehicles"][0]["registration"] == "CAB-4521"
    assert w.list_jobs(ADVISOR)["items"] == []
