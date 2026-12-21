"""Garage Desk's price dialog as two fillable forms (docs/plans/screen-awareness.md, Garage
Desk's share point 2): they pass Cradle's startup check against the real tools, and their
tools show nothing to the people who may open them that those people cannot already see."""

from __future__ import annotations

import json
from pathlib import Path

from agent import garage_groups
from agent.screens import estimates, forms


def test_both_forms_pass_the_startup_check_against_garage_desks_tools() -> None:
    for form in (estimates.ESTIMATE_PRICE, estimates.ESTIMATE_NEW):
        assert forms.problems(form) == [], form.id
        assert forms.tool_capabilities(form) == {
            "list_labour": "labour:list", "list_stock": "stock:read",
            "list_labour_rates": "labour_rate:list"}


def test_the_amount_never_teaches_the_labour_and_the_work_do() -> None:
    assert estimates.ESTIMATE_PRICE.fields == ("labour", "other")
    assert estimates.ESTIMATE_NEW.fields == ("work", "labour", "other")
    assert estimates.ESTIMATE_PRICE.never_teach == estimates.ESTIMATE_NEW.never_teach == ("other",)


def test_whoever_may_open_a_form_may_read_everything_its_tools_show() -> None:
    """The review rule (decision 4): a form's tools show only what its own users may see —
    every group that opens it already holds the reads its tools are backed by."""
    registry = json.loads((Path(__file__).resolve().parents[2] / "agent" / "authz"
                           / "registry.json").read_text(encoding="utf-8"))
    catalog = [{"key": f["key"], "risk_class": f["risk_class"], "retired": False}
               for f in registry["capabilities"]]
    held = {s.name: garage_groups.grants(s, catalog) for s in garage_groups.GROUPS}
    for form in (estimates.ESTIMATE_PRICE, estimates.ESTIMATE_NEW):
        reads = set(forms.tool_capabilities(form).values())
        openers = [name for name, caps in held.items() if form.opens_with in caps]
        assert {"advisors", "garage_managers", "company_managers"} <= set(openers), form.id
        for name in openers:
            assert reads <= held[name], (form.id, name)
        assert "mechanics" not in openers and "foremen" not in openers
