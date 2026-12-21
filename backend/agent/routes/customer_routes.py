"""Customers, vehicles and bookings over HTTP — the screens' way in.

DERIVED FROM AGENT.md §5 (Customers & vehicles, Bookings) and §8 (Interfaces).
Thin adapters: each handler parses the request and calls the one service function
that holds the rule and the permission (``agent/services/workshop``). Refusals and
not-found come back through the shared handlers in ``routes/errors.py``.
"""

from __future__ import annotations

from typing import Any

from fastapi import APIRouter, Depends
from pydantic import BaseModel, Field

from agent.authz import Principal
from agent.paging import PageRequest
from agent.routes._paging import page_params
from agent.routes.identity import get_principal
from agent.services import workshop as w

router = APIRouter()


class NewCustomer(BaseModel):
    name: str = Field(min_length=1, max_length=200)
    phone: str | None = None
    email: str | None = None
    garage: str | None = None


class Contact(BaseModel):
    phone: str | None = None
    email: str | None = None
    address: str | None = None


class NewVehicle(BaseModel):
    registration: str = Field(min_length=1, max_length=20)
    make: str = Field(min_length=1, max_length=60)
    model: str = Field(min_length=1, max_length=60)


class ServiceDue(BaseModel):
    mileage_km: int | None = None
    next_service_on: str | None = None
    next_service_km: int | None = None


class NewBooking(BaseModel):
    vehicle_id: str
    due_at: str
    complaint: str = ""


@router.get("/api/customers")
def find_customers(q: str = "", page: PageRequest = Depends(page_params),  # noqa: B008
    principal: Principal = Depends(get_principal)) -> dict[str, Any]:  # noqa: B008
    """Customers by name, a page at a time; ``q`` narrows them by name, phone or plate."""
    return w.find_customers(principal, q, limit=page.limit, cursor=page.cursor)


@router.post("/api/customers", status_code=201)
def create_customer(body: NewCustomer, principal: Principal = Depends(get_principal)) -> dict[str, Any]:  # noqa: B008
    return w.create_customer(principal, body.name, phone=body.phone, email=body.email,
                             garage=body.garage)


@router.get("/api/customers/{customer_id}")
def get_customer(customer_id: str, principal: Principal = Depends(get_principal)) -> dict[str, Any]:  # noqa: B008
    return w.get_customer(principal, customer_id)


@router.patch("/api/customers/{customer_id}")
def update_contact(customer_id: str, body: Contact, principal: Principal = Depends(get_principal)) -> dict[str, Any]:  # noqa: B008
    return w.update_customer_contact(principal, customer_id, phone=body.phone,
                                     email=body.email, address=body.address)


@router.post("/api/customers/{customer_id}/vehicles", status_code=201)
def add_vehicle(customer_id: str, body: NewVehicle, principal: Principal = Depends(get_principal)) -> dict[str, Any]:  # noqa: B008
    return w.add_vehicle(principal, customer_id, body.registration, body.make, body.model)


@router.get("/api/vehicles/{vehicle_id}")
def get_vehicle(vehicle_id: str, principal: Principal = Depends(get_principal)) -> dict[str, Any]:  # noqa: B008
    """A vehicle with its service history."""
    return w.get_vehicle(principal, vehicle_id)


@router.patch("/api/vehicles/{vehicle_id}/service")
def record_service_due(vehicle_id: str, body: ServiceDue, principal: Principal = Depends(get_principal)) -> dict[str, Any]:  # noqa: B008
    return w.record_service_due(principal, vehicle_id, mileage_km=body.mileage_km,
                                next_service_on=body.next_service_on,
                                next_service_km=body.next_service_km)


@router.get("/api/bookings")
def list_bookings(day: str | None = None, page: PageRequest = Depends(page_params),  # noqa: B008
    principal: Principal = Depends(get_principal)) -> dict[str, Any]:  # noqa: B008
    return w.list_bookings(principal, day, limit=page.limit, cursor=page.cursor)


@router.post("/api/bookings", status_code=201)
def create_booking(body: NewBooking, principal: Principal = Depends(get_principal)) -> dict[str, Any]:  # noqa: B008
    return w.create_booking(principal, body.vehicle_id, body.due_at, body.complaint)
