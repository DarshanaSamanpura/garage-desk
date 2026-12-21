"""Supplier bills from the app — upload, read, record, list and pay.

DERIVED FROM AGENT.md §5 → Supplier bills & payables. Thin adapters over
``agent/services/payables``: the capabilities check who may act and which garage
a bill lands in, record a bill only from what was read and only when it
reconciles, and never pay more than is outstanding. An upload's event wakes the
garage's Parts agent, which reads and records the bill.

An uploaded file is a *document* (``/api/bill-documents/{id}``); once recorded it
becomes a *bill* (``/api/supplier-bills/{id}``) that can be paid.
"""

from __future__ import annotations

import base64
from typing import Any

from fastapi import APIRouter, Depends, Response
from pydantic import BaseModel, Field

from agent.authz import Principal
from agent.paging import PageRequest
from agent.routes._paging import page_params
from agent.routes.identity import get_principal
from agent.services.payables import (
    EnteredBill as Entered,
)
from agent.services.payables import (
    enter_bill,
    list_bills,
    list_documents,
    pay_supplier,
    read_bill,
    record_bill,
    upload_bill,
    view_document,
)

router = APIRouter()


class BillUpload(BaseModel):
    filename: str = Field(min_length=1, max_length=200)
    content_type: str = Field(min_length=1, max_length=100)
    content_base64: str = Field(min_length=1)
    garage: str | None = None


class Record(BaseModel):
    purchase_order_id: str


class BillLine(BaseModel):
    description: str = Field(min_length=1, max_length=300)
    quantity: float | None = None
    amount: float


class EnteredBill(BaseModel):
    purchase_order_id: str
    bill_number: str = Field(min_length=1, max_length=60)
    bill_date: str | None = None
    lines: list[BillLine] = Field(min_length=1, max_length=100)
    total: float
    document_id: str | None = None


class SupplierPayment(BaseModel):
    amount: float
    method: str


@router.post("/api/supplier-bills", status_code=201)
def upload(body: BillUpload, principal: Principal = Depends(get_principal)) -> dict[str, Any]:  # noqa: B008
    """Upload a supplier's bill: a PDF, PNG or JPEG, base64-encoded, 10 MB at most."""
    return upload_bill(principal, body.filename, body.content_type, body.content_base64,
                       body.garage)


@router.get("/api/supplier-bills")
def list_supplier_bills(unpaid_only: bool = True, page: PageRequest = Depends(page_params),  # noqa: B008
    principal: Principal = Depends(get_principal)) -> dict[str, Any]:  # noqa: B008
    return list_bills(principal, unpaid_only=unpaid_only, limit=page.limit, cursor=page.cursor)


@router.post("/api/bill-documents/{document_id}/read")
def read_document(document_id: str, principal: Principal = Depends(get_principal)) -> dict[str, Any]:  # noqa: B008
    """Read an uploaded bill with the vision model."""
    return read_bill(principal, document_id)


@router.post("/api/bill-documents/{document_id}/record", status_code=201)
def record(document_id: str, body: Record, principal: Principal = Depends(get_principal)) -> dict[str, Any]:  # noqa: B008
    """Record a read bill against its purchase order — refused, with every reason, unless it reconciles."""
    return record_bill(principal, document_id, body.purchase_order_id)


@router.post("/api/supplier-bills/entered", status_code=201)
def enter(body: EnteredBill, principal: Principal = Depends(get_principal)) -> dict[str, Any]:  # noqa: B008
    """Record a bill from the figures a person entered or confirmed — refused, with every reason, unless it reconciles."""
    return enter_bill(principal, body.purchase_order_id, Entered(
        body.bill_number, body.total, [line.model_dump() for line in body.lines], body.bill_date,
        body.document_id))


@router.post("/api/supplier-bills/{bill_id}/payments", status_code=201)
def pay(bill_id: str, body: SupplierPayment, principal: Principal = Depends(get_principal)) -> dict[str, Any]:  # noqa: B008
    return pay_supplier(principal, bill_id, body.amount, body.method)


@router.get("/api/bill-documents")
def waiting_documents(page: PageRequest = Depends(page_params),  # noqa: B008
    principal: Principal = Depends(get_principal)) -> dict[str, Any]:  # noqa: B008
    """Uploaded bills not yet recorded, with what was read from them."""
    return list_documents(principal, limit=page.limit, cursor=page.cursor)


@router.get("/api/bill-documents/{document_id}/file")
def document_file(document_id: str, principal: Principal = Depends(get_principal)) -> Response:  # noqa: B008
    """The uploaded bill itself, to review beside what was read from it."""
    doc = view_document(principal, document_id)
    return Response(base64.b64decode(doc["content_base64"]), media_type=doc["content_type"],
                    headers={"Content-Disposition": f'inline; filename="{doc["filename"]}"'})
