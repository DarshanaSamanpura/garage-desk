"""CSV export and the weekly garage summary.

DERIVED FROM AGENT.md §5 (Documents & export: ``report:export_csv``; Reports:
``report:garage_summary`` — a garage's week: jobs, revenue, waiting work).

The CSV export reads through the list capabilities, so it shows exactly the rows
and columns the caller may see. The summary counts inside the caller's company and
garages (their row filters), and only what their groups let them read.
"""

from __future__ import annotations

import csv
import io
from collections.abc import Callable
from datetime import date, timedelta
from typing import Any

from agent import garage_day
from agent.authz import Principal, requires
from agent.paging import every
from agent.services.accounts import list_invoices
from agent.services.accounts._ledger import owed_filter, settled_sum
from agent.services.errors import Invalid
from agent.services.parts import list_stock
from agent.services.workshop import find_customers, list_jobs
from agent.services.workshop._scope import visible
from agent.transactions import connection, transactional

#: Each export reads every page of its list (Decision 95), not just the first.
_EXPORTS: dict[str, Callable[[Principal], list[dict[str, Any]]]] = {
    "jobs": lambda p: list(every(lambda page: list_jobs(p, limit=page.limit, cursor=page.cursor))),
    "invoices": lambda p: list(every(lambda page: list_invoices(p, "all", limit=page.limit, cursor=page.cursor))),
    "stock": lambda p: list(every(lambda page: list_stock(p, limit=page.limit, cursor=page.cursor))),
    "customers": lambda p: list(every(lambda page: find_customers(p, limit=page.limit, cursor=page.cursor))),
}


@requires("report:export_csv", risk="read")
@transactional
def export_csv(principal: Principal, report: str) -> dict[str, Any]:
    """A list as CSV: ``jobs`` (the board), ``invoices``, ``stock`` or ``customers``.
    Only the rows and columns you may see."""
    source = _EXPORTS.get(report)
    if source is None:
        raise Invalid(f"report is one of {', '.join(sorted(_EXPORTS))}")
    rows = source(principal)
    columns = sorted({key for row in rows for key in row if not isinstance(row[key], (list, dict))})
    buffer = io.StringIO()
    writer = csv.DictWriter(buffer, fieldnames=columns, extrasaction="ignore")
    writer.writeheader()
    writer.writerows(rows)
    return {"filename": f"{report}-{garage_day.today().isoformat()}.csv", "content_type": "text/csv",
            "content": buffer.getvalue(), "rows": len(rows)}


@requires("report:garage_summary", risk="read")
@transactional
def garage_summary(principal: Principal, week_of: str | None = None) -> dict[str, Any]:
    """A week in your garages (Monday to Sunday; ``week_of`` is any day in it, default this
    week): jobs opened, completed and closed; invoiced and collected by method; hours
    clocked on jobs and invoiced per clocked hour; jobs waiting on parts or the
    customer; overdue invoices."""
    monday = _monday(week_of)
    start, end = garage_day.start_of(monday), garage_day.start_of(monday + timedelta(days=7))
    jobs, jp = visible(principal, "job")
    invoices, ip = visible(principal, "invoice")
    with connection().cursor() as cur:
        cur.execute(f"SELECT count(*) FILTER (WHERE opened_at >= %s AND opened_at < %s) AS opened, "  # nosec B608
                    f"count(*) FILTER (WHERE completed_at >= %s AND completed_at < %s) AS completed, "
                    f"count(*) FILTER (WHERE closed_at >= %s AND closed_at < %s) AS closed, "
                    f"count(*) FILTER (WHERE status IN ('open', 'in_progress')) AS open_now "
                    f"FROM jobs WHERE {jobs}", [start, end, start, end, start, end, *jp])
        job_counts = dict(cur.fetchone() or {})
        cur.execute(f"SELECT COALESCE(sum(total), 0) AS invoiced, count(*) AS invoices FROM invoices "  # nosec B608
                    f"WHERE {invoices} AND issued_at >= %s AND issued_at < %s", [*ip, start, end])
        invoiced = dict(cur.fetchone() or {})
        cur.execute(f"SELECT method, COALESCE(sum(amount), 0) AS amount FROM invoice_entries "  # nosec B608
                    f"WHERE {invoices} AND kind = 'payment' AND recorded_at >= %s "
                    f"AND recorded_at < %s GROUP BY method", [*ip, start, end])
        collected = {r["method"]: float(r["amount"]) for r in cur.fetchall()}
        cur.execute(f"SELECT count(*) AS n FROM jobs WHERE {jobs} AND status = 'in_progress' AND "  # nosec B608
                    f"EXISTS (SELECT 1 FROM estimates e WHERE e.job_id = jobs.id "
                    f"AND e.status = 'awaiting_customer')", jp)
        awaiting_customer = (cur.fetchone() or {"n": 0})["n"]
        cur.execute(f"SELECT COALESCE(sum(EXTRACT(EPOCH FROM (COALESCE(stopped_at, now()) - "  # nosec B608
                    f"started_at))), 0) / 3600 AS hours FROM job_time WHERE started_at >= %s "
                    f"AND started_at < %s AND job_id IN (SELECT id FROM jobs WHERE {jobs})",
                    [start, end, *jp])
        hours = float((cur.fetchone() or {"hours": 0})["hours"])
        # counted here, within what the caller may see, not through part_request:list and
        # invoice:list, which finance and the service manager do not hold
        parts, pp = visible(principal, "part_request")
        cur.execute(f"SELECT count(*) AS n FROM part_requests WHERE {parts} "  # nosec B608
                    "AND status IN ('requested', 'on_order')", pp)
        waiting_on_parts = (cur.fetchone() or {"n": 0})["n"]
        cur.execute(f"SELECT count(*) AS n, COALESCE(sum(total - {settled_sum()}), 0) AS owed "  # nosec B608
                    f"FROM invoices WHERE {invoices} AND {owed_filter()} AND due_on < %s",
                    [*ip, garage_day.today()])
        overdue = dict(cur.fetchone() or {"n": 0, "owed": 0})
    invoiced_total = float(invoiced.get("invoiced") or 0)
    return {"week": f"{monday.isoformat()} to {(monday + timedelta(days=6)).isoformat()}",
            "jobs": job_counts, "invoiced": invoiced_total,
            "hours_clocked": round(hours, 2),
            # below an hour the ratio means nothing, and reads as a huge number (Decision 87)
            "invoiced_per_clocked_hour": round(invoiced_total / hours, 2) if hours >= 1 else None,
            "invoices_issued": invoiced.get("invoices", 0), "collected": collected,
            "waiting_on_parts": waiting_on_parts,
            "waiting_on_customer": awaiting_customer,
            "overdue_invoices": overdue["n"],
            "overdue_amount": round(float(overdue["owed"]), 2)}


def _monday(week_of: str | None) -> date:
    try:
        day = garage_day.parse_day(week_of, "week_of") if week_of else garage_day.today()
    except ValueError:
        raise Invalid("week_of is a date, YYYY-MM-DD") from None
    return day - timedelta(days=day.weekday())
