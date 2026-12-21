"""Garage Desk's own endpoints — the person's company, its garages, and email
verification for invited staff.

DERIVED FROM AGENT.md §8 and §10 → Roles and groups (Tenancy: multi; an emailed
link). Thin adapters over ``agent/company.py`` and ``agent/email_verification.py``,
which are not capabilities: they serve the person themselves (CRADLE-DECISIONS.md #53).
Defining a garage is one (``garage:define``, Decision 86).
"""

from __future__ import annotations

from typing import Any

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field

from agent import company, email_verification
from agent.authz import Principal
from agent.routes.identity import get_principal
from agent.services.messaging._mail import DeliveryFailed
from agent.services.workshop import define_garage

router = APIRouter()


class Garage(BaseModel):
    name: str = Field(min_length=1, max_length=80)


@router.put("/api/garages/{garage}")
def put_garage(garage: str, body: Garage, principal: Principal = Depends(get_principal)) -> dict[str, Any]:  # noqa: B008
    """Add a garage to my company, or rename it."""
    return define_garage(principal, garage, body.name)


@router.get("/api/me/company")
def my_company(principal: Principal = Depends(get_principal)) -> dict[str, Any]:  # noqa: B008
    """My company and its garages, by name."""
    return company.company_of(principal.tenant_id)


@router.post("/api/me/verify-email")
def send_verification(principal: Principal = Depends(get_principal)) -> dict[str, Any]:  # noqa: B008
    """Email me a link to confirm my address."""
    try:
        return email_verification.send_link(principal.id)
    except DeliveryFailed as err:
        raise HTTPException(status_code=503, detail=str(err)) from None


class VerificationBody(BaseModel):
    token: str = Field(min_length=1, max_length=200)


@router.post("/api/verify-email")
def confirm_verification(body: VerificationBody) -> dict[str, Any]:
    """Confirm an address with the token from the emailed link. The link opens the app's
    ``/verify-email`` page, which posts the token here — a POST, so a mail scanner that
    prefetches the link cannot use it up. Public: the person may not be signed in. Sign in
    again to join the company that invited you."""
    try:
        return email_verification.confirm(body.token)
    except email_verification.VerificationError as err:
        raise HTTPException(status_code=400, detail=str(err)) from None
