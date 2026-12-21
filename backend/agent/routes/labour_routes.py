"""The standard labour list and each garage's labour rate over HTTP.

DERIVED FROM AGENT.md §5 (Labour list) and Decision 97. Thin adapters over
``agent/services/workshop/labour.py``, which holds every rule and permission.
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


class Operation(BaseModel):
    name: str = Field(min_length=1, max_length=120)
    hours: float
    retired: bool = False


class Rate(BaseModel):
    rate: float


@router.get("/api/labour")
def list_labour(q: str = "", include_retired: bool = False, page: PageRequest = Depends(page_params),  # noqa: B008
                principal: Principal = Depends(get_principal)) -> dict[str, Any]:  # noqa: B008
    """The standard labour list, by code; ``q`` narrows it by code or name."""
    return w.list_labour(principal, q, include_retired, limit=page.limit, cursor=page.cursor)


@router.put("/api/labour/{code}")
def save_labour_operation(code: str, body: Operation,
                          principal: Principal = Depends(get_principal)) -> dict[str, Any]:  # noqa: B008
    """Add an operation, or change one: its name, standard hours, or whether it is retired."""
    return w.save_labour_operation(principal, code, body.name, body.hours, body.retired)


@router.get("/api/labour-rates")
def list_labour_rates(page: PageRequest = Depends(page_params),  # noqa: B008
                      principal: Principal = Depends(get_principal)) -> dict[str, Any]:  # noqa: B008
    """Each garage's hourly labour rate."""
    return w.list_labour_rates(principal, limit=page.limit, cursor=page.cursor)


@router.put("/api/labour-rates/{garage}")
def set_labour_rate(garage: str, body: Rate, principal: Principal = Depends(get_principal)) -> dict[str, Any]:  # noqa: B008
    """Set a garage's hourly labour rate."""
    return w.set_labour_rate(principal, garage, body.rate)
