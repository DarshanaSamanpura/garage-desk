"""Bookings and the job card — from booking to a closed job.

DERIVED FROM AGENT.md §5 (Bookings & jobs; the job lifecycle).

booking → check-in (the job opens) → assigned → work recorded → completed →
closed. Each step is a capability, so each success is a business event an agent
seat can wake on (``booking.create.succeeded`` wakes Intake, §3). Prices are not
on the job card — they live on estimates — so a mechanic reading a job sees the
work, never the money.
"""

from __future__ import annotations

import uuid
from typing import Any

from agent import garage_day
from agent.authz import Principal, requires
from agent.paging import DEFAULT_LIMIT, Page
from agent.services.errors import Invalid, Refused
from agent.services.workshop._scope import (
    garage_for,
    one,
    paged,
    shaped,
    tenant_of,
    uuid_or_missing,
    visible,
)
from agent.services.workshop.labour import _planned
from agent.services.workshop.time import _minutes_on
from agent.transactions import connection, transactional

_JOB = ("id, garage, booking_id, customer_id, vehicle_id, complaint, notes, status, "
        "assigned_to, mileage_in_km, opened_at, completed_at, closed_at, "
        "(SELECT registration FROM vehicles v WHERE v.id = jobs.vehicle_id) AS registration, "
        "(SELECT make || ' ' || model FROM vehicles v WHERE v.id = jobs.vehicle_id) AS vehicle, "
        "(SELECT name FROM customers c WHERE c.id = jobs.customer_id) AS customer_name, "
        "advisor_id, (SELECT email FROM users u WHERE u.id::text = jobs.advisor_id) AS advisor, "
        "promised_at")
_BOOKING = "id, garage, customer_id, vehicle_id, due_at, complaint, status"


@requires("booking:create", risk="write", entity_from_result="id", audit_fields=("id", "garage"))
@transactional
def create_booking(principal: Principal, vehicle_id: str, due_at: str,
                   complaint: str = "") -> dict[str, Any]:
    """Book a vehicle in for a date and time, with what the customer reports. A time
    without an offset is the garage's local time, as for a promise."""
    vehicle = _vehicle(principal, vehicle_id)
    garage = garage_for(principal, "booking", vehicle["garage"])
    with connection().cursor() as cur:
        cur.execute(f"INSERT INTO bookings (id, tenant_id, garage, customer_id, vehicle_id, "  # nosec B608
                    f"due_at, complaint) VALUES (%s, %s, %s, %s, %s, %s, %s) "
                    f"RETURNING {_BOOKING}",
                    (uuid.uuid4(), tenant_of(principal), garage, vehicle["customer_id"],
                     vehicle["id"], garage_day.moment(due_at), complaint.strip()))
        return shaped(cur.fetchall(), "booking", principal)[0]


@requires("booking:list", risk="read")
@transactional
def list_bookings(principal: Principal, day: str | None = None, limit: int = DEFAULT_LIMIT, cursor: str | None = None) -> Page:
    """Bookings still to arrive, soonest first — for one day (YYYY-MM-DD) or from today on."""
    clause, params = visible(principal, "booking")
    due_on = garage_day.day_of("due_at")
    when = f"{due_on} = %s" if day else f"{due_on} >= %s"
    return paged(principal, "booking",
                 f"SELECT {_BOOKING}{{keys}} FROM bookings WHERE {clause} AND status = 'booked' "  # nosec B608
                 f"AND {when}", [*params, garage_day.parse_day(day) if day else garage_day.today()],
                 (("due_at", "timestamptz"), ("id", "uuid")), limit, cursor)


@requires("job:check_in", risk="write", entity_from_result="id", audit_fields=("id", "garage"))
@transactional
def check_in(principal: Principal, vehicle_id: str, complaint: str = "",
             mileage_in_km: int | None = None, booking_id: str | None = None) -> dict[str, Any]:
    """The car has arrived: open its job card, from its booking or as a walk-in. Whoever
    checks it in is the job's advisor."""
    vehicle = _vehicle(principal, vehicle_id)
    garage = garage_for(principal, "job", vehicle["garage"])
    booking = _claim_booking(principal, booking_id, vehicle["id"]) if booking_id else None
    reported = complaint.strip() or (booking["complaint"] if booking else "")
    with connection().cursor() as cur:
        cur.execute(f"INSERT INTO jobs (id, tenant_id, garage, booking_id, customer_id, "  # nosec B608
                    f"vehicle_id, complaint, mileage_in_km, advisor_id) "
                    f"VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s) RETURNING {_JOB}",
                    (uuid.uuid4(), tenant_of(principal), garage,
                     booking["id"] if booking else None, vehicle["customer_id"], vehicle["id"],
                     reported, mileage_in_km, principal.id))
        job = shaped(cur.fetchall(), "job", principal)[0]
        if mileage_in_km is not None:
            cur.execute("UPDATE vehicles SET mileage_km = GREATEST(COALESCE(mileage_km, 0), %s) "
                        "WHERE id = %s", (mileage_in_km, vehicle["id"]))
    return job


@requires("job:read", risk="read", entity="job_id")
@transactional
def get_job(principal: Principal, job_id: str) -> dict[str, Any]:
    """One job card: the vehicle, the complaint, who has it, its planned labour from the
    standard labour list, and the work recorded."""
    job = _job(principal, job_id)
    with connection().cursor() as cur:
        cur.execute("SELECT id, estimate_id, kind, description, quantity, recorded_by, recorded_at "
                    "FROM job_lines WHERE job_id = %s AND tenant_id = %s ORDER BY recorded_at",
                    (job["id"], tenant_of(principal)))
        job["lines"] = shaped(cur.fetchall(), "job", principal)
        job["clocked_minutes"] = _minutes_on(cur, job["id"])
        job["planned_labour"] = _planned(cur, principal, job["id"])
    return job


@requires("job:list", risk="read")
@transactional
def list_jobs(principal: Principal, status: str | None = None, limit: int = DEFAULT_LIMIT, cursor: str | None = None) -> Page:
    """Jobs on the board, oldest first — all that are not closed, or those in one status."""
    clause, params = visible(principal, "job")
    which = "status = %s" if status else "status <> 'closed'"
    return paged(principal, "job", f"SELECT {_JOB}{{keys}} FROM jobs WHERE {clause} AND {which}",  # nosec B608
                 [*params, *([status] if status else [])], (("opened_at", "timestamptz"), ("id", "uuid")),
                 limit, cursor)


@requires("job:draft", risk="write", entity="job_id", audit_fields=("id",))
@transactional
def draft_job_card(principal: Principal, job_id: str, notes: str) -> dict[str, Any]:
    """Write the job card's working notes — what to check and do, from the complaint
    and the vehicle's history. Replaces the notes; does not assign or price."""
    return _set(principal, job_id, "notes = %s", [notes.strip()], allowed=("open", "in_progress"))


@requires("job:assign", risk="write", entity="job_id", audit_fields=("id", "assigned_to"))
@transactional
def assign_job(principal: Principal, job_id: str, mechanic: str) -> dict[str, Any]:
    """Give the job to a mechanic (by name); it is then in progress."""
    if not mechanic.strip():
        raise Invalid("name the mechanic")
    return _set(principal, job_id, "assigned_to = %s, status = 'in_progress'",
                [mechanic.strip()], allowed=("open", "in_progress"))


@requires("job:record_work", risk="write", entity="job_id", audit_fields=("id",))
@transactional
def record_work(principal: Principal, job_id: str, description: str, kind: str = "labour",
                estimate_id: str | None = None) -> dict[str, Any]:
    """Record work done on the job (labour, a part fitted, or a note). Work under a
    supplementary estimate is refused until the customer has approved it."""
    if kind not in ("labour", "part", "note"):
        raise Invalid("kind is labour, part or note")
    job = _job(principal, job_id)
    if job["status"] != "in_progress":
        raise Refused(f"job is {job['status']} — work is recorded while it is in progress")
    if estimate_id is not None:
        _require_approved(principal, job["id"], estimate_id)
    with connection().cursor() as cur:
        cur.execute("INSERT INTO job_lines (id, tenant_id, job_id, estimate_id, kind, description, "
                    "recorded_by) VALUES (%s, %s, %s, %s, %s, %s, %s)",
                    (uuid.uuid4(), tenant_of(principal), job["id"], estimate_id, kind,
                     description.strip(), principal.id))
    return job


@requires("job:promise", risk="write", entity="job_id", audit_fields=("id", "promised_at"))
@transactional
def promise_job(principal: Principal, job_id: str, promised_at: str) -> dict[str, Any]:
    """Set or change when the customer was told the car would be ready (ISO 8601)."""
    return _set(principal, job_id, "promised_at = %s", [garage_day.moment(promised_at)],
                allowed=("open", "in_progress"))


@requires("job:complete", risk="write", entity="job_id", audit_fields=("id", "status"))
@transactional
def complete_job(principal: Principal, job_id: str) -> dict[str, Any]:
    """The work is done; the car is ready for the customer."""
    return _set(principal, job_id, "status = 'completed', completed_at = now()", [],
                allowed=("in_progress",))


@requires("job:close", risk="write", entity="job_id", audit_fields=("id", "status"))
@transactional
def close_job(principal: Principal, job_id: str) -> dict[str, Any]:
    """The customer has collected the car; the job is finished. It must be invoiced and
    settled — paid, credited or written off."""
    _require_settled(principal, job_id)
    return _set(principal, job_id, "status = 'closed', closed_at = now()", [],
                allowed=("completed",))


def _require_settled(principal: Principal, job_id: str) -> None:
    from agent.services.accounts._ledger import balances

    with connection().cursor() as cur:
        cur.execute("SELECT id FROM invoices WHERE job_id = %s AND tenant_id = %s",
                    (uuid_or_missing(job_id, "job"), tenant_of(principal)))
        invoice = cur.fetchone()
    if invoice is None:
        raise Refused("invoice the job before closing it")
    if balances([invoice["id"]])[invoice["id"]] > 0:
        raise Refused("the invoice is not settled yet — take the payment first")


def _set(principal: Principal, job_id: str, assignments: str, values: list[Any],
         *, allowed: tuple[str, ...]) -> dict[str, Any]:
    job = _job(principal, job_id)
    if job["status"] not in allowed:
        raise Refused(f"job is {job['status']} — this needs it {' or '.join(allowed)}")
    clause, params = visible(principal, "job")
    with connection().cursor() as cur:
        cur.execute(f"UPDATE jobs SET {assignments} WHERE id = %s AND {clause} "  # nosec B608
                    f"RETURNING {_JOB}", [*values, job["id"], *params])
        return shaped(cur.fetchall(), "job", principal)[0]


def _job(principal: Principal, job_id: str) -> dict[str, Any]:
    clause, params = visible(principal, "job")
    with connection().cursor() as cur:
        cur.execute(f"SELECT {_JOB} FROM jobs WHERE id = %s AND {clause} FOR UPDATE",  # nosec B608
                    [uuid_or_missing(job_id, "job"), *params])
        return one(shaped(cur.fetchall(), "job", principal), "job", job_id)


def _vehicle(principal: Principal, vehicle_id: str) -> dict[str, Any]:
    clause, params = visible(principal, "vehicle")
    with connection().cursor() as cur:
        cur.execute(f"SELECT id, garage, customer_id FROM vehicles WHERE id = %s AND {clause}",  # nosec B608
                    [uuid_or_missing(vehicle_id, "vehicle"), *params])
        return one(shaped(cur.fetchall(), "vehicle", principal), "vehicle", vehicle_id)


def _claim_booking(principal: Principal, booking_id: str, vehicle_id: str) -> dict[str, Any]:
    clause, params = visible(principal, "booking")
    with connection().cursor() as cur:
        cur.execute(f"UPDATE bookings SET status = 'checked_in' WHERE id = %s AND {clause} "  # nosec B608
                    f"AND vehicle_id = %s AND status = 'booked' RETURNING {_BOOKING}",
                    [uuid_or_missing(booking_id, "booking"), *params, vehicle_id])
        return one(shaped(cur.fetchall(), "booking", principal), "booking", booking_id)


def _require_approved(principal: Principal, job_id: str, estimate_id: str) -> None:
    with connection().cursor() as cur:
        cur.execute("SELECT kind, status FROM estimates WHERE id = %s AND job_id = %s "
                    "AND tenant_id = %s", (uuid_or_missing(estimate_id, "estimate"), job_id,
                                           tenant_of(principal)))
        row = one(list(cur.fetchall()), "estimate", estimate_id)
    if row["kind"] == "supplementary" and row["status"] != "approved":
        raise Refused("the customer has not approved this extra work yet — "
                      "it cannot start until they do")

