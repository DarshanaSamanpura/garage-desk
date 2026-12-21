"""Payables — supplier bills read by the vision model, recorded against their
purchase order, and paid (AGENT.md §5). Importing it registers its capabilities and
the supplier-bill case record."""

from agent.services.payables import _records  # noqa: F401 — registers the case record
from agent.services.payables.bills import (
    PO_TOLERANCE,
    EnteredBill,
    enter_bill,
    list_bills,
    pay_supplier,
    record_bill,
)
from agent.services.payables.documents import list_documents, view_document
from agent.services.payables.reading import read_bill, upload_bill

__all__ = ["PO_TOLERANCE", "EnteredBill", "enter_bill", "list_bills", "list_documents", "pay_supplier", "read_bill", "record_bill",
           "upload_bill", "view_document"]
