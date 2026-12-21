"""Sending to a customer, shared by every capability that does — messaging's own
sends and Receivables' reminders and statements. Private: helpers, not
capabilities (``make audit`` Task 9b). Each caller is the ``external`` capability.

The callers run outside any unit of work (``CRADLE-DECISIONS.md`` #63), so each
helper here is its own short transaction and the delivery runs between them with
nothing held. A send that races another for the same dedupe key is stopped by the
unique index when it records.
"""

from __future__ import annotations

import hashlib
import uuid
from typing import Any

from agent.authz import Principal
from agent.services.errors import Invalid, Refused
from agent.services.messaging._mail import DeliveryFailed, Email, deliver
from agent.services.workshop._scope import one, shaped, tenant_of, uuid_or_missing, visible
from agent.transactions import connection, transactional

MESSAGE = ("id, garage, customer_id, channel, direction, kind, job_id, estimate_id, address, "
           "subject, body, status, actor_id, created_at")


def send_email(principal: Principal, customer: dict[str, Any], message: dict[str, Any]) -> dict[str, Any]:
    """Email ``customer`` once for ``message["key"]``, then record it. ``message`` holds
    kind, subject, body, key and optionally job."""
    address = required(customer["email"], "this customer has no email address")
    not_sent(principal, message["key"])
    try:
        deliver(Email(to=address, subject=message["subject"], body=message["body"]))
    except DeliveryFailed as err:
        raise Refused(str(err)) from None
    return record(principal, customer, {**message, "channel": "email", "address": address,
                                        "status": "sent"})


@transactional
def customer(principal: Principal, customer_id: str) -> dict[str, Any]:
    clause, params = visible(principal, "customer")
    with connection().cursor() as cur:
        cur.execute(f"SELECT id, garage, name, phone, email FROM customers "  # nosec B608
                    f"WHERE id = %s AND {clause}", [uuid_or_missing(customer_id, "customer"), *params])
        return one(list(cur.fetchall()), "customer", customer_id)


@transactional
def job_of(principal: Principal, customer: dict[str, Any], job_id: Any) -> dict[str, Any]:
    with connection().cursor() as cur:
        cur.execute("SELECT id FROM jobs WHERE id = %s AND customer_id = %s AND tenant_id = %s",
                    (uuid_or_missing(str(job_id), "job"), customer["id"], tenant_of(principal)))
        return one(list(cur.fetchall()), "job", str(job_id))


@transactional
def estimate_of(principal: Principal, customer: dict[str, Any], estimate_id: str) -> dict[str, Any]:
    with connection().cursor() as cur:
        cur.execute("SELECT e.id, e.job_id FROM estimates e JOIN jobs j ON j.id = e.job_id "
                    "WHERE e.id = %s AND j.customer_id = %s AND e.tenant_id = %s",
                    (uuid_or_missing(estimate_id, "estimate"), customer["id"], tenant_of(principal)))
        return one(list(cur.fetchall()), "estimate", estimate_id)


def required(value: str | None, reason: str) -> str:
    if not value:
        raise Invalid(reason)
    return value


def key(channel: str, customer: Any, case: Any, subject: str, body: str) -> str:
    digest = hashlib.sha256(f"{subject.strip()}\n{body.strip()}".encode()).hexdigest()[:16]
    return f"{channel}:{customer}:{case or '-'}:{digest}"


@transactional
def not_sent(principal: Principal, key: str) -> None:
    with connection().cursor() as cur:
        cur.execute("SELECT 1 FROM customer_messages WHERE tenant_id = %s AND dedupe_key = %s",
                    (tenant_of(principal), key))
        if cur.fetchone() is not None:
            raise Refused("this message was already sent for this case — not sending it twice")


@transactional
def record(principal: Principal, customer: dict[str, Any], m: dict[str, Any]) -> dict[str, Any]:
    job, estimate = m.get("job"), m.get("estimate")
    with connection().cursor() as cur:
        cur.execute(f"INSERT INTO customer_messages (id, tenant_id, garage, customer_id, channel, "  # nosec B608
                    f"direction, kind, job_id, estimate_id, address, subject, body, dedupe_key, "
                    f"status, actor_id) VALUES (%s, %s, %s, %s, %s, 'out', %s, %s, %s, %s, %s, %s, "
                    f"%s, %s, %s) RETURNING {MESSAGE}",
                    (uuid.uuid4(), tenant_of(principal), customer["garage"], customer["id"],
                     m["channel"], m["kind"], job["id"] if job else None,
                     estimate["id"] if estimate else None, m["address"], m["subject"], m["body"],
                     m["key"], m["status"], principal.id))
        return shaped(cur.fetchall(), "customer", principal)[0]


#: Ends every customer message an agent drafted (AGENT.md §8, Decision 80).
ASSISTANT_MARK = "(written with our assistant)"


@transactional
def assistant_signature(principal: Principal, customer_id: str) -> str:
    """``— Nissan Colombo (written with our assistant)``: the company and the customer's
    garage, for a message an agent drafted. Read through the customer the caller can see."""
    found = customer(principal, customer_id)
    with connection().cursor() as cur:
        cur.execute("SELECT t.name AS company, g.name AS garage FROM tenants t "
                    "LEFT JOIN garages g ON g.tenant_id = t.id AND g.garage = %s "
                    "WHERE t.id = %s", (found["garage"], tenant_of(principal)))
        row = cur.fetchone() or {}
    where = " ".join(x for x in (row.get("company"), row.get("garage")) if x)
    return f"— {where} {ASSISTANT_MARK}" if where else f"— {ASSISTANT_MARK}"
