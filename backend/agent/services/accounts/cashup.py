"""The daily cash-up — one per garage per day.

DERIVED FROM AGENT.md §5 (Cash-up) and §10 (a garage's own cash-up is visible to
its Garage Manager; across garages to the CEO/Owner and Finance Officer).

Closing the day totals that garage's payments and refunds by method and compares
the cash taken with the cash counted in the drawer. The cash may be counted by note
and coin, and any difference needs a reason (Decision 80). A closed day is final:
a day still to come cannot be closed, and once a garage's day is closed it takes no
more payments or refunds that day (``payments.py``), so nothing falls outside a
cash-up. ``preview_day`` shows the takings before the count (Decision 87).
"""

from __future__ import annotations

import uuid
from collections.abc import Mapping
from dataclasses import dataclass
from datetime import date, datetime, timedelta
from decimal import Decimal
from typing import Any

from psycopg.types.json import Jsonb

from agent import garage_day
from agent.authz import Principal, requires
from agent.paging import DEFAULT_LIMIT, Page
from agent.services.errors import Conflict, Invalid
from agent.services.workshop._scope import garage_for, paged, shaped, tenant_of, visible
from agent.transactions import connection, transactional

_CASHUP = ("id, garage, day, cash_in, card_in, bank_in, cash_out, counted_cash, difference, "
           "denominations, difference_reason, closed_by, closed_at")
#: Sri Lankan notes and coins, in rupees.
DENOMINATIONS = (5000, 2000, 1000, 500, 100, 50, 20, 10, 5, 2, 1)


@dataclass(frozen=True)
class CashCount:
    """The cash in the drawer: a total, or a count per note and coin (``{"5000": 12}``)
    from which the total follows; ``reason`` explains any difference from what was taken."""

    cash: float | None = None
    notes: Mapping[str, int] | None = None
    reason: str | None = None


@requires("cashup:close", risk="write", entity_from_result="id", audit_fields=("id", "difference"))
@transactional
def close_day(principal: Principal, day: str, count: CashCount,
              garage: str | None = None) -> dict[str, Any]:
    """Close a garage's day (YYYY-MM-DD): total its takings by method and record the
    cash counted. ``difference`` is counted minus expected cash; a difference needs
    a reason."""
    where = garage_for(principal, "cashup", garage)
    on = garage_day.parse_day(day)
    if on > garage_day.today():
        raise Invalid(f"{on.isoformat()} is still to come — close a day once the garage has shut")
    counted, notes = _counted(count)
    totals = _takings(principal, where, on)
    cash_in = totals.get(("payment", "cash"), Decimal(0))
    cash_out = totals.get(("refund", "cash"), Decimal(0))
    with connection().cursor() as cur:
        if _is_closed(principal, where, on):
            raise Conflict(f"{where} is already closed for {day}")
        difference = counted - (cash_in - cash_out)
        reason = (count.reason or "").strip() or None
        if difference != 0 and reason is None:
            raise Invalid(f"the cash is {difference:+,.2f} against what was taken — give a reason")
        cur.execute(f"INSERT INTO cashups (id, tenant_id, garage, day, cash_in, card_in, bank_in, "  # nosec B608
                    f"cash_out, counted_cash, difference, denominations, difference_reason, "
                    f"closed_by) VALUES (%s, %s, %s, %s::date, %s, %s, %s, %s, %s, %s, %s, %s, %s) "
                    f"RETURNING {_CASHUP}",
                    (uuid.uuid4(), tenant_of(principal), where, day, cash_in,
                     totals.get(("payment", "card"), Decimal(0)),
                     totals.get(("payment", "bank"), Decimal(0)), cash_out, counted,
                     difference, None if notes is None else Jsonb(notes), reason, principal.id))
        return shaped(cur.fetchall(), "cashup", principal)[0]


@requires("cashup:preview", risk="read")
@transactional
def preview_day(principal: Principal, day: str, garage: str | None = None) -> dict[str, Any]:
    """A garage's takings for a day (YYYY-MM-DD) so far, by method, and the cash the
    drawer should hold — to count against before closing it."""
    where = garage_for(principal, "cashup", garage)
    on = garage_day.parse_day(day)
    totals = _takings(principal, where, on)
    cash_in = totals.get(("payment", "cash"), Decimal(0))
    cash_out = totals.get(("refund", "cash"), Decimal(0))
    return {"garage": where, "day": on.isoformat(), "closed": _is_closed(principal, where, on),
            "cash_in": float(cash_in), "card_in": float(totals.get(("payment", "card"), Decimal(0))),
            "bank_in": float(totals.get(("payment", "bank"), Decimal(0))),
            "cash_out": float(cash_out), "expected_cash": float(cash_in - cash_out)}


def _is_closed(principal: Principal, garage: str, day: date) -> bool:
    """Whether a garage's day is already closed."""
    with connection().cursor() as cur:
        cur.execute("SELECT 1 FROM cashups WHERE tenant_id = %s AND garage = %s AND day = %s",
                    (tenant_of(principal), garage, day))
        return cur.fetchone() is not None


def _takings(principal: Principal, garage: str, day: date) -> dict[tuple[str, str], Decimal]:
    """The day's payments and refunds in a garage, by kind and method."""
    with connection().cursor() as cur:
        cur.execute("SELECT kind, method, sum(amount) AS amount FROM invoice_entries "
                    "WHERE tenant_id = %s AND garage = %s AND recorded_at >= %s AND recorded_at < %s "
                    "AND kind IN ('payment', 'refund') GROUP BY kind, method",
                    (tenant_of(principal), garage, *_colombo_day(day)))
        return {(r["kind"], r["method"]): r["amount"] for r in cur.fetchall()}


def _colombo_day(day: date) -> tuple[datetime, datetime]:
    """The moments a garage day starts and ends, in Colombo (Decision 83)."""
    return garage_day.start_of(day), garage_day.start_of(day + timedelta(days=1))


@requires("cashup:list", risk="read")
@transactional
def list_cashups(principal: Principal, since: str | None = None, limit: int = DEFAULT_LIMIT, cursor: str | None = None) -> Page:
    """Closed days, newest first — optionally from a date (YYYY-MM-DD) on."""
    clause, params = visible(principal, "cashup")
    when = " AND day >= %s" if since else ""
    return paged(principal, "cashup", f"SELECT {_CASHUP}{{keys}} FROM cashups WHERE {clause}{when}",  # nosec B608
                 [*params, *([garage_day.parse_day(since, "since")] if since else [])],
                 (("DATE '9999-12-31' - day", "integer"), ("garage", "text"), ("id", "uuid")), limit, cursor)


def _counted(count: CashCount) -> tuple[Decimal, dict[str, int] | None]:
    """The counted total, from the notes when they are given (and then any stated total
    must agree with them)."""
    notes = None
    if count.notes is not None:
        notes = {}
        for note, n in count.notes.items():
            if not str(note).isdigit() or int(note) not in DENOMINATIONS:
                raise Invalid(f"{note} is not a Sri Lankan note or coin")
            if int(n) < 0:
                raise Invalid("a count cannot be negative")
            notes[str(int(note))] = int(n)
        total = Decimal(sum(int(k) * v for k, v in notes.items()))
        if count.cash is not None and Decimal(str(count.cash)) != total:
            raise Invalid(f"the notes and coins add up to {total:,.2f}, not {count.cash:,.2f}")
    elif count.cash is not None:
        total = Decimal(str(count.cash))
    else:
        raise Invalid("count the cash: give the total or the notes and coins")
    if total < 0:
        raise Invalid("counted cash cannot be negative")
    return total.quantize(Decimal("0.01")), notes
