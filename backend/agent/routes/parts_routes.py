"""Parts over HTTP — suppliers, stock, part requests and purchase orders.

DERIVED FROM AGENT.md §5 (Parts & stock) and §8 (Interfaces). Thin adapters over
``agent/services/parts``, which holds every rule (a PO is for one garage's stock;
sending emails the supplier and is sent once) and every permission.
"""

from __future__ import annotations

from typing import Any

from fastapi import APIRouter, Depends
from pydantic import BaseModel, Field

from agent.authz import Principal
from agent.paging import PageRequest
from agent.routes._paging import page_params
from agent.routes.identity import get_principal
from agent.services import parts as p

router = APIRouter()


class NewSupplier(BaseModel):
    name: str = Field(min_length=1, max_length=200)
    email: str | None = None
    terms: str = ""


class NewStockItem(BaseModel):
    part_no: str = Field(min_length=1, max_length=40)
    name: str = Field(min_length=1, max_length=200)
    cost_price: float
    sell_price: float
    garage: str | None = None


class Reorder(BaseModel):
    reorder_level: float
    preferred_supplier_id: str | None = None


class PartsWanted(BaseModel):
    stock_item_id: str
    quantity: float = 1


class PoLine(BaseModel):
    stock_item_id: str
    quantity: float
    part_request_id: str | None = None


class NewPurchaseOrder(BaseModel):
    supplier_id: str
    lines: list[PoLine] = Field(min_length=1)


@router.get("/api/suppliers")
def list_suppliers(page: PageRequest = Depends(page_params),  # noqa: B008
    principal: Principal = Depends(get_principal)) -> dict[str, Any]:  # noqa: B008
    return p.list_suppliers(principal, limit=page.limit, cursor=page.cursor)


@router.post("/api/suppliers", status_code=201)
def add_supplier(body: NewSupplier, principal: Principal = Depends(get_principal)) -> dict[str, Any]:  # noqa: B008
    return p.add_supplier(principal, body.name, email=body.email, terms=body.terms)


@router.get("/api/stock")
def list_stock(q: str = "", low_only: bool = False, page: PageRequest = Depends(page_params),  # noqa: B008
    principal: Principal = Depends(get_principal)) -> dict[str, Any]:  # noqa: B008
    return p.list_stock(principal, q, low_only=low_only, limit=page.limit, cursor=page.cursor)


@router.post("/api/stock", status_code=201)
def add_stock_item(body: NewStockItem, principal: Principal = Depends(get_principal)) -> dict[str, Any]:  # noqa: B008
    return p.add_stock_item(principal, p.StockItemSpec(**body.model_dump()))


@router.put("/api/stock/{stock_item_id}/reorder")
def set_reorder_level(stock_item_id: str, body: Reorder, principal: Principal = Depends(get_principal)) -> dict[str, Any]:  # noqa: B008
    return p.set_reorder_level(principal, stock_item_id, body.reorder_level,
                               preferred_supplier_id=body.preferred_supplier_id)


@router.get("/api/part-requests")
def list_part_requests(status: str = "requested", job_id: str | None = None,
                       page: PageRequest = Depends(page_params),  # noqa: B008
    principal: Principal = Depends(get_principal)) -> dict[str, Any]:  # noqa: B008
    return p.list_part_requests(principal, status=status, job_id=job_id, limit=page.limit, cursor=page.cursor)


@router.post("/api/jobs/{job_id}/parts", status_code=201)
def request_parts(job_id: str, body: PartsWanted, principal: Principal = Depends(get_principal)) -> dict[str, Any]:  # noqa: B008
    return p.request_parts(principal, job_id, body.stock_item_id, quantity=body.quantity)


@router.post("/api/part-requests/{part_request_id}/reserve")
def reserve_part(part_request_id: str, principal: Principal = Depends(get_principal)) -> dict[str, Any]:  # noqa: B008
    return p.reserve_part(principal, part_request_id)


@router.get("/api/purchase-orders")
def list_purchase_orders(status: str | None = None, page: PageRequest = Depends(page_params),  # noqa: B008
    principal: Principal = Depends(get_principal)) -> dict[str, Any]:  # noqa: B008
    return p.list_purchase_orders(principal, status, limit=page.limit, cursor=page.cursor)


@router.post("/api/purchase-orders", status_code=201)
def draft_purchase_order(body: NewPurchaseOrder, principal: Principal = Depends(get_principal)) -> dict[str, Any]:  # noqa: B008
    return p.draft_purchase_order(principal, body.supplier_id,
                                  [line.model_dump() for line in body.lines])


@router.get("/api/purchase-orders/{purchase_order_id}")
def get_purchase_order(purchase_order_id: str, principal: Principal = Depends(get_principal)) -> dict[str, Any]:  # noqa: B008
    return p.get_purchase_order(principal, purchase_order_id)


@router.post("/api/purchase-orders/{purchase_order_id}/send")
def send_purchase_order(purchase_order_id: str, principal: Principal = Depends(get_principal)) -> dict[str, Any]:  # noqa: B008
    """Email the PO to its supplier."""
    return p.send_purchase_order(principal, purchase_order_id)


@router.post("/api/purchase-orders/{purchase_order_id}/receive")
def receive_purchase_order(purchase_order_id: str, principal: Principal = Depends(get_principal)) -> dict[str, Any]:  # noqa: B008
    """The parts have arrived: into stock, and reserved for the jobs they were ordered for."""
    return p.receive_purchase_order(principal, purchase_order_id)
