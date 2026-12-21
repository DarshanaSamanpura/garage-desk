"""Garage stock and the parts a job asks for.

DERIVED FROM AGENT.md §3 (the Parts agent wakes on ``job.request_parts.succeeded``
and works its garage's stock), §5 (Parts & stock), §10 (cost prices hidden from
advisors — a column restriction on the ``stock`` resource).

A mechanic or advisor asks for a part on a job (``job:request_parts``). The
request waits in the ``part_request:requested`` pile until someone — usually the
garage's Parts agent — reserves it from stock or, when stock is short, puts it on
a purchase order (``orders.py``).
"""

from __future__ import annotations

import uuid
from dataclasses import dataclass
from decimal import Decimal
from typing import Any

from agent.authz import Principal, requires
from agent.paging import DEFAULT_LIMIT, Page
from agent.services.errors import Invalid, Refused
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

_STOCK = ("id, garage, part_no, name, category, on_hand, reserved, reorder_level, "
          "cost_price, sell_price, preferred_supplier_id")
_REQUEST = ("id, garage, job_id, stock_item_id, quantity, status, requested_by, requested_at, "
            "(SELECT name FROM stock_items s WHERE s.id = part_requests.stock_item_id) AS part")


@dataclass(frozen=True)
class StockItemSpec:
    """A part a garage will stock. ``garage`` is named by company roles only."""

    part_no: str
    name: str
    cost_price: float
    sell_price: float
    garage: str | None = None


@requires("stock:create", risk="write", entity_from_result="id", audit_fields=("id", "part_no"))
@transactional
def add_stock_item(principal: Principal, spec: StockItemSpec) -> dict[str, Any]:
    """Add a part a garage stocks, with its cost and selling price (none on hand yet)."""
    if not spec.part_no.strip() or not spec.name.strip():
        raise Invalid("a stock item needs a part number and a name")
    where = garage_for(principal, "stock", spec.garage)
    with connection().cursor() as cur:
        cur.execute(f"INSERT INTO stock_items (id, tenant_id, garage, part_no, name, cost_price, "  # nosec B608
                    f"sell_price) VALUES (%s, %s, %s, %s, %s, %s, %s) RETURNING {_STOCK}",
                    (uuid.uuid4(), tenant_of(principal), where, spec.part_no.strip(),
                     spec.name.strip(), _money(spec.cost_price), _money(spec.sell_price)))
        return shaped(cur.fetchall(), "stock", principal)[0]


@requires("stock:read", risk="read")
@transactional
def list_stock(principal: Principal, query: str = "", low_only: bool = False, limit: int = DEFAULT_LIMIT, cursor: str | None = None) -> Page:
    """Parts in stock by name, a page at a time — all, or those whose name or part number
    contains ``query``; ``low_only`` lists those at or below their reorder level (counting
    what is reserved)."""
    clause, params = visible(principal, "stock")
    low = " AND on_hand - reserved <= reorder_level" if low_only else ""
    like = f"%{query.strip()}%"
    return paged(principal, "stock", f"SELECT {_STOCK}{{keys}} FROM stock_items WHERE {clause}{low} AND "  # nosec B608
                 "(name ILIKE %s OR part_no ILIKE %s)", [*params, like, like], BY_NAME, limit, cursor)


@requires("stock:update", risk="write", entity="stock_item_id", audit_fields=("id",))
@transactional
def set_reorder_level(principal: Principal, stock_item_id: str, reorder_level: float,
                      preferred_supplier_id: str | None = None) -> dict[str, Any]:
    """Set the level at which a part should be reordered, and who it is bought from."""
    clause, params = visible(principal, "stock")
    supplier = uuid_or_missing(preferred_supplier_id, "supplier") if preferred_supplier_id else None
    with connection().cursor() as cur:
        cur.execute(f"UPDATE stock_items SET reorder_level = %s, "  # nosec B608
                    f"preferred_supplier_id = COALESCE(%s, preferred_supplier_id) "
                    f"WHERE id = %s AND {clause} RETURNING {_STOCK}",
                    [_quantity(reorder_level, allow_zero=True), supplier,
                     uuid_or_missing(stock_item_id, "stock item"), *params])
        return one(shaped(cur.fetchall(), "stock", principal), "stock item", stock_item_id)


@requires("job:request_parts", risk="write", entity="job_id",
          related={"stock": "stock_item_id"}, audit_fields=("id", "status"))
@transactional
def request_parts(principal: Principal, job_id: str, stock_item_id: str,
                  quantity: float = 1) -> dict[str, Any]:
    """Ask for a part for a job. The garage's Parts agent then reserves it from stock
    or orders it."""
    job = _job(principal, job_id)
    item = _item(principal, stock_item_id)
    if item["garage"] != job["garage"]:
        raise Invalid("the part must come from the job's own garage")
    with connection().cursor() as cur:
        cur.execute(f"INSERT INTO part_requests (id, tenant_id, garage, job_id, stock_item_id, "  # nosec B608
                    f"quantity, requested_by) VALUES (%s, %s, %s, %s, %s, %s, %s) "
                    f"RETURNING {_REQUEST}",
                    (uuid.uuid4(), tenant_of(principal), job["garage"], job["id"], item["id"],
                     _quantity(quantity), principal.id))
        return shaped(cur.fetchall(), "part_request", principal)[0]


@requires("part_request:list", risk="read")
@transactional
def list_part_requests(principal: Principal, status: str = "requested",
                       job_id: str | None = None, limit: int = DEFAULT_LIMIT, cursor: str | None = None) -> Page:
    """Part requests in one status (requested, reserved, on_order, issued, cancelled),
    oldest first, optionally for one job."""
    clause, params = visible(principal, "part_request")
    for_job = " AND job_id = %s" if job_id else ""
    extra = [uuid_or_missing(job_id, "job")] if job_id else []
    return paged(principal, "part_request",
                 f"SELECT {_REQUEST}{{keys}} FROM part_requests WHERE {clause} AND status = %s{for_job}",  # nosec B608
                 [*params, status, *extra], (("requested_at", "timestamptz"), ("id", "uuid")), limit, cursor)


@requires("stock:reserve", risk="write", entity="part_request_id", audit_fields=("id", "status"))
@transactional
def reserve_part(principal: Principal, part_request_id: str) -> dict[str, Any]:
    """Reserve a requested part from stock. Refused when there is not enough free
    stock — put it on a purchase order instead."""
    request = _request(principal, part_request_id, allowed=("requested", "on_order"))
    with connection().cursor() as cur:
        cur.execute("UPDATE stock_items SET reserved = reserved + %s WHERE id = %s "
                    "AND on_hand - reserved >= %s RETURNING id",
                    (request["quantity"], request["stock_item_id"], request["quantity"]))
        if cur.fetchone() is None:
            raise Refused("not enough free stock — draft a purchase order for it")
        cur.execute(f"UPDATE part_requests SET status = 'reserved' WHERE id = %s "  # nosec B608
                    f"RETURNING {_REQUEST}", (request["id"],))
        return shaped(cur.fetchall(), "part_request", principal)[0]


def _request(principal: Principal, request_id: str, *, allowed: tuple[str, ...]) -> dict[str, Any]:
    clause, params = visible(principal, "part_request")
    with connection().cursor() as cur:
        cur.execute(f"SELECT id, stock_item_id, quantity, status FROM part_requests "  # nosec B608
                    f"WHERE id = %s AND {clause} FOR UPDATE",
                    [uuid_or_missing(request_id, "part request"), *params])
        request = one(list(cur.fetchall()), "part request", request_id)
    if request["status"] not in allowed:
        raise Refused(f"part request is {request['status']} — this needs it {' or '.join(allowed)}")
    return request


def _job(principal: Principal, job_id: str) -> dict[str, Any]:
    clause, params = visible(principal, "job")
    with connection().cursor() as cur:
        cur.execute(f"SELECT id, garage, status FROM jobs WHERE id = %s AND {clause}",  # nosec B608
                    [uuid_or_missing(job_id, "job"), *params])
        job = one(list(cur.fetchall()), "job", job_id)
    if job["status"] in ("completed", "closed"):
        raise Refused(f"job is {job['status']} — parts are for open work")
    return job


def _item(principal: Principal, stock_item_id: str) -> dict[str, Any]:
    clause, params = visible(principal, "stock")
    with connection().cursor() as cur:
        cur.execute(f"SELECT id, garage FROM stock_items WHERE id = %s AND {clause}",  # nosec B608
                    [uuid_or_missing(stock_item_id, "stock item"), *params])
        return one(list(cur.fetchall()), "stock item", stock_item_id)


def _money(amount: float) -> Decimal:
    value = Decimal(str(amount)).quantize(Decimal("0.01"))
    if value < 0:
        raise Invalid("a price cannot be negative")
    return value


def _quantity(quantity: float, *, allow_zero: bool = False) -> Decimal:
    value = Decimal(str(quantity))
    if value < 0 or (value == 0 and not allow_zero):
        raise Invalid("a quantity must be more than zero")
    return value
