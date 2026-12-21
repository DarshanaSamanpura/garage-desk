"""Jobs and their estimates over HTTP — the job board and the job card.

DERIVED FROM AGENT.md §5 (Bookings & jobs, Estimates) and §8 (Interfaces). Thin
adapters over ``agent/services/workshop``: the service holds every rule (a job
closes only once its invoice is settled; extra work needs the customer's yes) and
every permission; a handler only parses and calls.
"""

from __future__ import annotations

import base64
from typing import Any

from fastapi import APIRouter, Depends
from fastapi.responses import Response
from pydantic import BaseModel, Field

from agent.authz import Principal
from agent.paging import PageRequest
from agent.routes._paging import page_params
from agent.routes.identity import get_principal
from agent.services import workshop as w

router = APIRouter()


class CheckIn(BaseModel):
    vehicle_id: str
    complaint: str = ""
    mileage_in_km: int | None = None
    booking_id: str | None = None


class Draft(BaseModel):
    notes: str = Field(min_length=1)


class Promise(BaseModel):
    promised_at: str = Field(min_length=1, max_length=40)


class Assign(BaseModel):
    mechanic: str = Field(min_length=1, max_length=120)


class Work(BaseModel):
    description: str = Field(min_length=1)
    kind: str = "labour"
    estimate_id: str | None = None


class NewEstimate(BaseModel):
    description: str = Field(min_length=1)
    amount: float
    labour: list[str] = Field(default_factory=list, max_length=50)
    #: The Screen Assistant's fill this save used, if any (Decision 107).
    fill_id: str | None = Field(default=None, max_length=64)


class Finding(BaseModel):
    description: str = Field(min_length=1)


class Photo(BaseModel):
    content_type: str
    content_base64: str = Field(min_length=1)


class Price(BaseModel):
    amount: float
    labour: list[str] = Field(default_factory=list, max_length=50)
    #: The Screen Assistant's fill this save used, if any (Decision 107).
    fill_id: str | None = Field(default=None, max_length=64)


class PlannedLabour(BaseModel):
    codes: list[str] = Field(max_length=50)


class Discount(BaseModel):
    percent: float


class Decision(BaseModel):
    approved: bool
    source: str = "advisor"


@router.get("/api/jobs")
def list_jobs(status: str | None = None, page: PageRequest = Depends(page_params),  # noqa: B008
    principal: Principal = Depends(get_principal)) -> dict[str, Any]:  # noqa: B008
    return w.list_jobs(principal, status, limit=page.limit, cursor=page.cursor)


@router.post("/api/jobs", status_code=201)
def check_in(body: CheckIn, principal: Principal = Depends(get_principal)) -> dict[str, Any]:  # noqa: B008
    """Check a vehicle in: the job card opens."""
    return w.check_in(principal, body.vehicle_id, body.complaint,
                      mileage_in_km=body.mileage_in_km, booking_id=body.booking_id)


@router.get("/api/jobs/{job_id}")
def get_job(job_id: str, principal: Principal = Depends(get_principal)) -> dict[str, Any]:  # noqa: B008
    return w.get_job(principal, job_id)


@router.put("/api/jobs/{job_id}/draft")
def draft_job_card(job_id: str, body: Draft, principal: Principal = Depends(get_principal)) -> dict[str, Any]:  # noqa: B008
    return w.draft_job_card(principal, job_id, body.notes)


@router.put("/api/jobs/{job_id}/planned-labour")
def plan_labour(job_id: str, body: PlannedLabour, principal: Principal = Depends(get_principal)) -> dict[str, Any]:  # noqa: B008
    """The job's planned labour, by code from the standard labour list; replaces what was planned."""
    return w.plan_labour(principal, job_id, body.codes)


@router.put("/api/jobs/{job_id}/promise")
def promise_job(job_id: str, body: Promise, principal: Principal = Depends(get_principal)) -> dict[str, Any]:  # noqa: B008
    """Set or change when the customer was told the car would be ready."""
    return w.promise_job(principal, job_id, body.promised_at)


@router.put("/api/jobs/{job_id}/mechanic")
def assign_job(job_id: str, body: Assign, principal: Principal = Depends(get_principal)) -> dict[str, Any]:  # noqa: B008
    return w.assign_job(principal, job_id, body.mechanic)


@router.post("/api/jobs/{job_id}/work", status_code=201)
def record_work(job_id: str, body: Work, principal: Principal = Depends(get_principal)) -> dict[str, Any]:  # noqa: B008
    return w.record_work(principal, job_id, body.description, kind=body.kind,
                         estimate_id=body.estimate_id)


@router.post("/api/jobs/{job_id}/complete")
def complete_job(job_id: str, principal: Principal = Depends(get_principal)) -> dict[str, Any]:  # noqa: B008
    return w.complete_job(principal, job_id)


@router.post("/api/jobs/{job_id}/close")
def close_job(job_id: str, principal: Principal = Depends(get_principal)) -> dict[str, Any]:  # noqa: B008
    return w.close_job(principal, job_id)


@router.post("/api/jobs/{job_id}/clock-on", status_code=201)
def clock_on(job_id: str, principal: Principal = Depends(get_principal)) -> dict[str, Any]:  # noqa: B008
    """Start your timer on a job — one job at a time."""
    return w.clock_on(principal, job_id)


@router.post("/api/jobs/{job_id}/clock-off")
def clock_off(job_id: str, principal: Principal = Depends(get_principal)) -> dict[str, Any]:  # noqa: B008
    return w.clock_off(principal, job_id)


@router.get("/api/jobs/{job_id}/estimates")
def list_estimates(job_id: str, principal: Principal = Depends(get_principal)) -> list[dict[str, Any]]:  # noqa: B008
    return w.list_estimates(principal, job_id)


@router.post("/api/jobs/{job_id}/estimates", status_code=201)
def create_estimate(job_id: str, body: NewEstimate, principal: Principal = Depends(get_principal)) -> dict[str, Any]:  # noqa: B008
    """Price the job as booked — the initial estimate."""
    return w.create_estimate(principal, job_id, body.description, body.amount, body.labour,
                             body.fill_id)


@router.post("/api/jobs/{job_id}/findings", status_code=201)
def raise_supplementary(job_id: str, body: Finding, principal: Principal = Depends(get_principal)) -> dict[str, Any]:  # noqa: B008
    """Extra work found: a supplementary estimate with no price yet."""
    return w.raise_supplementary(principal, job_id, body.description)


@router.get("/api/estimates/{estimate_id}")
def get_estimate(estimate_id: str, principal: Principal = Depends(get_principal)) -> dict[str, Any]:  # noqa: B008
    return w.get_estimate(principal, estimate_id)


@router.put("/api/estimates/{estimate_id}/price")
def price_estimate(estimate_id: str, body: Price, principal: Principal = Depends(get_principal)) -> dict[str, Any]:  # noqa: B008
    return w.price_estimate(principal, estimate_id, body.amount, body.labour, body.fill_id)


@router.put("/api/estimates/{estimate_id}/discount")
def apply_discount(estimate_id: str, body: Discount, principal: Principal = Depends(get_principal)) -> dict[str, Any]:  # noqa: B008
    """Up to 10%."""
    return w.apply_discount(principal, estimate_id, body.percent)


@router.put("/api/estimates/{estimate_id}/large-discount")
def apply_large_discount(estimate_id: str, body: Discount,
                         principal: Principal = Depends(get_principal)) -> dict[str, Any]:  # noqa: B008
    """Any percentage — Garage Managers and the Owner."""
    return w.apply_large_discount(principal, estimate_id, body.percent)


@router.post("/api/estimates/{estimate_id}/decision")
def record_customer_decision(estimate_id: str, body: Decision,
                             principal: Principal = Depends(get_principal)) -> dict[str, Any]:  # noqa: B008
    """The customer's yes or no, recorded by the advisor after a call or at the counter."""
    return w.record_customer_decision(principal, estimate_id, body.approved, body.source)


@router.post("/api/estimates/{estimate_id}/photos", status_code=201)
def attach_photo(estimate_id: str, body: Photo, principal: Principal = Depends(get_principal)) -> dict[str, Any]:  # noqa: B008
    """A photo of what was found: JPEG or PNG, base64, 5 MB at most, five per estimate."""
    return w.attach_photo(principal, estimate_id, body.content_type, body.content_base64)


@router.get("/api/photos/{photo_id}")
def view_photo(photo_id: str, principal: Principal = Depends(get_principal)) -> Response:  # noqa: B008
    photo = w.view_photo(principal, photo_id)
    return Response(base64.b64decode(photo["content_base64"]), media_type=photo["content_type"])
