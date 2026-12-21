"""The piles Customer Comms works, so no customer message is lost to a missed event.

DERIVED FROM AGENT.md §3 (Customer Comms: piles ``estimate:customer_not_asked`` and
``job:customer_not_told``, stuck after 4 hours) and CRADLE-DECISIONS.md #60.
Private module: framework hooks, not capabilities (``make audit`` Task 9b).
"""

from __future__ import annotations

from collections.abc import Iterable
from datetime import datetime
from typing import Any

from agent.seats.piles import pile
from agent.services.workshop._scope import visible


@pile("estimate:customer_not_asked")
def _not_asked(conn: Any, principal: Any) -> Iterable[tuple[str, datetime | None]]:
    """Priced estimates waiting for the customer that no SMS or email has asked about."""
    clause, params = visible(principal, "estimate")
    with conn.cursor() as cur:
        cur.execute(f"SELECT id::text AS id, created_at FROM estimates WHERE {clause} "  # nosec B608
                    "AND status = 'awaiting_customer' AND NOT EXISTS (SELECT 1 FROM "
                    "customer_messages m WHERE m.estimate_id = estimates.id AND m.direction = 'out') "
                    "ORDER BY created_at LIMIT 500", params)
        return [(r["id"], r["created_at"]) for r in cur.fetchall()]


@pile("job:customer_not_told")
def _not_told(conn: Any, principal: Any) -> Iterable[tuple[str, datetime | None]]:
    """Completed jobs whose customer has not been told the car is ready: no ready email,
    and no text about the job since it was completed (a customer with no email address is
    told by text, Decision 94)."""
    clause, params = visible(principal, "job")
    with conn.cursor() as cur:
        cur.execute(f"SELECT id::text AS id, completed_at FROM jobs WHERE {clause} "  # nosec B608
                    "AND status = 'completed' AND NOT EXISTS (SELECT 1 FROM customer_messages m "
                    "WHERE m.job_id = jobs.id AND (m.kind = 'ready' OR (m.direction = 'out' "
                    "AND m.kind = 'message' AND m.created_at >= jobs.completed_at))) "
                    "ORDER BY completed_at LIMIT 500", params)
        return [(r["id"], r["completed_at"]) for r in cur.fetchall()]
