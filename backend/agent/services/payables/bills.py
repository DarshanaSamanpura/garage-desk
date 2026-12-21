"""Recording a supplier bill from its reading, and paying it.

DERIVED FROM AGENT.md §5 (``supplier_bill:record``, ``payable:pay`` irreversible),
§10 (supplier payments always ask a person; never delegated to agents) and §15
(the invoice reader's output is a proposal: the totals reconcile, the supplier
exists and the PO matches — or a person checks).

A bill is recorded from the reading the vision model stored on the document,
never from figures an agent supplies, so an agent cannot record a bill the model
did not read. Each rule that fails is named in the refusal, so the Parts agent can
hand the case to its Storekeeper with the reason.

A person may instead enter a bill's figures themselves (``supplier_bill:enter``,
Decision 85): typed, or read from an uploaded bill and corrected. The same checks
apply, the supplier is the purchase order's, and the capability is never delegated
to an agent (§10), so typed figures always come from a person.
"""

from __future__ import annotations

import uuid
from collections.abc import Mapping, Sequence
from dataclasses import dataclass, field
from decimal import Decimal, InvalidOperation
from typing import Any

from agent import garage_day
from agent.authz import Principal, requires
from agent.paging import DEFAULT_LIMIT, Page
from agent.services.errors import Invalid, Refused
from agent.services.workshop._scope import one, paged, shaped, tenant_of, uuid_or_missing, visible
from agent.transactions import connection, transactional

#: How far a bill may exceed its purchase order before a person must check it.
PO_TOLERANCE = Decimal("0.01")
_BILL = ("id, garage, supplier_id, purchase_order_id, document_id, bill_number, bill_date, "
         "total, recorded_by, recorded_at, (SELECT name FROM suppliers s WHERE "
         "s.id = supplier_bills.supplier_id) AS supplier, total - COALESCE((SELECT sum(amount) "
         "FROM supplier_payments p WHERE p.bill_id = supplier_bills.id), 0) AS outstanding")


@requires("supplier_bill:record", risk="write", entity_from_result="id",
          related={"purchase_order": "purchase_order_id", "supplier_bill": "document_id"},
          audit_fields=("id", "total"))
@transactional
def record_bill(principal: Principal, document_id: str, purchase_order_id: str) -> dict[str, Any]:
    """Record a read supplier bill against its purchase order. Refused, with every reason,
    unless its lines add up to its total, its supplier is the PO's supplier, the PO was
    sent, and the total is within 1% of the PO."""
    document = _read_document(principal, document_id)
    order = _order(principal, purchase_order_id)
    reading = document["reading"]
    total = _amount(reading.get("total"))
    problems = _problems(reading, total, order)
    if problems:
        raise Refused("this bill does not reconcile — a person must check it: " + "; ".join(problems))
    return _insert(principal, order, reading, total, reading.get("bill_date") or None,
                   document["id"])


@dataclass(frozen=True)
class EnteredBill:
    """A bill's figures as a person entered or confirmed them: ``lines`` are
    ``{"description", "quantity" (optional), "amount"}``; ``document_id`` is the uploaded
    bill they came from, if any."""

    bill_number: str
    total: float
    lines: Sequence[Mapping[str, Any]] = field(default_factory=tuple)
    bill_date: str | None = None
    document_id: str | None = None


@requires("supplier_bill:enter", risk="write", entity_from_result="id",
          related={"purchase_order": "purchase_order_id"}, audit_fields=("id", "total"))
@transactional
def enter_bill(principal: Principal, purchase_order_id: str, bill: EnteredBill) -> dict[str, Any]:
    """Record a supplier bill from figures a person entered — typed, or read from an
    uploaded bill and checked. Refused, with every reason, unless its lines add up to its
    total, the PO was sent, and the total is within 1% of the PO; a bill number once per
    supplier. The supplier is the PO's. Never delegated to an agent."""
    order = _order(principal, purchase_order_id)
    entered = {"bill_number": bill.bill_number.strip(), "supplier_name": order["supplier"],
               "lines": [_entered_line(line) for line in bill.lines]}
    day = garage_day.parse_day(bill.bill_date, "bill_date") if bill.bill_date else None
    document = _unrecorded_document(principal, bill.document_id) if bill.document_id else None
    amount = _amount(bill.total)
    problems = _problems(entered, amount, order)
    if problems:
        raise Refused("this bill does not reconcile: " + "; ".join(problems))
    return _insert(principal, order, entered, amount, day,
                   None if document is None else document["id"])


@requires("supplier_bill:list", risk="read")
@transactional
def list_bills(principal: Principal, unpaid_only: bool = True, limit: int = DEFAULT_LIMIT, cursor: str | None = None) -> Page:
    """Recorded supplier bills, oldest first — by default only those still to be paid."""
    clause, params = visible(principal, "supplier_bill")
    owed = f" AND {_OUTSTANDING} > 0" if unpaid_only else ""
    return paged(principal, "supplier_bill", f"SELECT {_BILL}{{keys}} FROM supplier_bills WHERE {clause}{owed}",  # nosec B608
                 params, (("recorded_at", "timestamptz"), ("id", "uuid")), limit, cursor)


@requires("payable:pay", risk="irreversible", entity="bill_id", audit_fields=("id", "amount"))
@transactional
def pay_supplier(principal: Principal, bill_id: str, amount: float, method: str) -> dict[str, Any]:
    """Pay a supplier's bill — cash, card or bank. Never more than is outstanding."""
    if method not in ("cash", "card", "bank"):
        raise Invalid("method is cash, card or bank")
    bill = _bill(principal, bill_id)
    money = _amount(amount)
    if money is None or money <= 0:
        raise Invalid("an amount must be more than zero")
    if money > Decimal(str(bill["outstanding"])):
        raise Refused(f"that is more than the LKR {bill['outstanding']:,.2f} outstanding")
    with connection().cursor() as cur:
        cur.execute("SELECT pg_advisory_xact_lock(hashtext(%s))", (bill["id"],))
        cur.execute("INSERT INTO supplier_payments (id, tenant_id, garage, bill_id, amount, method, "
                    "paid_by) VALUES (%s, %s, %s, %s, %s, %s, %s)",
                    (uuid.uuid4(), tenant_of(principal), bill["garage"], bill["id"], money, method,
                     principal.id))
    return _bill(principal, bill_id)


_OUTSTANDING = ("total - COALESCE((SELECT sum(amount) FROM supplier_payments p "
                "WHERE p.bill_id = supplier_bills.id), 0)")


def _problems(reading: dict[str, Any], total: Decimal | None, order: dict[str, Any]) -> list[str]:
    problems = []
    if not reading.get("bill_number"):
        problems.append("no bill number was read")
    if total is None or total <= 0:
        problems.append("no total was read")
    lines = [_amount(line.get("amount")) for line in reading.get("lines") or []]
    read = [amount for amount in lines if amount is not None]
    if total is not None and lines and (len(read) < len(lines)
                                        or abs(sum(read, Decimal(0)) - total) > Decimal("0.01")):
        problems.append("its lines do not add up to its total")
    name = str(reading.get("supplier_name", "")).casefold()
    if not name or (name not in order["supplier"].casefold()
                    and order["supplier"].casefold() not in name):
        problems.append(f"it is from {reading.get('supplier_name')!r}, not the PO's supplier "
                        f"{order['supplier']!r}")
    if order["status"] not in ("sent", "received"):
        problems.append(f"the purchase order is {order['status']}, not sent")
    if total is not None and total > order["total"] * (1 + PO_TOLERANCE):
        problems.append(f"LKR {total:,.2f} is more than the purchase order's LKR {order['total']:,.2f}")
    return problems


def _insert(principal: Principal, order: dict[str, Any], bill: dict[str, Any],
            total: Decimal | None, bill_date: Any, document_id: Any) -> dict[str, Any]:
    """Write a checked bill and its lines, and mark its document recorded."""
    bill_id = uuid.uuid4()
    with connection().cursor() as cur:
        cur.execute("SELECT 1 FROM supplier_bills WHERE tenant_id = %s AND supplier_id = %s "
                    "AND bill_number = %s", (tenant_of(principal), order["supplier_id"],
                                             bill["bill_number"]))
        if cur.fetchone() is not None:
            raise Refused(f"bill {bill['bill_number']} from this supplier is already recorded")
        cur.execute("INSERT INTO supplier_bills (id, tenant_id, garage, supplier_id, purchase_order_id, "
                    "document_id, bill_number, bill_date, total, recorded_by) VALUES "
                    "(%s, %s, %s, %s, %s, %s, %s, %s, %s, %s)",
                    (bill_id, tenant_of(principal), order["garage"], order["supplier_id"],
                     order["id"], document_id, bill["bill_number"], bill_date, total, principal.id))
        for line in bill.get("lines") or []:
            cur.execute("INSERT INTO supplier_bill_lines (id, bill_id, description, quantity, amount) "
                        "VALUES (%s, %s, %s, %s, %s)", (uuid.uuid4(), bill_id, line["description"],
                                                        line.get("quantity"), _amount(line["amount"])))
        if document_id is not None:
            cur.execute("UPDATE bill_documents SET status = 'recorded' WHERE id = %s", (document_id,))
    return _bill(principal, str(bill_id))


def _entered_line(line: Mapping[str, Any]) -> dict[str, Any]:
    description = str(line.get("description") or "").strip()
    if not description:
        raise Invalid("each line needs a description")
    quantity = line.get("quantity")
    return {"description": description, "amount": line.get("amount"),
            "quantity": None if quantity in (None, "") else _amount(quantity)}


def _unrecorded_document(principal: Principal, document_id: str) -> dict[str, Any]:
    clause, params = visible(principal, "supplier_bill")
    with connection().cursor() as cur:
        cur.execute(f"SELECT id, status FROM bill_documents WHERE id = %s AND {clause} "  # nosec B608
                    "FOR UPDATE", [uuid_or_missing(document_id, "bill document"), *params])
        document = one(list(cur.fetchall()), "bill document", document_id)
    if document["status"] == "recorded":
        raise Refused("this bill is already recorded")
    return document


def _read_document(principal: Principal, document_id: str) -> dict[str, Any]:
    clause, params = visible(principal, "supplier_bill")
    with connection().cursor() as cur:
        cur.execute(f"SELECT id, reading, status FROM bill_documents WHERE id = %s AND {clause} "  # nosec B608
                    "FOR UPDATE", [uuid_or_missing(document_id, "bill document"), *params])
        document = one(list(cur.fetchall()), "bill document", document_id)
    if document["status"] == "recorded":
        raise Refused("this bill is already recorded")
    if document["reading"] is None:
        raise Refused("read the bill first")
    return document


def _order(principal: Principal, purchase_order_id: str) -> dict[str, Any]:
    clause, params = visible(principal, "purchase_order")
    with connection().cursor() as cur:
        cur.execute(f"SELECT id, garage, supplier_id, status, total, (SELECT name FROM suppliers s "  # nosec B608
                    f"WHERE s.id = purchase_orders.supplier_id) AS supplier FROM purchase_orders "
                    f"WHERE id = %s AND {clause}",
                    [uuid_or_missing(purchase_order_id, "purchase order"), *params])
        return one(list(cur.fetchall()), "purchase order", purchase_order_id)


def _bill(principal: Principal, bill_id: str) -> dict[str, Any]:
    clause, params = visible(principal, "supplier_bill")
    with connection().cursor() as cur:
        cur.execute(f"SELECT {_BILL} FROM supplier_bills WHERE id = %s AND {clause}",  # nosec B608
                    [uuid_or_missing(bill_id, "supplier bill"), *params])
        return one(shaped(cur.fetchall(), "supplier_bill", principal), "supplier bill", bill_id)


def _amount(value: Any) -> Decimal | None:
    if value is None or isinstance(value, bool):
        return None
    try:
        return Decimal(str(value)).quantize(Decimal("0.01"))
    except InvalidOperation:
        return None
