"""How the framework reads one invoice or cash-up, and the pile Receivables works.

DERIVED FROM AGENT.md §3 (Receivables wakes on the ``invoice:overdue`` pile).
Private module: framework hooks, not capabilities (``make audit`` Task 9b).
"""

from __future__ import annotations

from collections.abc import Iterable, Mapping
from datetime import datetime, timedelta
from typing import Any
from uuid import UUID

from agent import garage_day
from agent.authz.records import case_record
from agent.seats.piles import pile
from agent.services.accounts._ledger import owed_filter
from agent.services.workshop._scope import visible


def _load(conn: Any, table: str, entity: str) -> Mapping[str, Any] | None:
    try:
        key = UUID(entity)
    except ValueError:
        return None
    with conn.cursor() as cur:
        cur.execute(f"SELECT id::text AS id, tenant_id::text AS tenant_id, garage "  # nosec B608
                    f"FROM {table} WHERE id = %s", (key,))
        row = cur.fetchone()
    return None if row is None else dict(row)


@case_record("invoice")
def _load_invoice(conn: Any, entity: str) -> Mapping[str, Any] | None:
    return _load(conn, "invoices", entity)


@case_record("cashup")
def _load_cashup(conn: Any, entity: str) -> Mapping[str, Any] | None:
    return _load(conn, "cashups", entity)


@pile("invoice:overdue")
def _overdue(conn: Any, principal: Any) -> Iterable[tuple[str, datetime | None]]:
    """Invoices past their due date with something still owed, in the seat's garages."""
    clause, params = visible(principal, "invoice")
    with conn.cursor() as cur:
        cur.execute(f"SELECT id::text AS id, due_on FROM invoices WHERE {clause} "  # nosec B608
                    f"AND due_on < %s AND {owed_filter()} ORDER BY due_on LIMIT 500",
                    [*params, garage_day.today()])
        # overdue from the start of the day after it fell due, in Colombo (Decision 83)
        return [(r["id"], garage_day.start_of(r["due_on"] + timedelta(days=1)))
                for r in cur.fetchall()]
