"""What an invoice still owes — computed from its entries, never stored.

owed = total − payments − credit notes − write-offs + refunds. Negative means the
customer has paid more than they owe (what a refund can give back).
"""

from __future__ import annotations

from collections.abc import Sequence
from decimal import Decimal
from typing import Any

from agent.transactions import connection

INVOICE = "id, garage, number, job_id, customer_id, total, issued_by, issued_at, due_on"

_SETTLED = ("COALESCE((SELECT sum(CASE e.kind WHEN 'refund' THEN -e.amount ELSE e.amount END) "
            "FROM invoice_entries e WHERE e.invoice_id = invoices.id), 0)")


def settled_sum() -> str:
    """SQL, over ``invoices``, for what has been settled on an invoice (refunds count back)."""
    return _SETTLED


def owed_filter() -> str:
    """A WHERE fragment, over ``invoices``, for invoices with something still owed."""
    return f"total - {_SETTLED} > 0"


def balances(invoice_ids: Sequence[Any]) -> dict[Any, float]:
    """What each invoice still owes, keyed as given."""
    if not invoice_ids:
        return {}
    with connection().cursor() as cur:
        cur.execute(f"SELECT id, total - {_SETTLED} AS owed FROM invoices "  # nosec B608
                    "WHERE id = ANY(%s)", (list(invoice_ids),))
        return {r["id"]: float(r["owed"]) for r in cur.fetchall()}


def figures(invoice_id: Any) -> dict[str, Decimal]:
    """An invoice's totals by kind, for the rules in ``payments.py``."""
    with connection().cursor() as cur:
        cur.execute("SELECT kind, sum(amount) AS amount FROM invoice_entries WHERE invoice_id = %s "
                    "GROUP BY kind", (invoice_id,))
        by_kind = {r["kind"]: r["amount"] for r in cur.fetchall()}
    return {k: by_kind.get(k, Decimal(0)) for k in ("payment", "credit_note", "refund", "write_off")}
