"""A company's garages — the workshops its customers, jobs, stock and cash belong to.

DERIVED FROM AGENT.md §3 (each company's garages), §5 (``garage:define``) and
Decision 86. Every garage record names its garage, and the database refuses one the
company has not defined, so a new company defines its garages before anything else;
``scripts/garage_org.py`` does it at setup, as the company's administrator.
"""

from __future__ import annotations

import re
from typing import Any

from agent.authz import Principal, requires
from agent.services.errors import Invalid
from agent.services.workshop._scope import shaped, tenant_of
from agent.transactions import connection, transactional

_KEY = re.compile(r"^[a-z][a-z0-9_]*$")


@requires("garage:define", risk="write", audit_fields=("garage", "name"))
@transactional
def define_garage(principal: Principal, garage: str, name: str) -> dict[str, Any]:
    """Add a garage to the company, or rename one: a short lowercase key (``colombo``),
    used on every record of that garage, and the name people see. Safe to repeat."""
    key, label = garage.strip(), name.strip()
    if not _KEY.match(key):
        raise Invalid("a garage key is lowercase letters, digits and _, starting with a letter")
    if not label:
        raise Invalid("a garage needs a name")
    with connection().cursor() as cur:
        cur.execute("INSERT INTO garages (tenant_id, garage, name) VALUES (%s, %s, %s) "
                    "ON CONFLICT (tenant_id, garage) DO UPDATE SET name = EXCLUDED.name "
                    "RETURNING garage, name", (tenant_of(principal), key, label))
        return shaped(cur.fetchall(), "garage", principal)[0]
