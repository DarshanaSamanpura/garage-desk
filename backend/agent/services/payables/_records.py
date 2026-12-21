"""How the framework reads one supplier bill or bill document. Private module:
framework hooks, not capabilities (``make audit`` Task 9b)."""

from __future__ import annotations

from collections.abc import Mapping
from typing import Any
from uuid import UUID

from agent.authz.records import case_record


@case_record("supplier_bill")
def _load_bill(conn: Any, entity: str) -> Mapping[str, Any] | None:
    try:
        key = UUID(entity)
    except ValueError:
        return None
    with conn.cursor() as cur:
        # A supplier_bill case is a recorded bill or, before it is recorded, its document.
        cur.execute("SELECT id::text AS id, tenant_id::text AS tenant_id, garage FROM supplier_bills "
                    "WHERE id = %s UNION ALL SELECT id::text, tenant_id::text, garage "
                    "FROM bill_documents WHERE id = %s", (key, key))
        row = cur.fetchone()
    return None if row is None else dict(row)
