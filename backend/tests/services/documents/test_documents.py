"""PDFs, CSV exports and the weekly garage summary (AGENT.md §5) — each showing
only what the caller may read."""

from __future__ import annotations

import base64
import csv
import io
from datetime import date
from typing import Any

import psycopg
import pytest

from agent import garage_day
from agent.authz.capabilities import capability_of
from agent.services import accounts as a
from agent.services import documents as d
from agent.services import parts as p
from agent.services import workshop as w
from agent.services.errors import Invalid, NotFound
from tests.conftest import ListBus
from tests.services.conftest import ALL, DOCUMENTS, MITSUBISHI, NISSAN, seat

COLOMBO = seat(NISSAN, garage="colombo")


def _text(rendered: dict[str, Any]) -> str:
    import pypdfium2 as pdfium

    assert rendered["content_type"] == "application/pdf"
    pdf = pdfium.PdfDocument(base64.b64decode(rendered["content_base64"]))
    return "\n".join(pdf[i].get_textpage().get_text_range() for i in range(len(pdf)))


def _invoiced_job() -> tuple[dict[str, Any], dict[str, Any]]:
    customer = w.create_customer(COLOMBO, "Nimal Perera", email="nimal@example.com")
    vehicle = w.add_vehicle(COLOMBO, customer["id"], "CAB-4521", "Nissan", "X-Trail")
    job = w.check_in(COLOMBO, vehicle["id"])
    w.assign_job(COLOMBO, job["id"], "Kamal")
    w.create_estimate(COLOMBO, job["id"], "Interval service", 18000)
    extra = w.raise_supplementary(COLOMBO, job["id"], "Front pads")
    w.price_estimate(COLOMBO, extra["id"], 9800)
    w.record_customer_decision(COLOMBO, extra["id"], approved=False, source="advisor")
    w.complete_job(COLOMBO, job["id"])
    return job, a.issue_invoice(COLOMBO, job["id"])


def test_the_three_pdfs(workshop: ListBus) -> None:
    job, invoice = _invoiced_job()
    estimate = _text(d.render_pdf(COLOMBO, "estimate", job["id"]))
    assert "CAB-4521" in estimate and "Interval service" in estimate and "Front pads" not in estimate
    a.take_payment(COLOMBO, invoice["id"], 8000, "cash")
    shown = _text(d.render_pdf(COLOMBO, "invoice", invoice["id"]))
    assert "COL-00001" in shown and "18,000.00" in shown and "10,000.00" in shown
    statement = _text(d.render_pdf(COLOMBO, "statement", job["customer_id"]))
    assert "Nimal Perera" in statement and "Total owed LKR 10,000.00" in statement
    with pytest.raises(Invalid):
        d.render_pdf(COLOMBO, "letter", job["id"])


def test_a_pdf_needs_the_right_to_read_it(workshop: ListBus) -> None:
    job, invoice = _invoiced_job()
    with pytest.raises(NotFound):
        d.render_pdf(seat(MITSUBISHI), "invoice", invoice["id"])
    from agent.authz.decisions import NotPermitted

    without = seat(NISSAN, frozenset(DOCUMENTS), garage="colombo")
    with pytest.raises(NotPermitted):
        d.render_pdf(without, "invoice", invoice["id"])
    hidden = seat(NISSAN, ALL | DOCUMENTS, garage="colombo",
                  denied={"estimate": frozenset({"amount"})})
    assert "18,000.00" not in _text(d.render_pdf(hidden, "estimate", job["id"]))


def test_csv_exports_hold_only_what_you_may_see(workshop: ListBus) -> None:
    _invoiced_job()
    p.add_stock_item(COLOMBO, p.StockItemSpec("BP-100", "Front brake pads", 6500, 9800))
    rows = list(csv.DictReader(io.StringIO(d.export_csv(COLOMBO, "invoices")["content"])))
    assert [r["number"] for r in rows] == ["COL-00001"]
    advisor = seat(NISSAN, garage="colombo", denied={"stock": frozenset({"cost_price"})})
    stock = d.export_csv(advisor, "stock")
    assert "cost_price" not in stock["content"].splitlines()[0] and stock["rows"] == 1
    assert d.export_csv(COLOMBO, "customers")["rows"] == 1
    assert d.export_csv(COLOMBO, "jobs")["rows"] == 1  # completed, not yet closed: still on the board
    with pytest.raises(Invalid):
        d.export_csv(COLOMBO, "salaries")


def test_the_weekly_garage_summary(workshop: ListBus) -> None:
    _, invoice = _invoiced_job()
    a.take_payment(COLOMBO, invoice["id"], 10000, "card")
    summary = d.garage_summary(COLOMBO)
    assert summary["jobs"]["opened"] == 1 and summary["jobs"]["completed"] == 1
    assert (summary["invoiced"], summary["collected"]) == (18000.0, {"card": 10000.0})
    assert summary["overdue_invoices"] == 0 and summary["waiting_on_parts"] == 0
    assert d.garage_summary(seat(NISSAN, garage="jaffna"))["invoiced"] == 0.0
    last_year = d.garage_summary(COLOMBO, week_of="2025-10-08")
    assert last_year["week"] == "2025-10-06 to 2025-10-12" and last_year["jobs"]["opened"] == 0
    with pytest.raises(Invalid):
        d.garage_summary(COLOMBO, week_of="next week")
    assert summary["week"].startswith(
        date.fromordinal(garage_day.today().toordinal() - garage_day.today().weekday()).isoformat())
    # whoever may read the report gets all of it, without part_request:list or invoice:list
    # (finance and the service manager hold neither; found writing the finance chapter)
    reader = seat(NISSAN, frozenset({"report:garage_summary"}))
    assert d.garage_summary(reader)["invoiced"] == 18000.0


def test_the_weekly_summary_takes_the_week_in_colombo(workshop: ListBus, postgres_url: str) -> None:
    """A job opened at 00:45 on Monday in Colombo (Sunday in UTC) is in Monday's week (Decision 83)."""
    job, _ = _invoiced_job()
    with psycopg.connect(postgres_url) as conn:
        conn.execute("UPDATE jobs SET opened_at = '2026-10-11T19:15:00Z' WHERE id = %s", (job["id"],))
    assert d.garage_summary(COLOMBO, week_of="2026-10-12")["jobs"]["opened"] == 1
    assert d.garage_summary(COLOMBO, week_of="2026-10-11")["jobs"]["opened"] == 0


def test_the_document_tools() -> None:
    from agent.toolkits.documents import DOCUMENT_TOOLS

    assert {capability_of(t.handler).key for t in DOCUMENT_TOOLS} == DOCUMENTS  # type: ignore[union-attr]


def test_the_estimate_pdf_lists_its_labour_lines(workshop: ListBus) -> None:
    """Decision 97: each labour line under its estimate, at the price it was given."""
    w.save_labour_operation(COLOMBO, "BRK-01", "Replace front brake pads", 1.0)
    w.set_labour_rate(COLOMBO, "colombo", 4500)
    customer = w.create_customer(COLOMBO, "Nimal Perera")
    job = w.check_in(COLOMBO, w.add_vehicle(COLOMBO, customer["id"], "CAB-4521", "Nissan", "X-Trail")["id"])
    w.create_estimate(COLOMBO, job["id"], "Front brakes", 8200, ["BRK-01"])
    estimate = _text(d.render_pdf(COLOMBO, "estimate", job["id"]))
    assert "BRK-01 Replace front brake pads, 1 h" in estimate
    assert "4,500.00" in estimate and "12,700.00" in estimate
