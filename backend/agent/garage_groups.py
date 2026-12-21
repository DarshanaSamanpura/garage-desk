"""Garage Desk's roles as groups — the reviewable record behind AGENT.md §10 →
Roles and groups, applied to each company by ``scripts/garage_groups.py``.

DERIVED FROM AGENT.md §10 (Roles and groups, Access & visibility, Change policy).

Each group is a name, its capabilities (exact keys or ``resource:*`` patterns,
matched against the live registry), any it withholds from what those patterns name,
and the columns it hides, per resource. The
garage boundary is not here: it is a principal-scope row restriction on each garage
seat, set when the chart is imported (Major Task 4).
"""

from __future__ import annotations

from dataclasses import dataclass, field
from typing import Any

from agent.paging import PageRequest, every


@dataclass(frozen=True)
class GroupSpec:
    name: str
    description: str
    capabilities: tuple[str, ...]
    hidden: dict[str, tuple[str, ...]] = field(default_factory=dict)
    withheld: tuple[str, ...] = ()


_CONTACT = ("customer:email", "customer:sms", "customer:notify_ready", "customer_message:list",
            "customer_message:classify_reply", "customer_message:receive")
_JOBS = ("job:check_in", "job:read", "job:list", "job:draft", "job:assign", "job:complete",
         "job:close", "job:record_work", "job:request_parts", "job:clock_on", "job:clock_off",
         "job:promise", "job:plan_labour")
#: Stop, resume and watch an agent (Decision 101), ask whether an action would be allowed, and
#: see and withdraw what people corrected (Decision 102): every manager, for the agents beneath
#: them, and every person, for their own assistant. A whole company's stop, the choice at the
#: tokens cap and rules (org_agent:preauthorize) stay with tenant_admins alone. Setting and
#: drafting an agent's memory instructions go the same way (Decision 108).
_AGENT_CONTROL = ("org_agent:stop", "org_agent:resume", "org_agent:read_activity", "org_agent:list_runs",
                  "org_agent:dry_run", "org_agent:list_corrections", "org_agent:withdraw_correction",
                  "org_agent:set_memory", "org_agent:draft_memory")
_ORG_BENEATH = ("org_chart:read", "org_position:*", "org_holder:*", "org_agent:create",
                "org_agent:converse", "org_agent:chat", "org_agent:list", "org_agent:read",
                "org_agent:read_briefing", "org_agent:read_spend", "org_agent:delegate", "org_agent:revoke", "org_agent:move",
                "org_agent:preview_move", "org_agent:retire", "org_agent:subscribe",
                "org_agent:unsubscribe", "org_agent:set_condition", "org_agent:set_budget",
                "org_agent:set_deadline", "org_agent:set_layer", "org_agent:set_description",
                *_AGENT_CONTROL, "org_schedule:*", "org_process:*")
# The Screen Assistant's panel (Decision 105): every person who works in the system; it
# reads only what the person asking may see, so it opens nothing new
_SCREEN = ("org_screen_assistant:ask",)
_PRICES_ON_STOCK = ("cost_price", "sell_price")
_ESTIMATE_MONEY = ("amount", "discount_pct", "rate")  # rate: an estimate's labour lines (Decision 97)

GROUPS: tuple[GroupSpec, ...] = (
    # Holds every capability: an administrator grants only what they hold
    # (AUTHORIZATION.md §6a), and the CEO/Owner answers for the whole company (§3).
    GroupSpec("tenant_admins", "Company administrator: everything — access, the whole chart, "
              "pre-authorization, refunds, credit notes, write-offs, supplier payments.", ("*",)),
    GroupSpec("company_managers", "Service across the company's garages.",
              ("customer:*", "vehicle:*", "booking:*", *_JOBS, "estimate:*", *_CONTACT,
               "labour:*", "labour_rate:*", "stock:read", "part_request:list", "purchase_order:read", "purchase_order:list",
               "invoice:read", "invoice:list", "document:render_pdf", "report:*", *_ORG_BENEATH, *_SCREEN)),
    GroupSpec("finance", "Invoices, payments, receivables, supplier bills and cash-ups across "
              "the company.",
              ("invoice:*", "payment:take", "cashup:*", "supplier_bill:*", "payable:pay", "customer:read",
               "customer:list", "customer:send_statement", "customer_message:list",
               "document:render_pdf", "report:*", *_ORG_BENEATH, *_SCREEN)),
    GroupSpec("garage_managers", "Runs one garage: everything its advisors, foremen and "
              "storekeepers do, large discounts, the cash-up and its part of the chart.",
              ("customer:*", "vehicle:*", "booking:*", *_JOBS, "estimate:*", *_CONTACT,
               "invoice:issue", "invoice:read", "invoice:list", "payment:take", "cashup:*",
               "labour:list", "labour_rate:*", "stock:*", "part_request:list", "supplier:*", "purchase_order:*",
               "supplier_bill:upload", "supplier_bill:read_document", "supplier_bill:record",
               "supplier_bill:enter", "supplier_bill:list", "supplier_bill:list_documents",
               "supplier_bill:view_document", "document:render_pdf", "report:*", *_ORG_BENEATH,
               *_SCREEN)),
    GroupSpec("advisors", "Front desk: customers, bookings, jobs, estimates (discounts up to "
              "10%), invoices and payments at collection, customer contact.",
              ("customer:*", "vehicle:*", "booking:*", *_JOBS, "estimate:create",
               "estimate:create_supplementary", "estimate:price", "estimate:list", "estimate:read",
               "estimate:attach_photo", "estimate:view_photo",
               "estimate:apply_discount", "estimate:record_customer_approval", *_CONTACT,
               "labour:list", "labour_rate:list", "invoice:issue", "invoice:read", "invoice:list", "payment:take", "stock:read",
               "part_request:list", "document:render_pdf", "report:export_csv", *_SCREEN),
              {"stock": ("cost_price",), "supplier": ("terms",)}),
    GroupSpec("foremen", "Workshop lead: assigns jobs, records work, raises extra work.",
              ("job:read", "job:list", "job:assign", "job:promise", "job:record_work",
               "job:request_parts", "job:clock_on", "job:clock_off", "stock:read", "part_request:list",
               "labour:list",
               "estimate:create_supplementary", "estimate:list", "estimate:read",
               "estimate:attach_photo", "estimate:view_photo", *_SCREEN),
              {"estimate": _ESTIMATE_MONEY, "stock": _PRICES_ON_STOCK}),
    GroupSpec("mechanics", "Works the job card: records work, asks for parts, reports extra work.",
              ("job:read", "job:list", "job:record_work", "job:request_parts", "job:clock_on",
               "job:clock_off", "stock:read", "labour:list", "estimate:create_supplementary", "estimate:list",
               "estimate:read", "estimate:attach_photo", "estimate:view_photo", *_SCREEN),
              {"estimate": _ESTIMATE_MONEY, "stock": _PRICES_ON_STOCK}),
    GroupSpec("storekeepers", "Garage stock, purchase orders and supplier bills.",
              ("stock:*", "part_request:list", "supplier:*", "purchase_order:*", "job:read",
               "supplier_bill:upload", "supplier_bill:read_document", "supplier_bill:record",
               "supplier_bill:enter", "supplier_bill:list", "supplier_bill:list_documents",
               "supplier_bill:view_document", *_SCREEN)),
    # The panel's ask is a read, but not the vendor's: it can save nothing a fill writes, and
    # its questions would teach the company's shared Screen Assistant (Decision 105)
    GroupSpec("vendor_support", "Read-only support account, invited and removable by the "
              "company's administrator.", ("@read",),
              # every read but the Assistant panel and drafting an agent's memory, which asks
              # the setup assistant's model: it manages no agent (Decisions 105, 108)
              withheld=(*_SCREEN, "org_agent:draft_memory")),
    GroupSpec("assistant_owners", "Every person except vendor support: their inbox, and "
              "personal assistants beneath their own seat.",
              ("inbox:*", "org_agent:create", "org_agent:converse", "org_agent:chat",
               "org_agent:list", "org_agent:read", "org_agent:read_briefing", "org_agent:delegate", "org_agent:revoke",
               "org_agent:subscribe", "org_agent:unsubscribe", "org_agent:set_condition",
               "org_agent:set_deadline", "org_agent:set_budget", "org_agent:set_description",
               "org_agent:retire", *_AGENT_CONTROL, "org_schedule:*")),
)


def grants(spec: GroupSpec, catalog: list[dict[str, object]]) -> set[str]:
    """The live capability keys ``spec`` grants: what its patterns name, less what it withholds."""
    return resolve(spec.capabilities, catalog) - (resolve(spec.withheld, catalog) if spec.withheld else set())


def resolve(patterns: tuple[str, ...], catalog: list[dict[str, object]]) -> set[str]:
    """The live capability keys ``patterns`` name: an exact key, ``resource:*``, a
    resource-prefix ``org_*:*``, ``*`` (everything) or ``@read`` (every read).

    A pattern naming nothing is an error — a typo must not silently grant less."""
    live = [c for c in catalog if not c["retired"]]
    found: set[str] = set()
    for pattern in patterns:
        matched = {str(c["key"]) for c in live if _matches(pattern, c)}
        if not matched:
            raise ValueError(f"{pattern!r} names no live capability")
        found |= matched
    return found


def _matches(pattern: str, capability: dict[str, object]) -> bool:
    key = str(capability["key"])
    if pattern == "*":
        return True
    if pattern == "@read":
        return capability["risk_class"] == "read"
    resource, _, action = pattern.partition(":")
    have_resource, _, have_action = key.partition(":")
    resource_ok = (have_resource.startswith(resource[:-1]) if resource.endswith("*")
                   else have_resource == resource)
    return resource_ok and (action == "*" or have_action == action)


def apply(http: Any, headers: dict[str, str]) -> dict[str, dict[str, int]]:
    """Make the caller's company's groups match ``GROUPS`` — create what is missing,
    grant missing capabilities, add missing column restrictions; never removes.

    Runs through the backend's ``/api/admin/*`` endpoints as the company's
    administrator, so every change is authorized, audited and kept for the retention
    period like any administrator's. ``http`` is an ``httpx.Client`` or a test client."""
    catalog = all_pages(http, "/api/admin/capabilities", headers)
    existing = {g["name"]: g for g in all_pages(http, "/api/admin/groups", headers)}
    report: dict[str, dict[str, int]] = {}
    for spec in GROUPS:
        group = existing.get(spec.name) or _ok(http.post(
            "/api/admin/groups", json={"name": spec.name, "description": spec.description},
            headers=headers))
        held = set(existing[spec.name]["capabilities"]) if spec.name in existing else set()
        wanted = grants(spec, catalog)
        for key in sorted(wanted - held):
            _ok(http.put(f"/api/admin/groups/{group['id']}/capabilities/{key}", headers=headers))
        detail = _ok(http.get(f"/api/admin/groups/{group['id']}", headers=headers))
        current = {(r["resource"], tuple(sorted(r["denied_columns"] or ())))
                   for r in detail["restrictions"]}
        added = 0
        for resource, columns in spec.hidden.items():
            if (resource, tuple(sorted(columns))) not in current:
                _ok(http.post("/api/admin/restrictions", headers=headers, json={
                    "scope": "group", "target_id": group["id"], "resource": resource,
                    "denied_columns": list(columns)}))
                added += 1
        report[spec.name] = {"granted": len(wanted - held), "restrictions_added": added}
    return report


def all_pages(http: Any, path: str, headers: dict[str, str]) -> list[Any]:
    """Every item of one of Cradle's paged lists (CRADLE-DECISIONS.md #78), page after page —
    for the set-up appliers, which need the whole list; a screen pages."""
    def fetch(page: PageRequest) -> Any:
        params: dict[str, Any] = {"limit": page.limit}
        if page.cursor:
            params["cursor"] = page.cursor
        return _ok(http.get(path, params=params, headers=headers))
    return list(every(fetch))


def _ok(response: Any) -> Any:
    if response.status_code >= 400:
        raise RuntimeError(f"{response.request.method} {response.request.url} → "
                           f"{response.status_code}: {response.text}")
    return None if response.status_code == 204 else response.json()
