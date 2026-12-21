"""Parts — garage stock, part requests, suppliers and purchase orders (AGENT.md §5).

Importing this package registers its capabilities, the ``po_value`` fact, its
case-record loaders and the ``part_request:requested`` and ``stock:low`` piles.
"""

from agent.services.parts import _records  # noqa: F401 — registers loaders and piles
from agent.services.parts.orders import (
    add_supplier,
    draft_purchase_order,
    get_purchase_order,
    list_purchase_orders,
    list_suppliers,
    receive_purchase_order,
    send_purchase_order,
)
from agent.services.parts.stock import (
    StockItemSpec,
    add_stock_item,
    list_part_requests,
    list_stock,
    request_parts,
    reserve_part,
    set_reorder_level,
)

__all__ = [
    "StockItemSpec", "add_stock_item", "add_supplier", "draft_purchase_order",
    "get_purchase_order", "list_part_requests", "list_purchase_orders", "list_stock",
    "list_suppliers", "receive_purchase_order", "request_parts", "reserve_part",
    "send_purchase_order", "set_reorder_level",
]
