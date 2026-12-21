"""Money over HTTP — invoices, payments, corrections, reminders and the cash-up.

DERIVED FROM AGENT.md §5 (Invoices & payments, Corrections, Cash-up, Customer
contact) and §8 (Interfaces). Thin adapters over ``agent/services/accounts``,
which holds every rule (an invoice is immutable once issued; a payment is never
more than is owed; a closed day is final) and every permission.
"""

from __future__ import annotations

from typing import Any

from fastapi import APIRouter, Depends
from pydantic import BaseModel, Field

from agent.authz import Principal
from agent.paging import PageRequest
from agent.routes._paging import page_params
from agent.routes.identity import get_principal
from agent.services import accounts as a

router = APIRouter()


class Payment(BaseModel):
    amount: float
    method: str


class CreditNote(BaseModel):
    amount: float
    reason: str = Field(min_length=1)


class Refund(BaseModel):
    amount: float
    method: str
    reason: str = Field(min_length=1)


class WriteOff(BaseModel):
    reason: str = Field(min_length=1)


class DueDate(BaseModel):
    due_on: str
    reason: str = Field(min_length=1)


class CloseDay(BaseModel):
    day: str
    counted_cash: float | None = None
    notes: dict[str, int] | None = None
    reason: str | None = None
    garage: str | None = None


@router.get("/api/invoices")
def list_invoices(which: str = "open", page: PageRequest = Depends(page_params),  # noqa: B008
    principal: Principal = Depends(get_principal)) -> dict[str, Any]:  # noqa: B008
    return a.list_invoices(principal, which, limit=page.limit, cursor=page.cursor)


@router.post("/api/jobs/{job_id}/invoice", status_code=201)
def issue_invoice(job_id: str, principal: Principal = Depends(get_principal)) -> dict[str, Any]:  # noqa: B008
    """Issue the invoice from the completed job's estimates. It can't be changed afterwards."""
    return a.issue_invoice(principal, job_id)


@router.get("/api/invoices/{invoice_id}")
def get_invoice(invoice_id: str, principal: Principal = Depends(get_principal)) -> dict[str, Any]:  # noqa: B008
    return a.get_invoice(principal, invoice_id)


@router.put("/api/invoices/{invoice_id}/due")
def set_due_date(invoice_id: str, body: DueDate, principal: Principal = Depends(get_principal)) -> dict[str, Any]:  # noqa: B008
    """Change when the invoice falls due, with the reason. Nothing else about it changes."""
    return a.set_due_date(principal, invoice_id, body.due_on, body.reason)


@router.post("/api/invoices/{invoice_id}/payments", status_code=201)
def take_payment(invoice_id: str, body: Payment, principal: Principal = Depends(get_principal)) -> dict[str, Any]:  # noqa: B008
    return a.take_payment(principal, invoice_id, body.amount, body.method)


@router.post("/api/invoices/{invoice_id}/credit-notes", status_code=201)
def issue_credit_note(invoice_id: str, body: CreditNote, principal: Principal = Depends(get_principal)) -> dict[str, Any]:  # noqa: B008
    return a.issue_credit_note(principal, invoice_id, body.amount, body.reason)


@router.post("/api/invoices/{invoice_id}/refunds", status_code=201)
def issue_refund(invoice_id: str, body: Refund, principal: Principal = Depends(get_principal)) -> dict[str, Any]:  # noqa: B008
    return a.issue_refund(principal, invoice_id, body.amount, body.method, body.reason)


@router.post("/api/invoices/{invoice_id}/write-off")
def write_off_debt(invoice_id: str, body: WriteOff, principal: Principal = Depends(get_principal)) -> dict[str, Any]:  # noqa: B008
    return a.write_off_debt(principal, invoice_id, body.reason)


@router.post("/api/invoices/{invoice_id}/reminder", status_code=201)
def send_reminder(invoice_id: str, principal: Principal = Depends(get_principal)) -> dict[str, Any]:  # noqa: B008
    return a.send_reminder(principal, invoice_id)


@router.post("/api/customers/{customer_id}/statement", status_code=201)
def send_statement(customer_id: str, principal: Principal = Depends(get_principal)) -> dict[str, Any]:  # noqa: B008
    return a.send_statement(principal, customer_id)


@router.get("/api/cashups")
def list_cashups(since: str | None = None, page: PageRequest = Depends(page_params),  # noqa: B008
    principal: Principal = Depends(get_principal)) -> dict[str, Any]:  # noqa: B008
    return a.list_cashups(principal, since, limit=page.limit, cursor=page.cursor)


@router.get("/api/cashups/preview")
def preview_cashup(day: str, garage: str | None = None, principal: Principal = Depends(get_principal)) -> dict[str, Any]:  # noqa: B008
    """A day's takings so far and the cash the drawer should hold, before closing it."""
    return a.preview_day(principal, day, garage)


@router.post("/api/cashups", status_code=201)
def close_day(body: CloseDay, principal: Principal = Depends(get_principal)) -> dict[str, Any]:  # noqa: B008
    """Close a garage's day: the cash counted (a total, or notes and coins) and, for any
    difference, the reason. It's final."""
    count = a.CashCount(cash=body.counted_cash, notes=body.notes, reason=body.reason)
    return a.close_day(principal, body.day, count, garage=body.garage)
