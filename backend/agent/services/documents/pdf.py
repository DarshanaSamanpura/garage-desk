"""PDFs for customers — an estimate, an invoice, a statement.

DERIVED FROM AGENT.md §5 (Documents & export: ``document:render_pdf``).

The data comes through the read capabilities that already guard it
(``estimate:list``, ``invoice:read``, ``invoice:list``), so rendering needs the
same right as reading, and a column the caller's groups hide never reaches the
page — it prints as a dash. Made with ReportLab (Decision 71).
"""

from __future__ import annotations

import base64
import io
from collections.abc import Sequence
from typing import Any

from agent.authz import Principal, requires
from agent.services.accounts import get_invoice
from agent.services.accounts.receivables import _open_invoices
from agent.services.errors import Invalid
from agent.services.messaging import _outgoing as out
from agent.services.workshop import get_job, list_estimates
from agent.transactions import transactional

_KINDS = ("estimate", "invoice", "statement")


@requires("document:render_pdf", risk="read")
@transactional
def render_pdf(principal: Principal, kind: str, record_id: str) -> dict[str, Any]:
    """A PDF to give a customer: ``estimate`` (record = the job), ``invoice`` (the
    invoice) or ``statement`` (the customer). Returns the file base64-encoded."""
    if kind not in _KINDS:
        raise Invalid("kind is estimate, invoice or statement")
    title, heading, rows, footer = {"estimate": _estimate, "invoice": _invoice,
                                    "statement": _statement}[kind](principal, record_id)
    content = _draw(title, heading, rows, footer)
    return {"filename": f"{title.lower().replace(' ', '-')}.pdf", "content_type": "application/pdf",
            "content_base64": base64.b64encode(content).decode("ascii")}


def _estimate(principal: Principal, job_id: str) -> tuple[str, list[str], list[list[str]], str]:
    job = get_job(principal, job_id)
    estimates = [e for e in list_estimates(principal, job_id) if e["status"] != "declined"]
    rows: list[list[str]] = []
    for e in estimates:
        rows.append([e["description"], e["status"].replace("_", " "), _money(e.get("amount"))])
        rows += [[f"    {line['code']} {line['name']}, {float(line['hours']):g} h", "",
                  _money(line.get("amount"))] for line in e.get("labour", [])]  # Decision 97
    return (f"Estimate {job['registration']}",
            [f"Garage Desk {job['garage'].title()}", f"{job['vehicle']} — {job['registration']}",
             f"For {job['customer_name']}"], rows, "Prices in LKR. Extra work needs your approval.")


def _invoice(principal: Principal, invoice_id: str) -> tuple[str, list[str], list[list[str]], str]:
    invoice = get_invoice(principal, invoice_id)
    rows = [[line["description"], "", _money(line.get("amount"))] for line in invoice["lines"]]
    rows += [[entry["kind"].replace("_", " ").title(), entry.get("method") or "",
              _money(entry.get("amount"))] for entry in invoice["entries"]]
    return (f"Invoice {invoice['number']}",
            [f"Garage Desk {invoice['garage'].title()}", f"Issued {invoice['issued_at'][:10]}",
             f"Due {invoice['due_on']}"],
            rows, f"Total LKR {_money(invoice.get('total'))} — still owed LKR {_money(invoice.get('owed'))}")


def _statement(principal: Principal, customer_id: str) -> tuple[str, list[str], list[list[str]], str]:
    customer = out.customer(principal, customer_id)
    invoices, owed = _open_invoices(principal, customer["id"])
    rows = [[i["number"], f"due {i['due_on'].isoformat()}", _money(owed[i["id"]])] for i in invoices]
    return (f"Statement {customer['name']}", [f"Garage Desk {customer['garage'].title()}",
                                              f"For {customer['name']}"],
            rows, f"Total owed LKR {_money(sum(owed.values()))}")


def _money(value: Any) -> str:
    return "—" if value is None else f"{float(value):,.2f}"


def _draw(title: str, heading: Sequence[str], rows: Sequence[Sequence[str]], footer: str) -> bytes:
    from reportlab.lib.pagesizes import A4
    from reportlab.pdfgen import canvas

    buffer = io.BytesIO()
    page = canvas.Canvas(buffer, pagesize=A4)
    page.setTitle(title)
    y = A4[1] - 72
    page.setFont("Helvetica-Bold", 16)
    page.drawString(72, y, title)
    page.setFont("Helvetica", 10)
    for line in heading:
        y -= 16
        page.drawString(72, y, line)
    y -= 28
    for row in rows:
        if y < 96:
            page.showPage()
            page.setFont("Helvetica", 10)
            y = A4[1] - 72
        page.drawString(72, y, row[0][:60])
        page.drawString(360, y, row[1][:20])
        page.drawRightString(A4[0] - 72, y, row[2])
        y -= 16
    page.setFont("Helvetica-Bold", 10)
    page.drawString(72, max(y - 12, 60), footer)
    page.save()
    return buffer.getvalue()
