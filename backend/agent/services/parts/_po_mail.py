"""The email a purchase order goes out as (AGENT.md §5 → Parts & stock, §11; Decision 76).

Plain text: a subject naming the PO and the garage, then each line, the total in
LKR and where to deliver. Built from what ``purchase_order:send`` read in its own
short transaction; delivery is ``messaging._mail``'s, the same as customer email.
"""

from __future__ import annotations

from decimal import Decimal
from typing import Any

from agent.services.messaging._mail import Email


def po_email(order: dict[str, Any]) -> Email:
    """``order``: id, garage, garage_name, supplier, supplier_email, total and lines
    (part_no, name, quantity, cost_price)."""
    short = str(order["id"])[:8]
    lines = [f"  {line['part_no']}  {line['name']}  x {_qty(line['quantity'])}  "
             f"@ LKR {_lkr(line['cost_price'])}" for line in order["lines"]]
    body = "\n".join([
        f"Dear {order['supplier']},",
        "",
        f"Please supply the following for our {order['garage_name']} garage "
        f"(purchase order {short}):",
        "",
        *lines,
        "",
        f"Total: LKR {_lkr(order['total'])}",
        f"Deliver to: {order['garage_name']} garage",
        "",
        "Garage Desk",
    ])
    return Email(to=order["supplier_email"],
                 subject=f"Purchase order {short} — {order['garage_name']}", body=body)


def _lkr(amount: Any) -> str:
    return f"{Decimal(str(amount)):,.2f}"


def _qty(quantity: Any) -> str:
    return f"{Decimal(str(quantity)).normalize():f}"
