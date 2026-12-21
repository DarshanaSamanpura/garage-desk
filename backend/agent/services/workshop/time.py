"""Time on a job — a person clocks on to a job and off again.

DERIVED FROM AGENT.md §5 (Bookings & jobs: ``job:clock_on``, ``job:clock_off``) and
Decision 80. One timer runs per person at a time (a partial unique index holds it
even under a race). Clocked time feeds the garage summary's hours and labour
revenue per clocked hour. Only an open or in-progress job takes time.
"""

from __future__ import annotations

import uuid
from typing import Any

from psycopg import errors

from agent.authz import Principal, requires
from agent.services.errors import Refused
from agent.services.workshop._scope import one, shaped, tenant_of, uuid_or_missing, visible
from agent.transactions import connection, transactional

_TIME = "id, garage, job_id, worker_id, started_at, stopped_at"
_WORKING = ("open", "in_progress")


@requires("job:clock_on", risk="write", entity="job_id", audit_fields=("id",))
@transactional
def clock_on(principal: Principal, job_id: str) -> dict[str, Any]:
    """Start your timer on a job. You can only be clocked on to one job at a time."""
    job = _working_job(principal, job_id)
    with connection().cursor() as cur:
        cur.execute("SELECT v.registration FROM job_time t JOIN jobs j ON j.id = t.job_id "
                    "JOIN vehicles v ON v.id = j.vehicle_id "
                    "WHERE t.worker_id = %s AND t.stopped_at IS NULL", (principal.id,))
        running = cur.fetchone()
        if running is not None:
            raise Refused(f"you are clocked on to {running['registration']} — clock off first")
        try:
            cur.execute(f"INSERT INTO job_time (id, tenant_id, garage, job_id, worker_id) "  # nosec B608
                        f"VALUES (%s, %s, %s, %s, %s) RETURNING {_TIME}",
                        (uuid.uuid4(), tenant_of(principal), job["garage"], job["id"], principal.id))
        except errors.UniqueViolation:
            raise Refused("you are already clocked on to a job — clock off first") from None
        return shaped(cur.fetchall(), "job", principal)[0]


@requires("job:clock_off", risk="write", entity="job_id", audit_fields=("id",))
@transactional
def clock_off(principal: Principal, job_id: str) -> dict[str, Any]:
    """Stop your timer on a job."""
    clause, params = visible(principal, "job")
    with connection().cursor() as cur:
        cur.execute(f"UPDATE job_time SET stopped_at = now() WHERE worker_id = %s "  # nosec B608
                    f"AND stopped_at IS NULL AND job_id = (SELECT id FROM jobs WHERE id = %s "
                    f"AND {clause}) RETURNING {_TIME}",
                    [principal.id, uuid_or_missing(job_id, "job"), *params])
        rows = cur.fetchall()
    if not rows:
        raise Refused("you are not clocked on to this job")
    return shaped(rows, "job", principal)[0]


def _minutes_on(cur: Any, job_id: Any) -> int:
    """Whole minutes clocked on a job so far, running timers included."""
    cur.execute("SELECT COALESCE(sum(EXTRACT(EPOCH FROM (COALESCE(stopped_at, now()) - "
                "started_at))), 0) AS s FROM job_time WHERE job_id = %s", (job_id,))
    row = cur.fetchone()
    return int((row["s"] if row else 0) // 60)


def _working_job(principal: Principal, job_id: str) -> dict[str, Any]:
    clause, params = visible(principal, "job")
    with connection().cursor() as cur:
        cur.execute(f"SELECT id, garage, status FROM jobs WHERE id = %s AND {clause}",  # nosec B608
                    [uuid_or_missing(job_id, "job"), *params])
        job = one(list(cur.fetchall()), "job", job_id)
    if job["status"] not in _WORKING:
        raise Refused(f"the job is {job['status']} — time goes on an open job only")
    return job
