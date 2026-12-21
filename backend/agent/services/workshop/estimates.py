"""Estimates — the price of the work, and the customer's yes to extra work.

DERIVED FROM AGENT.md §5 (Estimates), §10 (discounts above 10% go up; no extra
work without the customer's recorded approval).

An initial estimate prices the job as booked. When a mechanic finds more, they
raise a **supplementary** estimate with no price; an advisor prices it and it
waits on the customer, whose yes (by SMS through Customer Comms, or recorded by
the advisor after a call) is the only thing that lets that work start
(``jobs.record_work``). Amounts are columns on the ``estimate`` resource, hidden
from workshop roles by their groups.

Discounts: ``estimate:apply_discount`` allows up to 10%; above that is
``estimate:apply_large_discount``, which only Garage Managers and the Owner hold.

Pricing (Decision 97): labour from the standard labour list, by code, each line the
operation's hours at the garage's rate, plus an amount for parts and other work; the
estimate's amount is the two together. The lines are kept as priced (``labour.py``)
and shown with the estimate, their rate and amount hidden as its amount is.

Saving the price dialog after the Screen Assistant filled it (``agent/screens/estimates.py``,
Decision 107) passes its ``fill_id``: the save reports what was saved, inside its own
transaction, so what the person changed becomes a lesson. Labour goes as the codes joined
by ", " in the dialog's order, the way a fill holds it (a fill's value is never a list).
"""

from __future__ import annotations

import uuid
from decimal import Decimal
from typing import Any

from agent.authz import Principal, requires
from agent.screens.submit import record_submit
from agent.services.errors import Invalid, Refused
from agent.services.workshop._scope import one, shaped, tenant_of, uuid_or_missing, visible
from agent.services.workshop.labour import _lines_of, _priced_lines, _save_lines
from agent.services.workshop.photos import _photo_ids
from agent.transactions import connection, transactional

_ESTIMATE = ("id, garage, job_id, kind, description, amount, discount_pct, status, "
             "approval_source, decided_at, raised_by, created_at")
SMALL_DISCOUNT_PCT = Decimal("10")


@requires("estimate:create", risk="write", entity_from_result="id", audit_fields=("id", "job_id"))
@transactional
def create_estimate(principal: Principal, job_id: str, description: str,
                    amount: float, labour: list[str] | None = None,
                    fill_id: str | None = None) -> dict[str, Any]:
    """Price the job as booked — the initial estimate, ready to share with the customer:
    ``labour`` from the standard labour list by code, each at the garage's hourly rate,
    plus ``amount`` for parts and other work. ``fill_id``: the Screen Assistant's fill
    the person saved, from the screen only."""
    estimate = _insert(principal, job_id, "initial", description, _money(amount), labour or [])
    if fill_id:
        record_submit(principal, fill_id, {"work": description, "labour": _codes(labour),
                                           "other": amount})
    return estimate


@requires("estimate:create_supplementary", risk="write", entity_from_result="id",
          audit_fields=("id", "job_id"))
@transactional
def raise_supplementary(principal: Principal, job_id: str, description: str) -> dict[str, Any]:
    """Report extra work found on the job. It has no price yet; an advisor prices it
    and the customer must approve it before the work starts."""
    return _insert(principal, job_id, "supplementary", description, None, [])


@requires("estimate:price", risk="write", entity="estimate_id", audit_fields=("id", "status"))
@transactional
def price_estimate(principal: Principal, estimate_id: str, amount: float,
                   labour: list[str] | None = None, fill_id: str | None = None) -> dict[str, Any]:
    """Put a price on an estimate: ``labour`` from the standard labour list by code, each at
    the garage's hourly rate, plus ``amount`` for parts and other work. Pricing again
    replaces both. It then waits for the customer's answer. ``fill_id``: the Screen
    Assistant's fill the person saved, from the screen only."""
    clause, params = visible(principal, "estimate")
    key = uuid_or_missing(estimate_id, "estimate")
    with connection().cursor() as cur:
        cur.execute(f"SELECT garage FROM estimates WHERE id = %s AND {clause}",  # nosec B608
                    [key, *params])
        garage = one(list(cur.fetchall()), "estimate", estimate_id)["garage"]
        lines = _priced_lines(cur, tenant_of(principal), garage, labour or [])
    total = _money(amount) + sum((line["amount"] for line in lines), Decimal(0))
    estimate = _update(principal, estimate_id, "amount = %s, status = 'awaiting_customer'",
                       [total], allowed=("draft", "awaiting_customer"))
    with connection().cursor() as cur:
        _save_lines(cur, tenant_of(principal), key, lines)
        estimate["labour"] = _lines_of(cur, principal, [estimate["id"]])[estimate["id"]]
    if fill_id:
        record_submit(principal, fill_id, {"labour": _codes(labour), "other": amount})
    return estimate


def _codes(labour: list[str] | None) -> str:
    """Labour as a fill holds it: the codes joined by ", ", in the dialog's order."""
    return ", ".join(labour or [])


@requires("estimate:apply_discount", risk="write", entity="estimate_id", audit_fields=("id",))
@transactional
def apply_discount(principal: Principal, estimate_id: str, percent: float) -> dict[str, Any]:
    """Give a discount on an estimate, up to 10%."""
    pct = _percent(percent)
    if pct > SMALL_DISCOUNT_PCT:
        raise Refused("a discount above 10% needs the Garage Manager — "
                      "ask them to apply it (estimate:apply_large_discount)")
    return _discount(principal, estimate_id, pct)


@requires("estimate:apply_large_discount", risk="write", entity="estimate_id", audit_fields=("id",))
@transactional
def apply_large_discount(principal: Principal, estimate_id: str, percent: float) -> dict[str, Any]:
    """Give a discount of any size on an estimate — Garage Managers and the Owner."""
    return _discount(principal, estimate_id, _percent(percent))


@requires("estimate:record_customer_approval", risk="write", entity="estimate_id",
          audit_fields=("id", "status", "approval_source"))
@transactional
def record_customer_decision(principal: Principal, estimate_id: str, approved: bool,
                             source: str) -> dict[str, Any]:
    """Record the customer's answer to an estimate — approved or declined — and how
    it came (``sms`` reply or ``advisor`` after a call). Only a priced estimate
    that is waiting for the customer can be decided; an ``sms`` decision needs a
    reply the reply classifier read the same way."""
    if source not in ("sms", "advisor"):
        raise Invalid("source is sms or advisor")
    if source == "sms":
        _require_sms_reply(principal, estimate_id, "yes" if approved else "no")
    status = "approved" if approved else "declined"
    return _update(principal, estimate_id,
                   "status = %s, approval_source = %s, decided_at = now()",
                   [status, source], allowed=("awaiting_customer",))


@requires("estimate:read", risk="read", entity="estimate_id")
@transactional
def get_estimate(principal: Principal, estimate_id: str) -> dict[str, Any]:
    """One estimate by its id, with the job's customer and vehicle — what an agent
    woken for an estimate needs to ask that customer about it."""
    clause, params = visible(principal, "estimate")
    with connection().cursor() as cur:
        cur.execute(f"SELECT {_ESTIMATE} FROM estimates WHERE id = %s AND {clause}",  # nosec B608
                    [uuid_or_missing(estimate_id, "estimate"), *params])
        estimate = one(shaped(cur.fetchall(), "estimate", principal), "estimate", estimate_id)
        cur.execute("SELECT j.customer_id, v.registration FROM jobs j JOIN vehicles v "
                    "ON v.id = j.vehicle_id WHERE j.id = %s AND j.tenant_id = %s",
                    (estimate["job_id"], tenant_of(principal)))
        row = cur.fetchone()
        estimate["photo_ids"] = _photo_ids(cur, estimate["id"])
        estimate["labour"] = _lines_of(cur, principal, [estimate["id"]])[estimate["id"]]
    if row is None:
        return {**estimate, "customer_id": None, "registration": None}
    return {**estimate, "customer_id": str(row["customer_id"]), "registration": row["registration"]}


@requires("estimate:list", risk="read")
@transactional
def list_estimates(principal: Principal, job_id: str) -> list[dict[str, Any]]:
    """The estimates on one job, oldest first."""
    clause, params = visible(principal, "estimate")
    with connection().cursor() as cur:
        cur.execute(f"SELECT {_ESTIMATE} FROM estimates WHERE job_id = %s AND {clause} "  # nosec B608
                    "ORDER BY created_at", [uuid_or_missing(job_id, "job"), *params])
        estimates = shaped(cur.fetchall(), "estimate", principal)
        lines = _lines_of(cur, principal, [e["id"] for e in estimates])
    return [{**e, "labour": lines[e["id"]]} for e in estimates]


def _insert(principal: Principal, job_id: str, kind: str, description: str,
            amount: Decimal | None, labour: list[str]) -> dict[str, Any]:
    if not description.strip():
        raise Invalid("describe the work")
    job = _open_job(principal, job_id)
    status = "awaiting_customer" if amount is not None else "draft"
    tenant = tenant_of(principal)
    with connection().cursor() as cur:
        lines = _priced_lines(cur, tenant, job["garage"], labour)
        if amount is not None:
            amount += sum((line["amount"] for line in lines), Decimal(0))
        cur.execute(f"INSERT INTO estimates (id, tenant_id, garage, job_id, kind, description, "  # nosec B608
                    f"amount, status, raised_by) VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s) "
                    f"RETURNING {_ESTIMATE}",
                    (uuid.uuid4(), tenant_of(principal), job["garage"], job["id"], kind,
                     description.strip(), amount, status, principal.id))
        estimate = shaped(cur.fetchall(), "estimate", principal)[0]
        _save_lines(cur, tenant, uuid_or_missing(estimate["id"], "estimate"), lines)
        estimate["labour"] = _lines_of(cur, principal, [estimate["id"]])[estimate["id"]]
    return estimate


def _require_sms_reply(principal: Principal, estimate_id: str, verdict: str) -> None:
    """A decision recorded from SMS needs a reply to this estimate that the reply
    classifier read the same way (AGENT.md §10) — never the agent's own reading."""
    with connection().cursor() as cur:
        cur.execute("SELECT 1 FROM customer_messages WHERE estimate_id = %s AND tenant_id = %s "
                    "AND direction = 'in' AND verdict = %s",
                    (uuid_or_missing(estimate_id, "estimate"), tenant_of(principal), verdict))
        if cur.fetchone() is None:
            raise Refused(f"no SMS reply to this estimate was read as a clear {verdict!r} — "
                          "record it as the advisor after speaking to the customer")


def _discount(principal: Principal, estimate_id: str, pct: Decimal) -> dict[str, Any]:
    return _update(principal, estimate_id, "discount_pct = %s", [pct],
                   allowed=("draft", "awaiting_customer"))


def _update(principal: Principal, estimate_id: str, assignments: str, values: list[Any],
            *, allowed: tuple[str, ...]) -> dict[str, Any]:
    clause, params = visible(principal, "estimate")
    key = uuid_or_missing(estimate_id, "estimate")
    with connection().cursor() as cur:
        cur.execute(f"SELECT status, amount FROM estimates WHERE id = %s AND {clause} "  # nosec B608
                    "FOR UPDATE", [key, *params])
        current = one(list(cur.fetchall()), "estimate", estimate_id)
        if "approval_source" in assignments and current["amount"] is None:
            raise Refused("price the estimate before the customer decides on it")
        if current["status"] not in allowed:
            raise Refused(f"estimate is {current['status']} — this needs it {' or '.join(allowed)}")
        cur.execute(f"UPDATE estimates SET {assignments} WHERE id = %s RETURNING {_ESTIMATE}",  # nosec B608
                    [*values, key])
        return shaped(cur.fetchall(), "estimate", principal)[0]


def _open_job(principal: Principal, job_id: str) -> dict[str, Any]:
    clause, params = visible(principal, "job")
    with connection().cursor() as cur:
        cur.execute(f"SELECT id, garage, status FROM jobs WHERE id = %s AND {clause}",  # nosec B608
                    [uuid_or_missing(job_id, "job"), *params])
        job = one(list(cur.fetchall()), "job", job_id)
    if job["status"] in ("completed", "closed"):
        raise Refused(f"job is {job['status']} — estimates are for open work")
    return job


def _money(amount: float) -> Decimal:
    value = Decimal(str(amount)).quantize(Decimal("0.01"))
    if value < 0:
        raise Invalid("an amount cannot be negative")
    return value


def _percent(percent: float) -> Decimal:
    value = Decimal(str(percent))
    if not Decimal(0) <= value <= Decimal(100):
        raise Invalid("a discount is between 0 and 100 percent")
    return value
