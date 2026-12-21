"""Uploaded bill documents still waiting to be recorded, and a document's stored file.

DERIVED FROM AGENT.md §5 (Supplier bills & payables: ``supplier_bill:list_documents``,
``supplier_bill:view_document``) and Decision 82. A person reviews a bill the Parts
agent could not file — the document beside what was read from it — and records it.
Garage-scoped like every read; what was read is a proposal, checked when recorded.
"""

from __future__ import annotations

import base64
from typing import Any

from agent.authz import Principal, requires
from agent.paging import DEFAULT_LIMIT, Page
from agent.services.workshop._scope import one, paged, uuid_or_missing, visible
from agent.transactions import connection, transactional

_DOCUMENT = "id, garage, filename, content_type, status, reading, read_at, uploaded_by, uploaded_at"


@requires("supplier_bill:list_documents", risk="read")
@transactional
def list_documents(principal: Principal, limit: int = DEFAULT_LIMIT, cursor: str | None = None) -> Page:
    """Uploaded bills not yet recorded — uploaded or read — oldest first, with what was read."""
    clause, params = visible(principal, "supplier_bill")
    page = paged(principal, "supplier_bill",
                 f"SELECT {_DOCUMENT}{{keys}} FROM bill_documents WHERE {clause} AND status <> 'recorded'",  # nosec B608
                 params, (("uploaded_at", "timestamptz"), ("id", "uuid")), limit, cursor)
    return {**page, "items": [_plain(row) for row in page["items"]]}


@requires("supplier_bill:view_document", risk="read", entity="document_id")
@transactional
def view_document(principal: Principal, document_id: str) -> dict[str, Any]:
    """One uploaded bill's file, base64-encoded, with its type and name."""
    clause, params = visible(principal, "supplier_bill")
    with connection().cursor() as cur:
        cur.execute(f"SELECT id, filename, content_type, content FROM bill_documents "  # nosec B608
                    f"WHERE id = %s AND {clause}", [uuid_or_missing(document_id, "bill document"), *params])
        row = one(list(cur.fetchall()), "bill document", document_id)
    return {"id": str(row["id"]), "filename": row["filename"], "content_type": row["content_type"],
            "content_base64": base64.b64encode(bytes(row["content"])).decode("ascii")}


def _plain(row: dict[str, Any]) -> dict[str, Any]:
    return {**row, "id": str(row["id"])}
