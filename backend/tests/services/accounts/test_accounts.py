"""Basic accounting: invoices issued once and never edited, money against them,
corrections, the daily cash-up and Receivables' reminders and statements
(AGENT.md §5, §10)."""

from __future__ import annotations

from collections.abc import Iterator
from datetime import timedelta
from typing import Any

import psycopg
import pytest

from agent import garage_day
from agent.authz.capabilities import capability_of
from agent.seats.piles import get as pile
from agent.services import accounts as a
from agent.services import workshop as w
from agent.services.errors import Conflict, Invalid, NotFound, Refused
from agent.services.messaging import _mail
from agent.transactions import connection, transactional
from tests.conftest import ListBus
from tests.services.conftest import ACCOUNTS, MITSUBISHI, NISSAN, seat

COLOMBO = seat(NISSAN, garage="colombo")
JAFFNA = seat(NISSAN, garage="jaffna")


@pytest.fixture
def outbox(workshop: ListBus) -> Iterator[list[_mail.Email]]:
    sent: list[_mail.Email] = []
    _mail.install_transport(sent.append)
    yield sent
    _mail.install_transport(None)


def _completed_job(declined_extra: bool = False) -> dict[str, Any]:
    customer = w.create_customer(COLOMBO, "Nimal Perera", phone="0771234567",
                                 email="nimal@example.com")
    vehicle = w.add_vehicle(COLOMBO, customer["id"], "CAB-4521", "Nissan", "X-Trail")
    job = w.check_in(COLOMBO, vehicle["id"])
    w.assign_job(COLOMBO, job["id"], "Kamal")
    service = w.create_estimate(COLOMBO, job["id"], "Interval service", 20000)
    w.apply_discount(COLOMBO, service["id"], 10)  # 18,000
    extra = w.raise_supplementary(COLOMBO, job["id"], "Front pads")
    w.price_estimate(COLOMBO, extra["id"], 9800)
    w.record_customer_decision(COLOMBO, extra["id"], approved=not declined_extra, source="advisor")
    w.complete_job(COLOMBO, job["id"])
    return job


def _backdate(invoice_id: str, days: int) -> None:
    """Move an invoice's due date into the past, as Finance would on the screen."""
    a.set_due_date(COLOMBO, invoice_id, (garage_day.today() - timedelta(days=days)).isoformat(),
                   "practice: make it overdue")


def test_an_invoice_is_issued_once_from_the_estimates(workshop: ListBus) -> None:
    job = _completed_job()
    invoice = a.issue_invoice(COLOMBO, job["id"])
    assert (invoice["number"], invoice["total"], invoice["owed"]) == ("COL-00001", 27800.0, 27800.0)
    assert sorted(line["amount"] for line in invoice["lines"]) == [9800.0, 18000.0]
    assert invoice["due_on"] == (garage_day.today() + timedelta(days=a.PAYMENT_DAYS)).isoformat()
    # issued in Colombo time, so the PDF's "Issued" date is the day its due date counts from (A1)
    assert invoice["issued_at"].endswith("+05:30")
    assert invoice["issued_at"][:10] == garage_day.today().isoformat()
    with pytest.raises(Conflict):
        a.issue_invoice(COLOMBO, job["id"])
    assert [i["id"] for i in a.list_invoices(COLOMBO)["items"]] == [invoice["id"]]


def test_a_declined_extra_is_not_invoiced(workshop: ListBus) -> None:
    invoice = a.issue_invoice(COLOMBO, _completed_job(declined_extra=True)["id"])
    assert invoice["total"] == 18000.0


def test_an_issued_invoice_cannot_be_changed(workshop: ListBus, postgres_url: str) -> None:
    invoice = a.issue_invoice(COLOMBO, _completed_job()["id"])
    with psycopg.connect(postgres_url) as conn, pytest.raises(psycopg.errors.RaiseException,
                                                              match="credit note"):
        conn.execute("UPDATE invoices SET total = 1 WHERE id = %s", (invoice["id"],))
    payment = a.take_payment(COLOMBO, invoice["id"], 1000, "cash")
    with psycopg.connect(postgres_url) as conn, pytest.raises(psycopg.errors.RaiseException):
        conn.execute("DELETE FROM invoice_entries WHERE id = %s", (payment["id"],))


def test_only_the_due_date_of_an_issued_invoice_changes(workshop: ListBus, postgres_url: str) -> None:
    invoice = a.issue_invoice(COLOMBO, _completed_job()["id"])
    first_due = invoice["due_on"]
    with pytest.raises(Invalid, match="date"):
        a.set_due_date(COLOMBO, invoice["id"], "next Friday", "agreed")
    with pytest.raises(Invalid, match="reason"):
        a.set_due_date(COLOMBO, invoice["id"], "2026-11-30", "  ")
    with pytest.raises(Refused, match="already due"):
        a.set_due_date(COLOMBO, invoice["id"], first_due, "agreed")
    earlier = (garage_day.today() - timedelta(days=5)).isoformat()
    moved = a.set_due_date(COLOMBO, invoice["id"], earlier, "  agreed 30 days, then broken  ")
    assert moved["due_on"] == earlier and moved["total"] == invoice["total"]
    assert [i["id"] for i in a.list_invoices(COLOMBO, "overdue")["items"]] == [invoice["id"]]
    [change] = moved["due_changes"]
    assert (change["from_on"], change["to_on"], change["reason"], change["changed_by"]) == (
        first_due, earlier, "agreed 30 days, then broken", COLOMBO.id)
    with pytest.raises(NotFound):
        a.set_due_date(JAFFNA, invoice["id"], first_due, "not her garage")
    # the database still refuses everything else, and keeps every change
    with psycopg.connect(postgres_url) as conn, pytest.raises(psycopg.errors.RaiseException,
                                                              match="credit note"):
        conn.execute("UPDATE invoices SET due_on = due_on + 1, total = 1 WHERE id = %s",
                     (invoice["id"],))
    with psycopg.connect(postgres_url) as conn, pytest.raises(psycopg.errors.RaiseException):
        conn.execute("DELETE FROM invoice_due_changes")
    a.take_payment(COLOMBO, invoice["id"], invoice["total"], "card")
    with pytest.raises(Refused, match="nothing is owed"):
        a.set_due_date(COLOMBO, invoice["id"], first_due, "agreed")
    assert a.list_invoices(COLOMBO, "overdue")["items"] == []


def test_payments_credit_notes_refunds_and_write_offs(workshop: ListBus) -> None:
    invoice = a.issue_invoice(COLOMBO, _completed_job()["id"])
    with pytest.raises(Refused, match="more than"):
        a.take_payment(COLOMBO, invoice["id"], 30000, "cash")
    with pytest.raises(Invalid):
        a.take_payment(COLOMBO, invoice["id"], 100, "cheque")
    a.take_payment(COLOMBO, invoice["id"], 27800, "card")
    with pytest.raises(Refused, match="overpaid"):
        a.issue_refund(COLOMBO, invoice["id"], 100, "card", "goodwill")
    a.issue_credit_note(COLOMBO, invoice["id"], 2800, "pads were on offer")
    with pytest.raises(Refused, match="can still be credited"):
        a.issue_credit_note(COLOMBO, invoice["id"], 25001, "too much")
    assert a.get_invoice(COLOMBO, invoice["id"])["owed"] == -2800.0
    a.issue_refund(COLOMBO, invoice["id"], 2800, "card", "credit note refunded")
    shown = a.get_invoice(COLOMBO, invoice["id"])
    assert shown["owed"] == 0.0 and [e["kind"] for e in shown["entries"]] == [
        "payment", "credit_note", "refund"]
    with pytest.raises(Refused, match="nothing is owed"):
        a.write_off_debt(COLOMBO, invoice["id"], "bad debt")
    with pytest.raises(Invalid, match="reason"):
        a.issue_credit_note(COLOMBO, invoice["id"], 1, "  ")


def test_a_debt_is_written_off_and_the_job_can_close(workshop: ListBus) -> None:
    job = _completed_job()
    invoice = a.issue_invoice(COLOMBO, job["id"])
    a.take_payment(COLOMBO, invoice["id"], 7800, "cash")
    written = a.write_off_debt(COLOMBO, invoice["id"], "customer left the country")
    assert (written["kind"], written["amount"]) == ("write_off", 20000.0)
    assert w.close_job(COLOMBO, job["id"])["status"] == "closed"
    assert a.list_invoices(COLOMBO)["items"] == [] and len(a.list_invoices(COLOMBO, "all")["items"]) == 1
    with pytest.raises(Refused):
        a.list_invoices(COLOMBO, "someday")["items"]


def test_the_daily_cash_up(workshop: ListBus) -> None:
    invoice = a.issue_invoice(COLOMBO, _completed_job()["id"])
    a.take_payment(COLOMBO, invoice["id"], 20000, "cash")
    a.take_payment(COLOMBO, invoice["id"], 7800, "card")
    today = garage_day.today().isoformat()
    day = a.close_day(COLOMBO, today, a.CashCount(cash=19500, reason="counted"))
    assert (day["cash_in"], day["card_in"], day["difference"]) == (20000.0, 7800.0, -500.0)
    with pytest.raises(Conflict, match="already closed"):
        a.close_day(COLOMBO, today, a.CashCount(cash=20000, reason="counted"))
    assert a.close_day(JAFFNA, today, a.CashCount(cash=0, reason="counted"))["cash_in"] == 0
    assert [c["garage"] for c in a.list_cashups(seat(NISSAN))["items"]] == ["colombo", "jaffna"]
    assert [c["garage"] for c in a.list_cashups(COLOMBO, since=today)["items"]] == ["colombo"]
    with pytest.raises(Invalid, match="since is a date"):  # never left to SQL's ::date (A4)
        a.list_cashups(COLOMBO, since="last week")["items"]
    with pytest.raises(Invalid):
        a.close_day(COLOMBO, "2026-01-01", a.CashCount(cash=-1, reason="counted"))



def test_a_closed_day_is_closed(workshop: ListBus) -> None:
    """Decision 87: the takings can be seen before the count; a day still to come cannot
    be closed; and once today is closed the garage takes no more money, in or out, so
    nothing falls outside a cash-up."""
    invoice = a.issue_invoice(COLOMBO, _completed_job()["id"])
    a.take_payment(COLOMBO, invoice["id"], 20000, "cash")
    a.take_payment(COLOMBO, invoice["id"], 7000, "card")
    today = garage_day.today()
    preview = a.preview_day(COLOMBO, today.isoformat())
    assert (preview["cash_in"], preview["card_in"], preview["expected_cash"], preview["closed"]) == (
        20000.0, 7000.0, 20000.0, False)
    tomorrow = (today + timedelta(days=1)).isoformat()
    with pytest.raises(Invalid, match=f"{tomorrow} is still to come"):
        a.close_day(COLOMBO, tomorrow, a.CashCount(cash=0))

    a.close_day(COLOMBO, today.isoformat(), a.CashCount(cash=20000))
    assert a.preview_day(COLOMBO, today.isoformat())["closed"] is True
    with pytest.raises(Refused, match="today's cash-up for colombo is already closed"):
        a.take_payment(COLOMBO, invoice["id"], 800, "card")
    with pytest.raises(Refused, match="no more payments or refunds there until tomorrow"):
        a.issue_refund(COLOMBO, invoice["id"], 1, "cash", "test")


def test_the_cash_up_takes_the_day_in_colombo(workshop: ListBus, postgres_url: str) -> None:
    """A payment at 01:15 on Monday in Colombo (19:45 on Sunday in UTC) is Monday's (Decision 83)."""
    invoice = a.issue_invoice(COLOMBO, _completed_job()["id"])
    a.take_payment(COLOMBO, invoice["id"], 5000, "cash")
    with psycopg.connect(postgres_url) as conn:   # payments are immutable; bypassed here deliberately
        conn.execute("ALTER TABLE invoice_entries DISABLE TRIGGER invoice_entries_immutable")
        conn.execute("UPDATE invoice_entries SET recorded_at = '2026-10-11T19:45:00Z' "
                     "WHERE invoice_id = %s", (invoice["id"],))
        conn.execute("ALTER TABLE invoice_entries ENABLE TRIGGER invoice_entries_immutable")
    assert a.close_day(COLOMBO, "2026-10-12", a.CashCount(cash=5000))["cash_in"] == 5000.0
    assert a.close_day(COLOMBO, "2026-10-11", a.CashCount(cash=0))["cash_in"] == 0.0
    with pytest.raises(Invalid, match="YYYY-MM-DD"):
        a.close_day(COLOMBO, "Monday", a.CashCount(cash=0))


def test_the_cash_is_counted_by_note_and_a_difference_needs_a_reason(workshop: ListBus) -> None:
    invoice = a.issue_invoice(COLOMBO, _completed_job()["id"])
    a.take_payment(COLOMBO, invoice["id"], 20000, "cash")
    today = garage_day.today().isoformat()
    with pytest.raises(Invalid, match="give a reason"):
        a.close_day(COLOMBO, today, a.CashCount(notes={"5000": 3, "1000": 4}))
    with pytest.raises(Invalid, match="add up to 19,000.00, not 20,000.00"):
        a.close_day(COLOMBO, today, a.CashCount(cash=20000, notes={"5000": 3, "1000": 4}))
    with pytest.raises(Invalid, match="not a Sri Lankan note"):
        a.close_day(COLOMBO, today, a.CashCount(notes={"3000": 1}))
    with pytest.raises(Invalid, match="count the cash"):
        a.close_day(COLOMBO, today, a.CashCount())
    day = a.close_day(COLOMBO, today, a.CashCount(notes={"5000": 4}))
    assert (day["counted_cash"], day["difference"], day["denominations"]) == (20000.0, 0.0, {"5000": 4})
    empty = a.close_day(JAFFNA, today, a.CashCount(cash=0))
    assert empty["difference_reason"] is None and empty["difference"] == 0.0


def test_invoices_stay_inside_their_garage_and_company(workshop: ListBus) -> None:
    invoice = a.issue_invoice(COLOMBO, _completed_job()["id"])
    for who in (JAFFNA, seat(MITSUBISHI)):
        with pytest.raises(NotFound):
            a.get_invoice(who, invoice["id"])
        with pytest.raises(NotFound):
            a.take_payment(who, invoice["id"], 1, "cash")
    assert a.list_invoices(JAFFNA)["items"] == []


def test_receivables_reminders_statements_and_the_overdue_pile(
        outbox: list[_mail.Email]) -> None:
    job = _completed_job()
    invoice = a.issue_invoice(COLOMBO, job["id"])
    with pytest.raises(Refused, match="overdue"):
        a.send_reminder(COLOMBO, invoice["id"])
    _backdate(invoice["id"], 3)

    @transactional
    def overdue() -> list[str]:
        due = pile("invoice:overdue")
        assert due is not None
        return [e for e, _ in due(connection(), COLOMBO)]

    assert overdue() == [invoice["id"]]
    reminder = a.send_reminder(COLOMBO, invoice["id"])
    assert reminder["kind"] == "reminder" and "overdue" in outbox[0].subject
    with pytest.raises(Refused, match="already sent"):
        a.send_reminder(COLOMBO, invoice["id"])
    statement = a.send_statement(COLOMBO, job["customer_id"])
    assert statement["kind"] == "statement" and "COL-00001" in outbox[1].body
    a.take_payment(COLOMBO, invoice["id"], 27800, "bank")
    assert overdue() == []
    with pytest.raises(Refused, match="owes nothing"):
        a.send_statement(COLOMBO, job["customer_id"])



def test_the_reminder_rule_facts(outbox: list[_mail.Email]) -> None:
    """Decision 102: days overdue, and reminders sent in the last 7 days."""
    from agent.authz import facts

    invoice = a.issue_invoice(COLOMBO, _completed_job()["id"])
    _backdate(invoice["id"], 20)

    @transactional
    def seen() -> dict[str, Any]:
        return facts.compute(connection(), ["days_overdue", "reminders_in_last_7_days"],
                             {"invoice_id": invoice["id"]})

    assert seen() == {"days_overdue": 20, "reminders_in_last_7_days": 0}
    a.send_reminder(COLOMBO, invoice["id"])
    assert seen() == {"days_overdue": 20, "reminders_in_last_7_days": 1}


def test_reminders_statements_and_orders_are_never_taught() -> None:
    """Decision 102: a correction there is a one-off; customer emails and texts are taught."""
    from agent.services import messaging, parts

    for one_off in (a.send_reminder, a.send_statement, parts.draft_purchase_order, parts.send_purchase_order):
        assert capability_of(one_off).learns is False  # type: ignore[union-attr]
    for taught in (messaging.email_customer, messaging.sms_customer):
        assert capability_of(taught).learns is True  # type: ignore[union-attr]

def test_the_hard_gates_on_money() -> None:
    for capability in (a.issue_credit_note, a.issue_refund, a.write_off_debt, a.issue_invoice):
        assert capability_of(capability).risk == "irreversible"  # type: ignore[union-attr]
    for sender in (a.send_reminder, a.send_statement):
        assert capability_of(sender).risk == "external"  # type: ignore[union-attr]
    from agent.toolkits.accounts import ACCOUNTS_TOOLS

    # the cash-up preview is for the person at the drawer; no agent counts cash (Decision 87),
    # and payment terms are agreed by a person, never an agent (Decision 92)
    assert capability_of(a.set_due_date).risk == "write"  # type: ignore[union-attr]
    assert {capability_of(t.handler).key for t in ACCOUNTS_TOOLS} == ACCOUNTS - {  # type: ignore[union-attr]
        "cashup:preview", "invoice:set_due"}


def test_case_records_for_invoices_and_cashups(workshop: ListBus) -> None:
    from agent.authz.records import loader_for

    invoice = a.issue_invoice(COLOMBO, _completed_job()["id"])
    day = a.close_day(COLOMBO, garage_day.today().isoformat(), a.CashCount(cash=0, reason="counted"))

    @transactional
    def load() -> list[Any]:
        conn = connection()
        return [loader_for("invoice")(conn, invoice["id"]),  # type: ignore[misc]
                loader_for("cashup")(conn, day["id"]),  # type: ignore[misc]
                loader_for("invoice")(conn, "nonsense")]  # type: ignore[misc]

    found_invoice, found_day, missing = load()
    assert found_invoice["garage"] == found_day["garage"] == "colombo" and missing is None
