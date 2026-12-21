"""How the framework reads one parts record, and the piles the Parts agent works.

DERIVED FROM AGENT.md §3 (Parts wakes on part requests and checks reorder levels
daily, "When something is missing": its gap topics, Decision 100) and
docs/reference/EVENT-DRIVEN-WORK.md §7. Private module: these are
framework hooks, not capabilities (``make audit`` Task 9b).
"""

from __future__ import annotations

from collections.abc import Iterable, Mapping
from datetime import datetime
from typing import Any
from uuid import UUID

from agent.authz.records import case_record
from agent.seats.gaps import declare_gap
from agent.seats.piles import pile
from agent.services.workshop._scope import visible

declare_gap("supplier", "A part has no supplier on record to order it from.")
declare_gap("reorder_level", "A stock item has no reorder level, so it is never checked for "
            "running low.")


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


@case_record("stock")
def _load_stock(conn: Any, entity: str) -> Mapping[str, Any] | None:
    return _load(conn, "stock_items", entity)


@case_record("part_request")
def _load_part_request(conn: Any, entity: str) -> Mapping[str, Any] | None:
    return _load(conn, "part_requests", entity)


@case_record("purchase_order")
def _load_purchase_order(conn: Any, entity: str) -> Mapping[str, Any] | None:
    return _load(conn, "purchase_orders", entity)


@pile("part_request:requested")
def _requested(conn: Any, principal: Any) -> Iterable[tuple[str, datetime | None]]:
    """Part requests waiting to be reserved or ordered, in the seat's garages."""
    clause, params = visible(principal, "part_request")
    with conn.cursor() as cur:
        cur.execute(f"SELECT id::text AS id, requested_at FROM part_requests WHERE {clause} "  # nosec B608
                    "AND status = 'requested' ORDER BY requested_at LIMIT 500", params)
        return [(r["id"], r["requested_at"]) for r in cur.fetchall()]


@pile("stock:low")
def _low(conn: Any, principal: Any) -> Iterable[tuple[str, datetime | None]]:
    """Stock at or below its reorder level (counting reservations), in the seat's garages."""
    clause, params = visible(principal, "stock")
    with conn.cursor() as cur:
        cur.execute(f"SELECT id::text AS id FROM stock_items WHERE {clause} "  # nosec B608
                    "AND on_hand - reserved <= reorder_level ORDER BY name LIMIT 500", params)
        return [(r["id"], None) for r in cur.fetchall()]
