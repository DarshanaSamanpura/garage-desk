"""Supplier-bill tools — what the Parts agent and a storekeeper's assistant use.
DERIVED FROM AGENT.md §3, §5. Paying a supplier is irreversible and never delegated
to an agent seat (§10)."""

from __future__ import annotations

from agent.services.payables import (
    list_bills,
    list_documents,
    pay_supplier,
    read_bill,
    record_bill,
    upload_bill,
)
from agent.toolkits._paging import PAGE_NOTE
from agent.tools import CustomTool, register_tool

PAYABLES_TOOLS = [
    CustomTool("list_bill_documents", "Uploaded supplier bills not yet recorded, with what was "
               "read from each." + PAGE_NOTE, list_documents),
    CustomTool("upload_bill", "Upload a supplier's bill (PDF, PNG or JPEG, base64).", upload_bill),
    CustomTool("read_invoice_document", "Read an uploaded supplier bill with the vision model: "
               "supplier, number, date, lines, total — a proposal, checked when recorded.",
               read_bill),
    CustomTool("record_bill", "Record a read supplier bill against its purchase order — refused, "
               "with the reasons, unless it reconciles.", record_bill),
    CustomTool("list_bills", "Recorded supplier bills, by default those still to be paid." + PAGE_NOTE,
               list_bills),
    CustomTool("pay_supplier", "Pay a supplier's bill — a person always confirms this.",
               pay_supplier),
]

for _tool in PAYABLES_TOOLS:
    register_tool(_tool)
