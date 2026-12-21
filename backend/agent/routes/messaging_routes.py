"""Customer messages over HTTP — the outbox, sending, and the inbound SMS stub.

DERIVED FROM AGENT.md §5 (Customer contact, Inbound SMS), §8 (the email/SMS outbox
with a tester's "customer replied" action) and §11 (SMS is a stub). Thin adapters
over ``agent/services/messaging``, which delivers, refuses an exact repeat and
records every message.
"""

from __future__ import annotations

from typing import Any

from fastapi import APIRouter, Depends
from pydantic import BaseModel, Field

from agent.authz import Principal
from agent.paging import PageRequest
from agent.routes._paging import page_params
from agent.routes.identity import get_principal
from agent.services import messaging as m

router = APIRouter()


class NewEmail(BaseModel):
    subject: str = Field(min_length=1, max_length=200)
    body: str = Field(min_length=1)
    job_id: str | None = None


class NewSms(BaseModel):
    body: str = Field(min_length=1, max_length=640)
    job_id: str | None = None
    estimate_id: str | None = None


class InboundSms(BaseModel):
    phone: str = Field(min_length=1, max_length=40)
    body: str = Field(min_length=1, max_length=640)


@router.get("/api/messages")
def list_messages(customer_id: str | None = None, job_id: str | None = None,
                  estimate_id: str | None = None, page: PageRequest = Depends(page_params),  # noqa: B008
    principal: Principal = Depends(get_principal)) -> dict[str, Any]:  # noqa: B008
    """Messages sent to and received from customers."""
    return m.list_customer_messages(principal, customer_id=customer_id, job_id=job_id,
                                    estimate_id=estimate_id, limit=page.limit, cursor=page.cursor)


@router.post("/api/customers/{customer_id}/email", status_code=201)
def email_customer(customer_id: str, body: NewEmail, principal: Principal = Depends(get_principal)) -> dict[str, Any]:  # noqa: B008
    return m.email_customer(principal, customer_id, body.subject, body.body, job_id=body.job_id)


@router.post("/api/customers/{customer_id}/sms", status_code=201)
def sms_customer(customer_id: str, body: NewSms, principal: Principal = Depends(get_principal)) -> dict[str, Any]:  # noqa: B008
    return m.sms_customer(principal, customer_id, body.body, job_id=body.job_id,
                          estimate_id=body.estimate_id)


@router.post("/api/jobs/{job_id}/notify-ready", status_code=201)
def notify_car_ready(job_id: str, principal: Principal = Depends(get_principal)) -> dict[str, Any]:  # noqa: B008
    """Tell the customer their car is ready."""
    return m.notify_car_ready(principal, job_id)


@router.post("/api/sms/inbound", status_code=201)
def receive_sms(body: InboundSms, principal: Principal = Depends(get_principal)) -> dict[str, Any]:  # noqa: B008
    """The SMS stub's way in: a customer's reply, entered by a tester ("customer replied")."""
    return m.receive_sms(principal, body.phone, body.body)


@router.post("/api/messages/{message_id}/classify")
def classify_reply(message_id: str, principal: Principal = Depends(get_principal)) -> dict[str, Any]:  # noqa: B008
    """Read a customer's reply as yes, no or unclear."""
    return m.classify_reply(principal, message_id)
