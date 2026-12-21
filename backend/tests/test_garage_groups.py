"""The group mapping resolves against the live registry, and a typo is an error
(AGENT.md §10 → Roles and groups)."""

from __future__ import annotations

from types import SimpleNamespace

import pytest

from agent import garage_groups as g

CATALOG = [{"key": "job:read", "risk_class": "read", "retired": False},
           {"key": "job:close", "risk_class": "write", "retired": False},
           {"key": "org_chart:read", "risk_class": "read", "retired": False},
           {"key": "org_agent:create", "risk_class": "write", "retired": False},
           {"key": "old:thing", "risk_class": "read", "retired": True}]


def test_patterns_resolve_against_live_capabilities() -> None:
    assert g.resolve(("*",), CATALOG) == {"job:read", "job:close", "org_chart:read", "org_agent:create"}
    assert g.resolve(("@read",), CATALOG) == {"job:read", "org_chart:read"}
    assert g.resolve(("org_*:*",), CATALOG) == {"org_chart:read", "org_agent:create"}
    assert g.resolve(("job:*", "org_agent:create"), CATALOG) == {"job:read", "job:close",
                                                                  "org_agent:create"}
    with pytest.raises(ValueError, match="names no live capability"):
        g.resolve(("old:thing",), CATALOG)
    with pytest.raises(ValueError):
        g.resolve(("jobs:read",), CATALOG)


def test_every_group_names_only_real_capabilities() -> None:
    import json
    from pathlib import Path

    registry = json.loads((Path(__file__).resolve().parent.parent / "agent" / "authz"
                           / "registry.json").read_text(encoding="utf-8"))
    catalog = [{"key": f["key"], "risk_class": f["risk_class"], "retired": False}
               for f in registry["capabilities"]]
    for spec in g.GROUPS:
        assert g.resolve(spec.capabilities, catalog), spec.name


def test_an_admin_api_failure_stops_with_the_reason() -> None:
    response = SimpleNamespace(status_code=403, text="no", request=SimpleNamespace(
        method="PUT", url="/api/admin/groups/x/capabilities/y"))
    with pytest.raises(RuntimeError, match="403: no"):
        g._ok(response)  # noqa: SLF001


def test_finance_pays_suppliers_but_never_gives_money_back() -> None:
    """AGENT.md §3 and §10: the Finance Officer handles payables; refunds, credit notes and
    write-offs stay with the CEO/Owner (found writing the finance chapter of the manual)."""
    import json
    from pathlib import Path

    registry = json.loads((Path(__file__).resolve().parent.parent / "agent" / "authz"
                           / "registry.json").read_text(encoding="utf-8"))
    catalog = [{"key": f["key"], "risk_class": f["risk_class"], "retired": False}
               for f in registry["capabilities"]]
    finance = g.resolve(next(s for s in g.GROUPS if s.name == "finance").capabilities, catalog)
    assert {"payable:pay", "payment:take", "supplier_bill:enter", "cashup:close"} <= finance
    assert not finance & {"refund:issue", "credit_note:issue", "debt:write_off"}


def test_the_appliers_read_every_page_of_a_cradle_list() -> None:
    """Cradle's lists are paged (CRADLE-DECISIONS.md #78): the set-up follows next_cursor
    to the end instead of reading one page as the whole list."""
    pages = {None: {"items": [{"name": "a"}, {"name": "b"}], "next_cursor": "c1"},
             "c1": {"items": [{"name": "c"}], "next_cursor": None}}
    asked: list[dict[str, object]] = []

    def get(path: str, params: dict[str, object], headers: dict[str, str]) -> SimpleNamespace:
        asked.append(params)
        return SimpleNamespace(status_code=200, json=lambda: pages[params.get("cursor")])  # type: ignore[index]

    got = g.all_pages(SimpleNamespace(get=get), "/api/admin/groups", {})
    assert [x["name"] for x in got] == ["a", "b", "c"]
    assert asked == [{"limit": 200}, {"limit": 200, "cursor": "c1"}]


def test_managers_and_owners_stop_their_agents_only_the_admin_stops_the_company() -> None:
    """Decisions 101 and 102: managers, for the agents beneath them, and everyone, for their
    own assistant, may stop, resume and watch an agent, dry-run it and withdraw its lessons;
    the company stop, the choice at the tokens cap and rules stay with the administrator."""
    import json
    from pathlib import Path

    registry = json.loads((Path(__file__).resolve().parent.parent / "agent" / "authz"
                           / "registry.json").read_text(encoding="utf-8"))
    catalog = [{"key": f["key"], "risk_class": f["risk_class"], "retired": False}
               for f in registry["capabilities"]]
    control = {"org_agent:stop", "org_agent:resume", "org_agent:read_activity", "org_agent:list_runs",
               "org_agent:dry_run", "org_agent:list_corrections", "org_agent:withdraw_correction"}
    admin_only = {"org_tenant:stop_agents", "org_tenant:resume_agents", "org_agent:set_compute_policy",
                  "org_agent:preauthorize"}  # rules stay with the administrator (Decision 102)
    held = {s.name: g.resolve(s.capabilities, catalog) for s in g.GROUPS}
    for name in ("company_managers", "finance", "garage_managers", "assistant_owners"):
        assert control <= held[name], name
        assert not held[name] & admin_only, name
    assert control | admin_only <= held["tenant_admins"]


def _catalog() -> list[dict[str, object]]:
    import json
    from pathlib import Path

    registry = json.loads((Path(__file__).resolve().parent.parent / "agent" / "authz"
                           / "registry.json").read_text(encoding="utf-8"))
    return [{"key": f["key"], "risk_class": f["risk_class"], "retired": False}
            for f in registry["capabilities"]]


def test_everyone_who_works_asks_the_screen_assistant_but_not_vendor_support() -> None:
    """Decision 105: the Assistant panel for every working group; Vendor Support's ``@read``
    would include it, so it is withheld there by name."""
    catalog = _catalog()
    held = {s.name: g.grants(s, catalog) for s in g.GROUPS}
    for name in ("tenant_admins", "company_managers", "finance", "garage_managers", "advisors",
                 "foremen", "mechanics", "storekeepers"):
        assert "org_screen_assistant:ask" in held[name], name
    assert "org_screen_assistant:ask" not in held["vendor_support"]
    assert "job:read" in held["vendor_support"]


def test_managers_and_owners_set_their_agents_memory_and_no_one_else() -> None:
    """Decision 108: whoever manages an agent seat — a manager, for the agents beneath them,
    and everyone, for their own assistant — sets and drafts its memory instructions. Drafting
    is a read, so Vendor Support's ``@read`` would take it; it is withheld there by name."""
    catalog = _catalog()
    memory = {"org_agent:set_memory", "org_agent:draft_memory"}
    held = {s.name: g.grants(s, catalog) for s in g.GROUPS}
    managing = {"tenant_admins", "company_managers", "finance", "garage_managers",
                "assistant_owners"}
    for name, caps in held.items():
        assert (memory <= caps) == (name in managing), name
        assert memory & caps in (set(), memory), name
