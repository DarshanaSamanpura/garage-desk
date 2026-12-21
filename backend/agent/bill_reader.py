"""The seam for reading a supplier bill with a vision model — installable, like
``agent/reply_classifier.py``.

DERIVED FROM AGENT.md §5 (``read_invoice_document``), §7 → Models
(``INVOICE_VISION_MODEL``) and §15 (its output is a proposal, never acted on
unchecked). A reader takes the bill's pages as PNG images and returns what it read:
``{"supplier_name", "bill_number", "bill_date", "lines": [{"description",
"quantity", "amount"}], "total"}``. Tests install a fake; otherwise
``agent/services/payables/reading.py`` builds the model-backed one on first use.
"""

from __future__ import annotations

from collections.abc import Callable, Sequence
from typing import Any

#: PNG bytes of each page, first page first.
Pages = Sequence[bytes]
BillReader = Callable[[Pages], dict[str, Any]]

_reader: BillReader | None = None


def install(reader: BillReader | None) -> None:
    """Install the project's reader; ``None`` goes back to the model-backed default."""
    global _reader
    _reader = reader


def installed() -> BillReader | None:
    return _reader
