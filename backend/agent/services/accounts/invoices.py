"""Invoices — issued once from a completed job's estimates, never edited except
for the date they fall due.

DERIVED FROM AGENT.md §5 (Invoices & payments: ``invoice:issue`` irreversible,
immutable once issued; ``invoice:set_due``) and §10 (corrections are credit notes).

An invoice's lines are the job's initial estimates and its supplementary
estimates the customer approved, each less its discount. What the customer still
owes is computed from the invoice's entries (``_ledger.balance``). The database
refuses any other change to an issued invoice (migrations project/0003, 0009).
"""

from __future__ import annotations

import uuid
from datetime import date, timedelta
from decimal import Decimal
from typing import Any

from agent import garage_day
from agent.authz import Principal, requires
from agent.paging import DEFAULT_LIMIT, Page
from agent.services.accounts._ledger import INVOICE, balances, owed_filter
from agent.services.errors import Conflict, Invalid, Refused
from agent.services.workshop._scope import (
    newest,
    one,
    paged,
    shaped,
    tenant_of,
    uuid_or_missing,
    visible,
)
from agent.transactions import connection, transactional

#: Days a customer has to pay an invoice they did not settle at collection.
PAYMENT_DAYS = 14


@requires("invoice:issue", risk="irreversible", entity_from_result="id",
          related={"job": "job_id"}, audit_fields=("id", "number", "total"))
@transactional
def issue_invoice(principal: Principal, job_id: str) -> dict[str, Any]:
    """Issue the invoice for a completed job, from its estimates. Once issued it can
    never be changed — corrections are credit notes."""
    job = _completed_job(principal, job_id)
    lines = _lines(job["id"])
    if not lines:
        raise Refused("the job has no priced estimate to invoice")
    total = sum((line["amount"] for line in lines), Decimal(0))
    invoice_id = uuid.uuid4()
    with connection().cursor() as cur:
        cur.execute("SELECT 1 FROM invoices WHERE job_id = %s", (job["id"],))
        if cur.fetchone() is not None:
            raise Conflict("this job is already invoiced")
        cur.execute("INSERT INTO invoice_counters (tenant_id, garage) VALUES (%s, %s) "
                    "ON CONFLICT (tenant_id, garage) DO UPDATE SET next_number = "
                    "invoice_counters.next_number + 1 RETURNING next_number",
                    (tenant_of(principal), job["garage"]))
        counter = cur.fetchone()
        assert counter is not None  # the upsert always returns its row
        number = f"{job['garage'][:3].upper()}-{counter['next_number']:05d}"
        cur.execute("INSERT INTO invoices (id, tenant_id, garage, number, job_id, customer_id, "
                    "total, issued_by, due_on) VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s)",
                    (invoice_id, tenant_of(principal), job["garage"], number, job["id"],
                     job["customer_id"], total, principal.id,
                     garage_day.today() + timedelta(days=PAYMENT_DAYS)))
        for line in lines:
            cur.execute("INSERT INTO invoice_lines (id, invoice_id, estimate_id, description, "
                        "amount) VALUES (%s, %s, %s, %s, %s)",
                        (uuid.uuid4(), invoice_id, line["estimate_id"], line["description"],
                         line["amount"]))
    return _read(principal, str(invoice_id))


@requires("invoice:set_due", risk="write", entity="invoice_id", audit_fields=("number", "due_on"))
@transactional
def set_due_date(principal: Principal, invoice_id: str, due_on: str, reason: str) -> dict[str, Any]:
    """Change when an issued invoice falls due — new terms agreed with the customer —
    with the reason. Any date may be chosen; a date before today makes it overdue at once.
    Nothing else about the invoice changes, and every change is kept on it."""
    try:
        new = date.fromisoformat(due_on)
    except ValueError:
        raise Invalid("due_on is a date, YYYY-MM-DD") from None
    if not reason.strip():
        raise Invalid("give the reason")
    clause, params = visible(principal, "invoice")
    with connection().cursor() as cur:
        cur.execute(f"SELECT id, garage, due_on FROM invoices WHERE id = %s AND {clause} "  # nosec B608
                    "FOR UPDATE", [uuid_or_missing(invoice_id, "invoice"), *params])
        invoice = one(list(cur.fetchall()), "invoice", invoice_id)
        if balances([invoice["id"]])[invoice["id"]] <= 0:
            raise Refused("nothing is owed on this invoice, so when it falls due no longer matters")
        if invoice["due_on"] == new:
            raise Refused(f"the invoice is already due on {new.isoformat()}")
        cur.execute("UPDATE invoices SET due_on = %s WHERE id = %s", (new, invoice["id"]))
        cur.execute("INSERT INTO invoice_due_changes (id, tenant_id, garage, invoice_id, from_on, "
                    "to_on, reason, changed_by) VALUES (%s, %s, %s, %s, %s, %s, %s, %s)",
                    (uuid.uuid4(), tenant_of(principal), invoice["garage"], invoice["id"],
                     invoice["due_on"], new, reason.strip(), principal.id))
    return _read(principal, str(invoice["id"]))


@requires("invoice:read", risk="read", entity="invoice_id")
@transactional
def get_invoice(principal: Principal, invoice_id: str) -> dict[str, Any]:
    """One invoice: its lines, every payment and correction, and what is still owed."""
    return _read(principal, invoice_id)


@requires("invoice:list", risk="read")
@transactional
def list_invoices(principal: Principal, which: str = "open", limit: int = DEFAULT_LIMIT, cursor: str | None = None) -> Page:
    """Invoices, newest first: ``open`` (something still owed), ``overdue`` (owed past its
    due date) or ``all``."""
    clause, params = visible(principal, "invoice")
    extra = {"open": f" AND {owed_filter()}", "overdue": f" AND {owed_filter()} "
             "AND due_on < %s", "all": ""}.get(which)
    if extra is None:
        raise Refused("which is open, overdue or all")

    def with_owed(rows: list[dict[str, Any]]) -> list[dict[str, Any]]:
        owed = balances([r["id"] for r in rows])
        return [{**r, "owed": owed[r["id"]]} for r in rows]

    return paged(principal, "invoice", f"SELECT {INVOICE}{{keys}} FROM invoices WHERE {clause}{extra}",  # nosec B608
                 [*params, garage_day.today()] if which == "overdue" else params,
                 (newest("issued_at"), ("id", "uuid")), limit, cursor, extend=with_owed)


def _read(principal: Principal, invoice_id: str) -> dict[str, Any]:
    clause, params = visible(principal, "invoice")
    with connection().cursor() as cur:
        cur.execute(f"SELECT {INVOICE} FROM invoices WHERE id = %s AND {clause}",  # nosec B608
                    [uuid_or_missing(invoice_id, "invoice"), *params])
        invoice = one(list(cur.fetchall()), "invoice", invoice_id)
        cur.execute("SELECT description, amount FROM invoice_lines WHERE invoice_id = %s "
                    "ORDER BY description", (invoice["id"],))
        lines = cur.fetchall()
        cur.execute("SELECT id, kind, amount, method, reason, recorded_at FROM invoice_entries "
                    "WHERE invoice_id = %s ORDER BY recorded_at", (invoice["id"],))
        entries = cur.fetchall()
        cur.execute("SELECT from_on, to_on, reason, changed_by, changed_at FROM invoice_due_changes "
                    "WHERE invoice_id = %s ORDER BY changed_at", (invoice["id"],))
        due_changes = cur.fetchall()
    owed = balances([invoice["id"]])[invoice["id"]]
    shown = shaped([{**invoice, "owed": owed}], "invoice", principal)[0]
    shown["lines"] = shaped(lines, "invoice", principal)
    shown["entries"] = shaped(entries, "invoice", principal)
    shown["due_changes"] = shaped(due_changes, "invoice", principal)
    return shown


def _completed_job(principal: Principal, job_id: str) -> dict[str, Any]:
    clause, params = visible(principal, "job")
    with connection().cursor() as cur:
        cur.execute(f"SELECT id, garage, customer_id, status FROM jobs WHERE id = %s "  # nosec B608
                    f"AND {clause}", [uuid_or_missing(job_id, "job"), *params])
        job = one(list(cur.fetchall()), "job", job_id)
    if job["status"] not in ("completed", "closed"):
        raise Refused(f"job is {job['status']} — invoice it once the work is completed")
    return job


def _lines(job_id: Any) -> list[dict[str, Any]]:
    with connection().cursor() as cur:
        cur.execute("SELECT id, description, amount, discount_pct FROM estimates WHERE job_id = %s "
                    "AND amount IS NOT NULL AND (kind = 'initial' OR status = 'approved') "
                    "AND status <> 'declined' ORDER BY created_at", (job_id,))
        rows = cur.fetchall()
    return [{"estimate_id": r["id"], "description": r["description"],
             "amount": (r["amount"] * (100 - r["discount_pct"]) / 100).quantize(Decimal("0.01"))}
            for r in rows]
