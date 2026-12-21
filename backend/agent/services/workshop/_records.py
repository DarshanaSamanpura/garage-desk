"""How the framework reads one workshop record, and the piles agent seats work.

DERIVED FROM AGENT.md §3 (Customer Care wakes on the ``vehicle:service_due``
pile) and docs/reference/EVENT-DRIVEN-WORK.md §7 (piles), backend/CLAUDE.md
(``@case_record`` for row-filtered resources), §3 "When something is missing" (the gap
topics agents report under, Decision 100).

Every workshop resource is row-filtered by garage, so each needs a case-record
loader: without one the case view refuses a garage seat every case. A loader
returns the columns a row filter can name (``garage``) and nothing a column
restriction would hide.
"""

from __future__ import annotations

from collections.abc import Iterable, Mapping
from datetime import datetime
from typing import Any
from uuid import UUID

from agent import garage_day
from agent.authz.records import case_record
from agent.seats.gaps import declare_gap
from agent.seats.piles import pile
from agent.services.workshop._scope import visible

declare_gap("labour_list", "An operation the work needs is not on the company's standard labour list.")
declare_gap("labour_rate", "A garage has no labour rate, so planned labour cannot be priced.")
declare_gap("customer_contact", "A customer has no email address or phone number for a message "
            "that must reach them.")
declare_gap("vehicle_details", "A vehicle lacks the mileage or last service date needed to say "
            "what is due.")

#: How far ahead a service counts as due: a week, or 500 km.
DUE_WITHIN_DAYS = 7
DUE_WITHIN_KM = 500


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


@case_record("customer")
def _load_customer(conn: Any, entity: str) -> Mapping[str, Any] | None:
    return _load(conn, "customers", entity)


@case_record("vehicle")
def _load_vehicle(conn: Any, entity: str) -> Mapping[str, Any] | None:
    return _load(conn, "vehicles", entity)


@case_record("booking")
def _load_booking(conn: Any, entity: str) -> Mapping[str, Any] | None:
    return _load(conn, "bookings", entity)


@case_record("job")
def _load_job(conn: Any, entity: str) -> Mapping[str, Any] | None:
    return _load(conn, "jobs", entity)


@case_record("estimate")
def _load_estimate(conn: Any, entity: str) -> Mapping[str, Any] | None:
    return _load(conn, "estimates", entity)


@pile("vehicle:service_due")
def _service_due(conn: Any, principal: Any) -> Iterable[tuple[str, datetime | None]]:
    """Vehicles whose next service is due within a week or 500 km, in the seat's garages."""
    clause, params = visible(principal, "vehicle")
    with conn.cursor() as cur:
        cur.execute(
            f"SELECT id::text AS id, next_service_on FROM vehicles WHERE {clause} AND ("  # nosec B608
            "next_service_on <= %s::date + %s "
            "OR (next_service_km IS NOT NULL AND mileage_km >= next_service_km - %s)) "
            "ORDER BY next_service_on NULLS LAST LIMIT 500",
            [*params, garage_day.today(), DUE_WITHIN_DAYS, DUE_WITHIN_KM])
        rows = cur.fetchall()
    return [(row["id"], _since(row["next_service_on"])) for row in rows]


def _since(day: Any) -> datetime | None:
    return None if day is None else garage_day.start_of(day)
