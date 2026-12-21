"""Parts tools — stock, part requests, suppliers and purchase orders. DERIVED FROM
AGENT.md §3 (the Parts agent) and §5.

Each handler is the capability itself. ``add_stock_item`` takes a
``StockItemSpec``, so its tool shows the model plain fields and builds the spec.
"""

from __future__ import annotations

from typing import Any

from agent.authz import Principal
from agent.services.parts import (
    StockItemSpec,
    add_stock_item,
    add_supplier,
    draft_purchase_order,
    get_purchase_order,
    list_part_requests,
    list_purchase_orders,
    list_stock,
    list_suppliers,
    receive_purchase_order,
    request_parts,
    reserve_part,
    send_purchase_order,
    set_reorder_level,
)
from agent.toolkits._paging import PAGE_NOTE
from agent.tools import CustomTool, register_tool

_STOCK_ITEM = {"type": "object", "properties": {
    "part_no": {"type": "string"}, "name": {"type": "string"},
    "cost_price": {"type": "number", "description": "What the garage pays, LKR."},
    "sell_price": {"type": "number", "description": "What the customer pays, LKR."},
    "garage": {"type": "string", "description": "Only for company roles: which garage."},
}, "required": ["part_no", "name", "cost_price", "sell_price"]}
_LINES = {"type": "object", "properties": {
    "supplier_id": {"type": "string"},
    "lines": {"type": "array", "items": {"type": "object", "properties": {
        "stock_item_id": {"type": "string"}, "quantity": {"type": "number"},
        "part_request_id": {"type": "string"}}, "required": ["stock_item_id", "quantity"]}},
}, "required": ["supplier_id", "lines"]}


def _stock_item(principal: Principal, arguments: dict[str, Any]) -> dict[str, Any]:
    unknown = set(arguments) - set(_STOCK_ITEM["properties"])  # type: ignore[arg-type]
    if unknown:
        raise ValueError(f"unknown arguments: {', '.join(sorted(unknown))}")
    return {"spec": StockItemSpec(**arguments)}


PARTS_TOOLS = [
    CustomTool("list_stock", "Parts in the garage's stock by name or part number; low_only "
               "lists what is at or below its reorder level." + PAGE_NOTE, list_stock),
    CustomTool("add_stock_item", "Add a part the garage stocks, with its cost and selling price.",
               add_stock_item, parameters=_STOCK_ITEM, arguments=_stock_item),
    CustomTool("set_reorder_level", "Set when a part should be reordered and its usual supplier.",
               set_reorder_level),
    CustomTool("request_parts", "Ask for a part for a job; the garage's Parts agent reserves or "
               "orders it.", request_parts),
    CustomTool("list_part_requests", "Part requests waiting (requested), reserved, on order, "
               "issued or cancelled — optionally for one job." + PAGE_NOTE, list_part_requests),
    CustomTool("reserve_part", "Reserve a requested part from stock for its job.", reserve_part),
    CustomTool("list_suppliers", "The company's parts suppliers." + PAGE_NOTE, list_suppliers),
    CustomTool("add_supplier", "Add a parts supplier with their email and terms.", add_supplier),
    CustomTool("draft_purchase_order", "Draft a purchase order to a supplier for parts the "
               "garage is short of.", draft_purchase_order, parameters=_LINES),
    CustomTool("send_purchase_order", "Send a drafted purchase order to its supplier — a person "
               "always confirms this.", send_purchase_order),
    CustomTool("receive_purchase_order", "Parts have arrived: add a sent order to stock.",
               receive_purchase_order),
    CustomTool("get_purchase_order", "A purchase order and its lines.", get_purchase_order),
    CustomTool("list_purchase_orders", "Purchase orders still open (draft or sent), or in one "
               "status." + PAGE_NOTE, list_purchase_orders),
]

for _tool in PARTS_TOOLS:
    register_tool(_tool)
