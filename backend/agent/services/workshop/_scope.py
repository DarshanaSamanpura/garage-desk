"""Tenant and garage scoping shared by every workshop query.

DERIVED FROM AGENT.md §3 (two companies, garages inside them) and §10 (Access &
visibility; garage boundary as a principal-scope row restriction).

Every read and write here goes through three rules, in one place so no query can
forget one:

* **tenant** — a record belongs to the caller's company or it does not exist;
* **garage** — the caller's row filter on the resource (``garage = <g>`` on a
  garage seat) is compiled into the SQL, so a Jaffna seat never sees Colombo;
* **columns** — what the caller's groups hide is stripped from what comes back.

Lists come a page at a time through Cradle's ``agent/paging.py`` (``paged`` below;
Decision 95), so no list stops silently at a fixed number of rows.

The row filter names the column ``garage`` unqualified, so a filtered query
selects from one table and reads any other table only in a scalar subquery.
"""

from __future__ import annotations

from collections.abc import Callable, Iterable, Mapping, Sequence
from datetime import date, datetime
from decimal import Decimal
from typing import Any
from uuid import UUID

from agent import garage_day, paging
from agent.authz import Principal
from agent.authz.permissions import compile_filter, project
from agent.paging import DEFAULT_LIMIT, Page, PageRequest
from agent.services.errors import Invalid, NotFound, Refused
from agent.transactions import connection


def tenant_of(principal: Principal) -> str:
    """The caller's company. Garage Desk is multi-tenant: no tenant, no records."""
    if principal.tenant_id is None:
        raise Refused("you belong to no company yet — ask your administrator for an invitation")
    return principal.tenant_id


def visible(principal: Principal, resource: str) -> tuple[str, list[Any]]:
    """``tenant_id = … AND <row filter>`` for ``resource``, with its parameters."""
    clause, params = "tenant_id = %s", [tenant_of(principal)]
    permissions = principal.permissions
    row_filter = None if permissions is None else permissions.filter_for(resource)
    extra, extra_params = compile_filter(row_filter)
    if extra:
        clause, params = f"{clause} AND {extra}", params + extra_params
    return clause, params


def garage_for(principal: Principal, resource: str, requested: str | None) -> str:
    """The garage a new record goes in.

    A garage seat writes into its own garage; a company role names one. Either
    way the garage must pass the caller's row filter, so nobody creates records
    they could not then read."""
    permissions = principal.permissions
    row_filter = None if permissions is None else permissions.filter_for(resource)
    garage = requested if requested is not None else _only_garage(row_filter)
    if garage is None:
        raise Invalid("say which garage this is for")
    if row_filter is not None and not row_filter.admits({"garage": garage}):
        raise NotFound("garage", garage)
    with connection().cursor() as cur:
        cur.execute("SELECT 1 FROM garages WHERE tenant_id = %s AND garage = %s",
                    (tenant_of(principal), garage))
        if cur.fetchone() is None:  # say so, rather than fail on the foreign key (Decision 86)
            raise Invalid(f"{garage} is not one of your company's garages — "
                          "an administrator defines the garages first")
    return garage


def _only_garage(row_filter: Any) -> str | None:
    if row_filter is None:
        return None
    pinned = {p.value for p in row_filter.required if p.field == "garage" and p.op == "eq"}
    return next(iter(pinned)) if len(pinned) == 1 else None


def shaped(rows: Iterable[Mapping[str, Any]], resource: str, principal: Principal) -> list[dict[str, Any]]:
    """Rows as plain JSON-ready dicts, minus the columns the caller may not see."""
    plain = [{k: _plain(v) for k, v in row.items()} for row in rows]
    permissions = principal.permissions
    return plain if permissions is None else project(plain, resource, permissions)


def one(rows: list[dict[str, Any]], what: str, identifier: str) -> dict[str, Any]:
    if not rows:
        raise NotFound(what, identifier)
    return rows[0]


def uuid_or_missing(value: str, what: str) -> UUID:
    """Parse an id; a malformed one reads as not found, like a missing one."""
    try:
        return UUID(str(value))
    except ValueError:
        raise NotFound(what, value) from None


def _plain(value: Any) -> Any:
    if isinstance(value, UUID):
        return str(value)
    if isinstance(value, datetime):
        return garage_day.local(value).isoformat()
    if isinstance(value, date):
        return value.isoformat()
    if isinstance(value, Decimal):
        return float(value)
    return value


#: The sort key of a list by name, for ``paged``.
BY_NAME = (("name", "text"), ("id", "uuid"))


def newest(column: str) -> tuple[str, str]:
    """A sort column for ``paged``, newest first: Cradle's keyset compares ascending,
    so a time sorts descending as its negated epoch."""
    return f"-EXTRACT(EPOCH FROM {column})", "numeric"


def paged(principal: Principal, resource: str, sql: str, params: Sequence[Any],
          columns: Sequence[tuple[str, str]], limit: int = DEFAULT_LIMIT, cursor: str | None = None,
          extend: Callable[[list[dict[str, Any]]], list[dict[str, Any]]] | None = None) -> Page:
    """One page of a list: ``{"items", "next_cursor"}`` (Cradle #78, Decision 95).

    ``sql`` is ``SELECT <columns>{keys} FROM <table> WHERE <conditions>``, ending in its
    ``WHERE``; ``columns`` is the sort key, each a ``(sql_expression, postgres_type)``
    pair, ascending, never NULL, ending with the id. ``extend`` adds to the rows before
    the caller's hidden columns are stripped."""
    page = PageRequest(limit=limit, cursor=cursor or None)
    rest, rest_params = paging.tail(columns, page)
    with connection().cursor() as cur:
        cur.execute(sql.replace("{keys}", paging.sort_keys(columns)) + rest,  # nosec B608 - the caller's SQL
                    [*params, *rest_params])
        rows = cur.fetchall()
    shown = rows[: page.limit]
    more = len(rows) > page.limit and bool(shown)
    plain = [{k: v for k, v in row.items() if not k.startswith("_k")} for row in shown]
    return {"items": shaped(extend(plain) if extend else plain, resource, principal),
            "next_cursor": paging.encode_cursor(paging.row_key(shown[-1])) if more else None}
