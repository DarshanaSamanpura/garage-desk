"""Accounts tools — invoices, payments, corrections, the cash-up and what Receivables
sends. DERIVED FROM AGENT.md §3, §5, §10.

Payments, credit notes, refunds and write-offs are tools for people's assistants
only: they are never delegated to agent seats (§10 hard gate), and the irreversible
ones always ask a person anyway.
"""

from __future__ import annotations

from typing import Any

from agent.services.accounts import (
    CashCount,
    close_day,
    get_invoice,
    issue_credit_note,
    issue_invoice,
    issue_refund,
    list_cashups,
    list_invoices,
    send_reminder,
    send_statement,
    take_payment,
    write_off_debt,
)
from agent.toolkits._paging import PAGE_NOTE
from agent.tools import CustomTool, register_tool

_CLOSE_DAY = {"type": "object", "required": ["day"], "properties": {
    "day": {"type": "string", "description": "The garage day, YYYY-MM-DD, the date in Colombo"},
    "counted_cash": {"type": "number"},
    "notes": {"type": "object"}, "reason": {"type": "string"}, "garage": {"type": "string"}}}


def _close_day_arguments(principal: Any, arguments: dict[str, Any]) -> dict[str, Any]:
    """The model's flat arguments → ``close_day``'s, the count as a ``CashCount``."""
    unknown = sorted(set(arguments) - set(_CLOSE_DAY["properties"]))
    if unknown:
        raise ValueError(f"unknown arguments: {', '.join(unknown)}")
    count = CashCount(cash=arguments.get("counted_cash"), notes=arguments.get("notes"),
                      reason=arguments.get("reason"))
    return {"day": arguments["day"], "count": count, "garage": arguments.get("garage")}


ACCOUNTS_TOOLS = [
    CustomTool("issue_invoice", "Issue the invoice for a completed job from its estimates — "
               "final, never edited afterwards.", issue_invoice),
    CustomTool("get_invoice", "An invoice: lines, payments and corrections, and what is still "
               "owed.", get_invoice),
    CustomTool("list_invoices", "Invoices that are open (owed), overdue, or all." + PAGE_NOTE, list_invoices),
    CustomTool("take_payment", "Take a payment on an invoice — cash, card or bank.", take_payment),
    CustomTool("issue_credit_note", "Correct an issued invoice with a credit note and a reason.",
               issue_credit_note),
    CustomTool("issue_refund", "Refund a customer what they overpaid, with a reason.", issue_refund),
    CustomTool("write_off_debt", "Write off what is still owed on an invoice, with a reason.",
               write_off_debt),
    CustomTool("close_day", "Close a garage's day: total its takings and record the cash counted "
               "(a total, or notes and coins like {\"5000\": 12}); any difference needs a reason.",
               close_day, parameters=_CLOSE_DAY, arguments=_close_day_arguments),
    CustomTool("list_cashups", "Closed days and their takings." + PAGE_NOTE, list_cashups),
    CustomTool("send_reminder", "Email a customer a reminder for an overdue invoice.",
               send_reminder),
    CustomTool("send_statement", "Email a customer a statement of everything they still owe.",
               send_statement),
]

for _tool in ACCOUNTS_TOOLS:
    register_tool(_tool)
