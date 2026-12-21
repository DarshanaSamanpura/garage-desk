"""Sending to customers — email over SMTP, SMS into the stub.

DERIVED FROM AGENT.md §3 (Customer Comms), §5 (Customer contact), §10 (every
customer message is approved by a person, except the "car ready" email, which
the CEO/Owner pre-authorizes) and project Decision 69 / CRADLE-DECISIONS.md #60
(customer messages are agent work under seats).

Every send is ``external``: when an agent calls one, the gate turns it into an
item in its supervisor's inbox, and the send happens when a person approves.
Each delivers directly and then records the message; an exact repeat for the
same case is refused (a dedupe key, unique per company). Journalled on the
customer, with the job and estimate as related cases, so the send shows in their
histories.

The delivery runs inside the capability's unit of work, bounded by
``SMTP_TIMEOUT_S`` — see pilot finding F22.
"""

from __future__ import annotations

from typing import Any

from agent.authz import Principal, requires
from agent.paging import DEFAULT_LIMIT, Page
from agent.services.errors import Refused
from agent.services.messaging import _outgoing as out
from agent.services.workshop._scope import newest, one, paged, uuid_or_missing, visible
from agent.transactions import connection, transactional


@requires("customer:email", risk="external", entity="customer_id",
          related={"job": "job_id"}, audit_fields=("id", "status"))
def email_customer(principal: Principal, customer_id: str, subject: str, body: str,
                   job_id: str | None = None) -> dict[str, Any]:
    """Email a customer, optionally about one job. The same email about the same job
    is sent once."""
    customer = out.customer(principal, customer_id)
    job = out.job_of(principal, customer, job_id) if job_id else None
    return out.send_email(principal, customer, {
        "kind": "message", "job": job, "subject": subject.strip(), "body": body.strip(),
        "key": out.key("email", customer["id"], job_id, subject, body)})


@requires("customer:sms", risk="external", entity="customer_id",
          related={"job": "job_id", "estimate": "estimate_id"}, audit_fields=("id", "status"))
def sms_customer(principal: Principal, customer_id: str, body: str, job_id: str | None = None,
                 estimate_id: str | None = None) -> dict[str, Any]:
    """Text a customer — e.g. ask them to approve an estimate (name it) by replying YES.
    Garage Desk only records the SMS (stub); it is never sent to a real phone."""
    customer = out.customer(principal, customer_id)
    estimate = out.estimate_of(principal, customer, estimate_id) if estimate_id else None
    job = out.job_of(principal, customer, job_id or (estimate["job_id"] if estimate else None)) \
        if (job_id or estimate) else None
    address = out.required(customer["phone"], "this customer has no phone number")
    key = out.key("sms", customer["id"], estimate_id or job_id, "", body)
    out.not_sent(principal, key)
    return out.record(principal, customer, {
        "channel": "sms", "kind": "estimate" if estimate else "message", "job": job,
        "estimate": estimate, "address": address, "subject": "", "body": body.strip(),
        "key": key, "status": "stubbed"})


@requires("customer:notify_ready", risk="external", entity_from_result="customer_id",
          related={"job": "job_id"}, audit_fields=("id", "status"))
def notify_car_ready(principal: Principal, job_id: str) -> dict[str, Any]:
    """Email the customer that their car is ready for collection. Once per job; the
    job must be completed."""
    job = _completed(principal, job_id)
    customer = out.customer(principal, str(job["customer_id"]))
    car = f"{job['car']} ({job['reg']})"
    return out.send_email(principal, customer, {
        "kind": "ready", "job": job, "key": f"ready:{job['id']}",
        "subject": f"Your {car} is ready",
        "body": (f"Dear {customer['name']},\n\nYour {car} is ready for collection at "
                 f"Garage Desk {job['garage'].title()}.\n\nThank you.")})


@requires("customer_message:list", risk="read")
@transactional
def list_customer_messages(principal: Principal, customer_id: str | None = None,
                           job_id: str | None = None, estimate_id: str | None = None,
                           limit: int = DEFAULT_LIMIT, cursor: str | None = None) -> Page:
    """Messages to and from customers, newest first — for one customer, job or estimate."""
    clause, params = visible(principal, "customer")
    filters, values = [], []
    for column, value, what in (("customer_id", customer_id, "customer"), ("job_id", job_id, "job"),
                                ("estimate_id", estimate_id, "estimate")):
        if value:
            filters.append(f" AND {column} = %s")
            values.append(uuid_or_missing(value, what))
    return paged(principal, "customer",
                 f"SELECT {out.MESSAGE}{{keys}} FROM customer_messages WHERE {clause}{''.join(filters)}",  # nosec B608
                 [*params, *values], (newest("created_at"), ("id", "uuid")), limit, cursor)


@transactional
def _completed(principal: Principal, job_id: str) -> dict[str, Any]:
    clause, params = visible(principal, "job")
    with connection().cursor() as cur:
        cur.execute(f"SELECT id, customer_id, status, garage, "  # nosec B608
                    f"(SELECT registration FROM vehicles v WHERE v.id = jobs.vehicle_id) AS reg, "
                    f"(SELECT make || ' ' || model FROM vehicles v WHERE v.id = jobs.vehicle_id) AS car "
                    f"FROM jobs WHERE id = %s AND {clause}", [uuid_or_missing(job_id, "job"), *params])
        job = one(list(cur.fetchall()), "job", job_id)
    if job["status"] != "completed":
        raise Refused(f"job is {job['status']} — tell the customer once it is completed")
    return job
