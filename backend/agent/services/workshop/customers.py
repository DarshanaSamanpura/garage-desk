"""Customers and their vehicles.

DERIVED FROM AGENT.md §5 (Customers & vehicles) and §10 (contact details hidden
from workshop roles; the garage boundary).

Contact details (``phone``, ``email``, ``address``) are ordinary columns here;
which roles see them is a column restriction on the ``customer`` resource, set
per group (§10 → Roles and groups), never a branch in this code.
"""

from __future__ import annotations

import uuid
from typing import Any

from agent import garage_day
from agent.authz import Principal, requires
from agent.paging import DEFAULT_LIMIT, Page
from agent.services.errors import Conflict, Invalid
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

_CUSTOMER = "id, garage, name, phone, email, address, created_at"
_VEHICLE = ("id, garage, customer_id, registration, make, model, year, mileage_km, "
            "next_service_on, next_service_km")


@requires("customer:create", risk="write", entity_from_result="id", audit_fields=("id", "garage"))
@transactional
def create_customer(principal: Principal, name: str, phone: str | None = None,
                    email: str | None = None, garage: str | None = None) -> dict[str, Any]:
    """Register a new customer of a garage — their name and how to reach them."""
    if not name.strip():
        raise Invalid("a customer needs a name")
    where = garage_for(principal, "customer", garage)
    with connection().cursor() as cur:
        cur.execute(f"INSERT INTO customers (id, tenant_id, garage, name, phone, email) "  # nosec B608
                    f"VALUES (%s, %s, %s, %s, %s, %s) RETURNING {_CUSTOMER}",
                    (uuid.uuid4(), tenant_of(principal), where, name.strip(), phone, email))
        return shaped(cur.fetchall(), "customer", principal)[0]


@requires("customer:read", risk="read", entity="customer_id")
@transactional
def get_customer(principal: Principal, customer_id: str) -> dict[str, Any]:
    """One customer, with their vehicles."""
    clause, params = visible(principal, "customer")
    with connection().cursor() as cur:
        cur.execute(f"SELECT {_CUSTOMER} FROM customers WHERE id = %s AND {clause}",  # nosec B608
                    [uuid_or_missing(customer_id, "customer"), *params])
        customer = one(shaped(cur.fetchall(), "customer", principal), "customer", customer_id)
    customer["vehicles"] = _vehicles_of(principal, customer_id)
    return customer


@requires("customer:list", risk="read")
@transactional
def find_customers(principal: Principal, query: str = "", limit: int = DEFAULT_LIMIT, cursor: str | None = None) -> Page:
    """Customers by name, a page at a time — every one, or those whose name, phone or a
    vehicle registration contains ``query``."""
    clause, params = visible(principal, "customer")
    like = f"%{query.strip()}%"
    return paged(principal, "customer",
                 f"SELECT {_CUSTOMER}{{keys}} FROM customers WHERE {clause} AND (name ILIKE %s "  # nosec B608
                 "OR phone ILIKE %s OR id IN (SELECT customer_id FROM vehicles "
                 "WHERE registration ILIKE %s))", [*params, like, like, like], BY_NAME, limit, cursor)


@requires("customer:update", risk="write", entity="customer_id", audit_fields=("id",))
@transactional
def update_customer_contact(principal: Principal, customer_id: str, phone: str | None = None,
                            email: str | None = None, address: str | None = None) -> dict[str, Any]:
    """Change how a customer is reached; fields left out stay as they are."""
    clause, params = visible(principal, "customer")
    with connection().cursor() as cur:
        cur.execute(
            f"UPDATE customers SET phone = COALESCE(%s, phone), email = COALESCE(%s, email), "  # nosec B608
            f"address = COALESCE(%s, address) WHERE id = %s AND {clause} RETURNING {_CUSTOMER}",
            [phone, email, address, uuid_or_missing(customer_id, "customer"), *params])
        return one(shaped(cur.fetchall(), "customer", principal), "customer", customer_id)


@requires("vehicle:create", risk="write", entity_from_result="id", audit_fields=("id", "registration"))
@transactional
def add_vehicle(principal: Principal, customer_id: str, registration: str,
                make: str, model: str) -> dict[str, Any]:
    """Add a vehicle to a customer, by its registration, make and model."""
    owner = _visible_customer(principal, customer_id)
    with connection().cursor() as cur:
        cur.execute("SELECT 1 FROM vehicles WHERE tenant_id = %s AND registration = %s",
                    (tenant_of(principal), registration.strip().upper()))
        if cur.fetchone() is not None:
            raise Conflict(f"a vehicle registered {registration.strip().upper()} already exists")
        cur.execute(f"INSERT INTO vehicles (id, tenant_id, garage, customer_id, registration, "  # nosec B608
                    f"make, model) VALUES (%s, %s, %s, %s, %s, %s, %s) RETURNING {_VEHICLE}",
                    (uuid.uuid4(), tenant_of(principal), owner["garage"], owner["id"],
                     registration.strip().upper(), make.strip(), model.strip()))
        return shaped(cur.fetchall(), "vehicle", principal)[0]


@requires("vehicle:read", risk="read", entity="vehicle_id")
@transactional
def get_vehicle(principal: Principal, vehicle_id: str) -> dict[str, Any]:
    """One vehicle, with its service history (its jobs, newest first)."""
    clause, params = visible(principal, "vehicle")
    with connection().cursor() as cur:
        cur.execute(f"SELECT {_VEHICLE} FROM vehicles WHERE id = %s AND {clause}",  # nosec B608
                    [uuid_or_missing(vehicle_id, "vehicle"), *params])
        vehicle = one(shaped(cur.fetchall(), "vehicle", principal), "vehicle", vehicle_id)
        jobs, job_params = visible(principal, "job")
        cur.execute(f"SELECT id, status, complaint, opened_at, closed_at FROM jobs "  # nosec B608
                    f"WHERE vehicle_id = %s AND {jobs} ORDER BY opened_at DESC",
                    [vehicle["id"], *job_params])
        vehicle["history"] = shaped(cur.fetchall(), "job", principal)
    return vehicle


@requires("vehicle:update", risk="write", entity="vehicle_id", audit_fields=("id",))
@transactional
def record_service_due(principal: Principal, vehicle_id: str, mileage_km: int | None = None,
                       next_service_on: str | None = None,
                       next_service_km: int | None = None) -> dict[str, Any]:
    """Record a vehicle's mileage and when its next service is due (date and/or km)."""
    clause, params = visible(principal, "vehicle")
    with connection().cursor() as cur:
        cur.execute(
            f"UPDATE vehicles SET mileage_km = COALESCE(%s, mileage_km), "  # nosec B608
            f"next_service_on = COALESCE(%s, next_service_on), "
            f"next_service_km = COALESCE(%s, next_service_km) "
            f"WHERE id = %s AND {clause} RETURNING {_VEHICLE}",
            [mileage_km, None if next_service_on is None else garage_day.parse_day(
                next_service_on, "next_service_on"), next_service_km,
             uuid_or_missing(vehicle_id, "vehicle"), *params])
        return one(shaped(cur.fetchall(), "vehicle", principal), "vehicle", vehicle_id)


def _visible_customer(principal: Principal, customer_id: str) -> dict[str, Any]:
    clause, params = visible(principal, "customer")
    with connection().cursor() as cur:
        cur.execute(f"SELECT id, garage FROM customers WHERE id = %s AND {clause}",  # nosec B608
                    [uuid_or_missing(customer_id, "customer"), *params])
        return one(list(cur.fetchall()), "customer", customer_id)


def _vehicles_of(principal: Principal, customer_id: str) -> list[dict[str, Any]]:
    clause, params = visible(principal, "vehicle")
    with connection().cursor() as cur:
        cur.execute(f"SELECT {_VEHICLE} FROM vehicles WHERE customer_id = %s AND {clause} "  # nosec B608
                    "ORDER BY registration", [uuid_or_missing(customer_id, "customer"), *params])
        return shaped(cur.fetchall(), "vehicle", principal)
