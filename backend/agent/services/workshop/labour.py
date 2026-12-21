"""The standard labour list — what the garage charges labour by.

DERIVED FROM AGENT.md §5 (Labour list; Estimates), §3 (Intake plans a job's labour from
the list) and Decision 97.

One list of operations per company — a code, a name and standard hours — and an hourly
rate per garage. A job's **planned labour** names operations from the list (Intake drafts
it; an advisor changes it). An estimate's **labour lines** copy the operation and the
garage's rate as priced (``estimates.py``), so a later change to the list or the rate never
changes an estimate. Rates are their own resource: workshop roles read the list but hold
no ``labour_rate:list``, and the garage boundary filters ``labour_rate`` like any garage record.
"""

from __future__ import annotations

import re
import uuid
from decimal import Decimal, InvalidOperation
from typing import Any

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
from agent.transactions import connection, transactional

_OPERATION = "id, code, name, hours, retired, updated_at"
_BY_CODE = (("code", "text"), ("id", "uuid"))
_CODE = re.compile(r"^[A-Z0-9][A-Z0-9-]{0,15}$")
_RATE = ("garage, name, (SELECT rate FROM labour_rates r WHERE r.tenant_id = garages.tenant_id "
         "AND r.garage = garages.garage) AS rate, (SELECT set_at FROM labour_rates r WHERE "
         "r.tenant_id = garages.tenant_id AND r.garage = garages.garage) AS set_at")


@requires("labour:list", risk="read")
@transactional
def list_labour(principal: Principal, query: str = "", include_retired: bool = False,
                limit: int = DEFAULT_LIMIT, cursor: str | None = None) -> Page:
    """The company's standard labour list, by code: each operation's code, name and
    standard hours. ``query`` narrows it by code or name; retired operations only when asked."""
    conditions, params = ["tenant_id = %s"], [tenant_of(principal)]
    if not include_retired:
        conditions.append("NOT retired")
    if query.strip():
        like = f"%{query.strip()}%"
        conditions.append("(code ILIKE %s OR name ILIKE %s)")
        params += [like, like]
    return paged(principal, "labour",
                 f"SELECT {_OPERATION}{{keys}} FROM labour_operations WHERE {' AND '.join(conditions)}",  # nosec B608
                 params, _BY_CODE, limit, cursor)


@requires("labour:manage", risk="write", entity_from_result="id", audit_fields=("code", "hours", "retired"))
@transactional
def save_labour_operation(principal: Principal, code: str, name: str, hours: float,
                          retired: bool = False) -> dict[str, Any]:
    """Add an operation to the standard labour list, or change one by its code: its name,
    its standard hours, or whether it is retired. A retired operation can no longer be
    planned or priced; estimates already priced keep it."""
    key, label = code.strip().upper(), name.strip()
    if not _CODE.match(key):
        raise Invalid("a labour code is up to 16 capital letters, digits and -, e.g. BRK-01")
    if not label:
        raise Invalid("name the operation")
    with connection().cursor() as cur:
        cur.execute(f"INSERT INTO labour_operations (id, tenant_id, code, name, hours, retired) "  # nosec B608
                    f"VALUES (%s, %s, %s, %s, %s, %s) ON CONFLICT (tenant_id, code) DO UPDATE SET "
                    f"name = EXCLUDED.name, hours = EXCLUDED.hours, retired = EXCLUDED.retired, "
                    f"updated_at = now() RETURNING {_OPERATION}",
                    (uuid.uuid4(), tenant_of(principal), key, label, _hours(hours), retired))
        return shaped(cur.fetchall(), "labour", principal)[0]


@requires("labour_rate:list", risk="read")
@transactional
def list_labour_rates(principal: Principal, limit: int = DEFAULT_LIMIT, cursor: str | None = None) -> Page:
    """Each garage's hourly labour rate (none until it is set), by garage."""
    clause, params = visible(principal, "labour_rate")
    return paged(principal, "labour_rate", f"SELECT {_RATE}{{keys}} FROM garages WHERE {clause}",  # nosec B608
                 params, (("garage", "text"),), limit, cursor)


@requires("labour_rate:set", risk="write", audit_fields=("garage", "rate"))
@transactional
def set_labour_rate(principal: Principal, garage: str, rate: float) -> dict[str, Any]:
    """Set a garage's hourly labour rate, which estimates price labour at from now on.
    A garage seat sets only its own garage's rate."""
    key = garage_for(principal, "labour_rate", garage)
    with connection().cursor() as cur:
        cur.execute("INSERT INTO labour_rates (tenant_id, garage, rate, set_by) VALUES (%s, %s, %s, %s) "
                    "ON CONFLICT (tenant_id, garage) DO UPDATE SET rate = EXCLUDED.rate, "
                    "set_by = EXCLUDED.set_by, set_at = now() RETURNING garage, rate, set_at",
                    (tenant_of(principal), key, _money(rate), principal.id))
        return shaped(cur.fetchall(), "labour_rate", principal)[0]


@requires("job:plan_labour", risk="write", entity="job_id", audit_fields=("job_id",))
@transactional
def plan_labour(principal: Principal, job_id: str, codes: list[str]) -> dict[str, Any]:
    """Set a job card's planned labour: the operations from the standard labour list, by
    code, that the job is expected to need. Replaces what was planned; an empty list clears
    it. Only codes on the list; the advisor prices from it."""
    job = _open_job(principal, job_id)
    tenant = tenant_of(principal)
    with connection().cursor() as cur:
        operations = _operations(cur, tenant, codes)
        cur.execute("DELETE FROM job_planned_labour WHERE job_id = %s", (job["id"],))
        for op in operations:
            cur.execute("INSERT INTO job_planned_labour (id, tenant_id, job_id, operation_id, planned_by, "
                        "by_agent) VALUES (%s, %s, %s, %s, %s, %s)",
                        (uuid.uuid4(), tenant, job["id"], op["id"], principal.id, principal.is_agent))
        return {"job_id": str(job["id"]), "planned_labour": _planned(cur, principal, str(job["id"]))}


def _planned(cur: Any, principal: Principal, job_id: str) -> list[dict[str, Any]]:
    """A job's planned labour, as ``get_job`` shows it."""
    cur.execute("SELECT o.code, o.name, o.hours, o.retired, p.by_agent, p.planned_at "
                "FROM job_planned_labour p JOIN labour_operations o ON o.id = p.operation_id "
                "WHERE p.job_id = %s AND p.tenant_id = %s ORDER BY o.code",
                (job_id, tenant_of(principal)))
    return shaped(cur.fetchall(), "job", principal)


def _priced_lines(cur: Any, tenant: str, garage: str, codes: list[str]) -> list[dict[str, Any]]:
    """Labour lines for an estimate: each operation's hours at the garage's rate."""
    operations = _operations(cur, tenant, codes)
    if not operations:
        return []
    cur.execute("SELECT rate FROM labour_rates WHERE tenant_id = %s AND garage = %s", (tenant, garage))
    row = cur.fetchone()
    if row is None:
        raise Refused(f"{garage} has no labour rate yet — the Garage Manager sets it on the labour list")
    rate = row["rate"]
    return [{**op, "rate": rate, "amount": (op["hours"] * rate).quantize(Decimal("0.01"))}
            for op in operations]


def _save_lines(cur: Any, tenant: str, estimate_id: Any, lines: list[dict[str, Any]]) -> None:
    cur.execute("DELETE FROM estimate_labour WHERE estimate_id = %s", (estimate_id,))
    for position, line in enumerate(lines):
        cur.execute("INSERT INTO estimate_labour (id, tenant_id, estimate_id, operation_id, code, name, "
                    "hours, rate, amount, position) VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s)",
                    (uuid.uuid4(), tenant, estimate_id, line["id"], line["code"], line["name"],
                     line["hours"], line["rate"], line["amount"], position))


def _lines_of(cur: Any, principal: Principal, estimate_ids: list[str]) -> dict[str, list[dict[str, Any]]]:
    """Each estimate's labour lines as priced. Under ``estimate``, so the columns a
    workshop role may not see (rate, amount) are stripped as the estimate's are."""
    if not estimate_ids:
        return {}
    cur.execute("SELECT estimate_id, code, name, hours, rate, amount FROM estimate_labour "
                "WHERE estimate_id = ANY(%s) AND tenant_id = %s ORDER BY position",
                ([uuid_or_missing(i, "estimate") for i in estimate_ids], tenant_of(principal)))
    lines: dict[str, list[dict[str, Any]]] = {i: [] for i in estimate_ids}
    for row in shaped(cur.fetchall(), "estimate", principal):
        lines[row.pop("estimate_id")].append(row)
    return lines


def _operations(cur: Any, tenant: str, codes: list[str]) -> list[dict[str, Any]]:
    """The live operations ``codes`` name, in the order given, each once; any code not on
    the list (or retired) is refused, naming them all."""
    wanted = list(dict.fromkeys(str(c).strip().upper() for c in codes if str(c).strip()))
    if not wanted:
        return []
    cur.execute("SELECT id, code, name, hours FROM labour_operations WHERE tenant_id = %s "
                "AND code = ANY(%s) AND NOT retired", (tenant, wanted))
    found = {row["code"]: row for row in cur.fetchall()}
    missing = [c for c in wanted if c not in found]
    if missing:
        raise Invalid(f"not on the standard labour list: {', '.join(missing)}")
    return [found[c] for c in wanted]


def _open_job(principal: Principal, job_id: str) -> dict[str, Any]:
    clause, params = visible(principal, "job")
    with connection().cursor() as cur:
        cur.execute(f"SELECT id, status FROM jobs WHERE id = %s AND {clause}",  # nosec B608
                    [uuid_or_missing(job_id, "job"), *params])
        job = one(list(cur.fetchall()), "job", job_id)
    if job["status"] not in ("open", "in_progress"):
        raise Refused(f"job is {job['status']} — labour is planned while the job is open")
    return job


def _hours(hours: float) -> Decimal:
    value = _decimal(hours, "hours")
    if not Decimal(0) < value <= Decimal(100):
        raise Invalid("standard hours are more than 0 and at most 100")
    return value


def _money(amount: float) -> Decimal:
    value = _decimal(amount, "a rate")
    if value < 0:
        raise Invalid("a rate cannot be negative")
    return value


def _decimal(value: float, what: str) -> Decimal:
    try:
        return Decimal(str(value)).quantize(Decimal("0.01"))
    except InvalidOperation:
        raise Invalid(f"{what} must be a number") from None
