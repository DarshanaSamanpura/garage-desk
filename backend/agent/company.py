"""The signed-in person's company and its garages, by name — for the top bar.

DERIVED FROM AGENT.md §8 (``GET /api/me/company``) and Decision 82. Not a
capability: like ``/api/me`` it tells the person about themselves — the company
they belong to and its garages' names — and nothing about anyone else's records.
"""

from __future__ import annotations

from typing import Any

from agent.transactions import connection, transactional


@transactional
def company_of(tenant_id: str | None) -> dict[str, Any]:
    """The company's name and its garages; empty for someone in no company yet."""
    if tenant_id is None:
        return {"company": None, "garages": []}
    with connection().cursor() as cur:
        cur.execute("SELECT name FROM tenants WHERE id = %s", (tenant_id,))
        row = cur.fetchone()
        cur.execute("SELECT garage, name FROM garages WHERE tenant_id = %s ORDER BY name", (tenant_id,))
        garages = [{"garage": g["garage"], "name": g["name"]} for g in cur.fetchall()]
    return {"company": row["name"] if row else None, "garages": garages}
