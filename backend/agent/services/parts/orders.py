"""Suppliers and purchase orders.

DERIVED FROM AGENT.md §3 (the Parts agent drafts POs up to LKR 50,000), §5 (Parts
& stock), §10 (sending a PO always asks a person; supplier terms hidden from
advisors).

A PO is drafted (``purchase_order:draft``), sent to the supplier
(``purchase_order:send`` — ``external`` and never pre-authorizable, so an agent's
send always lands in its supervisor's inbox), then received into stock
(``purchase_order:receive``), which reserves any part requests it was ordered for.

The LKR 50,000 limit is an agent's condition on ``purchase_order:draft`` reading
``facts.po_value`` — the PO's value at cost, computed here from the call's lines.
"""

from __future__ import annotations

import uuid
from collections.abc import Mapping, Sequence
from decimal import Decimal
from typing import Any

from agent.authz import Principal, requires
from agent.authz.facts import fact
from agent.paging import DEFAULT_LIMIT, Page
from agent.services.errors import Invalid, Refused
from agent.services.messaging._mail import DeliveryFailed, deliver
from agent.services.parts._po_mail import po_email
from agent.services.workshop._scope import (
    BY_NAME,
    garage_for,
    one,
    paged,
    shaped,
    tenant_of,
    uuid_or_missing,
    visible,
)
from agent.transactions import connection, transactional

_SUPPLIER = "id, name, email, terms"
_PO = ("id, garage, supplier_id, status, total, created_by, created_at, sent_at, received_at, "
       "(SELECT name FROM suppliers s WHERE s.id = purchase_orders.supplier_id) AS supplier")


@requires("supplier:create", risk="write", entity_from_result="id", audit_fields=("id", "name"))
@transactional
def add_supplier(principal: Principal, name: str, email: str | None = None,
                 terms: str = "") -> dict[str, Any]:
    """Add a supplier the company buys parts from, with their email and terms."""
    if not name.strip():
        raise Invalid("a supplier needs a name")
    with connection().cursor() as cur:
        cur.execute(f"INSERT INTO suppliers (id, tenant_id, name, email, terms) "  # nosec B608
                    f"VALUES (%s, %s, %s, %s, %s) RETURNING {_SUPPLIER}",
                    (uuid.uuid4(), tenant_of(principal), name.strip(), email, terms))
        return shaped(cur.fetchall(), "supplier", principal)[0]


@requires("supplier:list", risk="read")
@transactional
def list_suppliers(principal: Principal, limit: int = DEFAULT_LIMIT, cursor: str | None = None) -> Page:
    """The company's suppliers, by name."""
    return paged(principal, "supplier", f"SELECT {_SUPPLIER}{{keys}} FROM suppliers WHERE tenant_id = %s",  # nosec B608
                 [tenant_of(principal)], BY_NAME, limit, cursor)


@requires("purchase_order:draft", risk="write", entity_from_result="id",
          audit_fields=("id", "total"), learns=False)
@transactional
def draft_purchase_order(principal: Principal, supplier_id: str,
                         lines: Sequence[Mapping[str, Any]]) -> dict[str, Any]:
    """Draft a purchase order to a supplier. ``lines`` is a list of
    ``{"stock_item_id", "quantity", "part_request_id" (optional)}``; each line is
    costed at the part's cost price. Part requests on it become ``on_order``."""
    supplier = _supplier(principal, supplier_id)
    items = _costed(principal, lines)
    garage = garage_for(principal, "purchase_order", items[0]["garage"])
    if any(i["garage"] != garage for i in items):
        raise Invalid("a purchase order is for one garage's stock")
    po_id = uuid.uuid4()
    total = sum((i["cost"] * i["quantity"] for i in items), Decimal(0))
    with connection().cursor() as cur:
        cur.execute("INSERT INTO purchase_orders (id, tenant_id, garage, supplier_id, total, "
                    "created_by) VALUES (%s, %s, %s, %s, %s, %s)",
                    (po_id, tenant_of(principal), garage, supplier["id"], total, principal.id))
        for item in items:
            cur.execute("INSERT INTO purchase_order_lines (id, purchase_order_id, stock_item_id, "
                        "part_request_id, quantity, cost_price) VALUES (%s, %s, %s, %s, %s, %s)",
                        (uuid.uuid4(), po_id, item["id"], item["request"], item["quantity"],
                         item["cost"]))
            if item["request"] is not None:
                cur.execute("UPDATE part_requests SET status = 'on_order' WHERE id = %s "
                            "AND tenant_id = %s AND status = 'requested'",
                            (item["request"], tenant_of(principal)))
    return _read(principal, str(po_id))


@requires("purchase_order:send", risk="external", entity="purchase_order_id",
          preauthorizable=False, audit_fields=("id", "status"), learns=False)
def send_purchase_order(principal: Principal, purchase_order_id: str) -> dict[str, Any]:
    """Email a drafted purchase order to its supplier. Always confirmed by a person
    when an agent asks; a PO is sent once, and recorded as sent only once delivered."""
    # External, so the capability holds no transaction (CRADLE-DECISIONS.md #63):
    # read, deliver outside any transaction, then record (Decision 76).
    order = _to_send(principal, purchase_order_id)
    try:
        deliver(po_email(order))
    except DeliveryFailed as err:
        raise Refused(str(err)) from None
    return _mark_sent(principal, purchase_order_id)


@transactional
def _to_send(principal: Principal, purchase_order_id: str) -> dict[str, Any]:
    order = _read(principal, purchase_order_id)
    if order["status"] != "draft":
        raise Refused(f"purchase order is {order['status']} — only a draft can be sent")
    with connection().cursor() as cur:
        cur.execute("SELECT s.email, g.name AS garage_name FROM purchase_orders o "
                    "JOIN suppliers s ON s.id = o.supplier_id JOIN garages g "
                    "ON g.tenant_id = o.tenant_id AND g.garage = o.garage WHERE o.id = %s",
                    (order["id"],))
        row = cur.fetchone()
    if row is None or not row["email"]:
        raise Refused("this supplier has no email address — add one before sending")
    return {**order, "supplier_email": row["email"], "garage_name": row["garage_name"]}


@transactional
def _mark_sent(principal: Principal, purchase_order_id: str) -> dict[str, Any]:
    order = _lock(principal, purchase_order_id)
    if order["status"] != "draft":
        raise Refused(f"purchase order is {order['status']} — only a draft can be sent")
    with connection().cursor() as cur:
        cur.execute("UPDATE purchase_orders SET status = 'sent', sent_at = now() WHERE id = %s",
                    (order["id"],))
    return _read(principal, purchase_order_id)


@requires("purchase_order:receive", risk="write", entity="purchase_order_id",
          audit_fields=("id", "status"))
@transactional
def receive_purchase_order(principal: Principal, purchase_order_id: str) -> dict[str, Any]:
    """The parts have arrived: add them to stock and reserve any job requests they
    were ordered for."""
    order = _lock(principal, purchase_order_id)
    if order["status"] != "sent":
        raise Refused(f"purchase order is {order['status']} — only a sent order is received")
    with connection().cursor() as cur:
        cur.execute("SELECT stock_item_id, part_request_id, quantity FROM purchase_order_lines "
                    "WHERE purchase_order_id = %s", (order["id"],))
        for line in cur.fetchall():
            reserve = line["quantity"] if line["part_request_id"] else Decimal(0)
            cur.execute("UPDATE stock_items SET on_hand = on_hand + %s, reserved = reserved + %s "
                        "WHERE id = %s", (line["quantity"], reserve, line["stock_item_id"]))
            if line["part_request_id"]:
                cur.execute("UPDATE part_requests SET status = 'reserved' WHERE id = %s "
                            "AND status = 'on_order'", (line["part_request_id"],))
        cur.execute("UPDATE purchase_orders SET status = 'received', received_at = now() "
                    "WHERE id = %s", (order["id"],))
    return _read(principal, purchase_order_id)


@requires("purchase_order:read", risk="read", entity="purchase_order_id")
@transactional
def get_purchase_order(principal: Principal, purchase_order_id: str) -> dict[str, Any]:
    """One purchase order with its lines."""
    return _read(principal, purchase_order_id)


@requires("purchase_order:list", risk="read")
@transactional
def list_purchase_orders(principal: Principal, status: str | None = None, limit: int = DEFAULT_LIMIT, cursor: str | None = None) -> Page:
    """Purchase orders, oldest first — all that are not received or cancelled, or those in one status."""
    clause, params = visible(principal, "purchase_order")
    which = "status = %s" if status else "status IN ('draft', 'sent')"
    return paged(principal, "purchase_order",
                 f"SELECT {_PO}{{keys}} FROM purchase_orders WHERE {clause} AND {which}",  # nosec B608
                 [*params, *([status] if status else [])], (("created_at", "timestamptz"), ("id", "uuid")),
                 limit, cursor)


@fact("po_value", reads=("stock.cost_price",))
def _po_value(conn: Any, args: Mapping[str, Any]) -> float:
    """A drafted PO's value at cost, for the ``facts.po_value <= 50000`` limit. Worked out
    from cost price, which advisors cannot see (CRADLE-DECISIONS.md #110)."""
    total = Decimal(0)
    with conn.cursor() as cur:
        for line in args.get("lines") or []:
            cur.execute("SELECT cost_price FROM stock_items WHERE id = %s",
                        (uuid.UUID(str(line["stock_item_id"])),))
            row = cur.fetchone()
            total += Decimal(str(row["cost_price"])) * Decimal(str(line["quantity"]))
    return float(total)


def _costed(principal: Principal, lines: Sequence[Mapping[str, Any]]) -> list[dict[str, Any]]:
    if not lines:
        raise Invalid("a purchase order needs at least one line")
    clause, params = visible(principal, "stock")
    out = []
    with connection().cursor() as cur:
        for line in lines:
            cur.execute(f"SELECT id, garage, cost_price FROM stock_items WHERE id = %s "  # nosec B608
                        f"AND {clause}", [uuid_or_missing(str(line.get("stock_item_id")),
                                                          "stock item"), *params])
            item = one(list(cur.fetchall()), "stock item", str(line.get("stock_item_id")))
            quantity = Decimal(str(line.get("quantity", 0)))
            if quantity <= 0:
                raise Invalid("each line needs a quantity above zero")
            request = line.get("part_request_id")
            out.append({"id": item["id"], "garage": item["garage"], "cost": item["cost_price"],
                        "quantity": quantity,
                        "request": uuid_or_missing(str(request), "part request") if request else None})
    return out


def _supplier(principal: Principal, supplier_id: str) -> dict[str, Any]:
    with connection().cursor() as cur:
        cur.execute("SELECT id FROM suppliers WHERE id = %s AND tenant_id = %s",
                    (uuid_or_missing(supplier_id, "supplier"), tenant_of(principal)))
        return one(list(cur.fetchall()), "supplier", supplier_id)


def _lock(principal: Principal, purchase_order_id: str) -> dict[str, Any]:
    clause, params = visible(principal, "purchase_order")
    with connection().cursor() as cur:
        cur.execute(f"SELECT id, status FROM purchase_orders WHERE id = %s AND {clause} "  # nosec B608
                    "FOR UPDATE", [uuid_or_missing(purchase_order_id, "purchase order"), *params])
        return one(list(cur.fetchall()), "purchase order", purchase_order_id)


def _read(principal: Principal, purchase_order_id: str) -> dict[str, Any]:
    clause, params = visible(principal, "purchase_order")
    with connection().cursor() as cur:
        cur.execute(f"SELECT {_PO} FROM purchase_orders WHERE id = %s AND {clause}",  # nosec B608
                    [uuid_or_missing(purchase_order_id, "purchase order"), *params])
        order = one(shaped(cur.fetchall(), "purchase_order", principal), "purchase order",
                    purchase_order_id)
        cur.execute("SELECT l.stock_item_id, l.part_request_id, l.quantity, l.cost_price, "
                    "s.part_no, s.name FROM purchase_order_lines l JOIN stock_items s "
                    "ON s.id = l.stock_item_id WHERE l.purchase_order_id = %s", (order["id"],))
        order["lines"] = shaped(cur.fetchall(), "purchase_order", principal)
    return order
