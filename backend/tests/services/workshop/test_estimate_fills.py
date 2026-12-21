"""Saving the price dialog after the Screen Assistant filled it reports the fill, inside
the save (Decision 107; CRADLE-DECISIONS.md #102). Cradle's own tests cover what
``record_submit`` keeps and teaches; these cover Garage Desk's call to it."""

from __future__ import annotations

from typing import Any

import pytest

from agent.authz import Principal
from agent.services import workshop as w
from agent.services.errors import Conflict
from agent.services.workshop import estimates
from agent.toolkits.workshop import WORKSHOP_TOOLS
from tests.conftest import ListBus
from tests.services.workshop.test_labour import COLOMBO, COMPANY, _job, _list


@pytest.fixture
def reported(monkeypatch: pytest.MonkeyPatch) -> list[tuple[str, dict[str, Any]]]:
    calls: list[tuple[str, dict[str, Any]]] = []

    def record(principal: Principal, fill_id: str, submitted: dict[str, Any]) -> dict[str, Any]:
        calls.append((fill_id, submitted))
        return {"fill_id": fill_id, "changed": []}

    monkeypatch.setattr(estimates, "record_submit", record)
    return calls


def test_a_save_from_a_fill_reports_what_was_saved_labour_in_the_dialogs_order(
        workshop: ListBus, reported: list[tuple[str, dict[str, Any]]]) -> None:
    _list()
    w.set_labour_rate(COMPANY, "colombo", 4500)
    job = _job()
    estimate = w.create_estimate(COLOMBO, job, "Front brakes", 8200, ["DIA-01", "BRK-01"], "f-new")
    w.price_estimate(COLOMBO, estimate["id"], 1000, ["BRK-01"], fill_id="f-price")
    assert reported == [
        ("f-new", {"work": "Front brakes", "labour": "DIA-01, BRK-01", "other": 8200}),
        ("f-price", {"labour": "BRK-01", "other": 1000})]


def test_a_save_by_hand_reports_nothing(workshop: ListBus,
                                       reported: list[tuple[str, dict[str, Any]]]) -> None:
    job = _job()
    estimate = w.create_estimate(COLOMBO, job, "Front brakes", 8200)
    w.price_estimate(COLOMBO, estimate["id"], 3000)
    assert reported == []


def test_a_refused_report_rolls_the_save_back(workshop: ListBus,
                                              monkeypatch: pytest.MonkeyPatch) -> None:
    def refuse(*_: Any) -> dict[str, Any]:
        raise Conflict("this fill's save is already reported", code="fill_submitted")

    job = _job()
    monkeypatch.setattr(estimates, "record_submit", refuse)
    with pytest.raises(Conflict):
        w.create_estimate(COLOMBO, job, "Front brakes", 8200, fill_id="f-twice")
    assert w.list_estimates(COLOMBO, job) == []


def test_agents_never_see_or_pass_a_fill() -> None:
    tools = {t.name: t for t in WORKSHOP_TOOLS}
    for name in ("create_estimate", "price_estimate"):
        tool = tools[name]
        assert tool.parameters is not None and "fill_id" not in tool.parameters["properties"]
        assert "amount" in tool.parameters["required"]
        assert tool.arguments is not None
        assert tool.arguments(COLOMBO, {"amount": 1, "fill_id": "x"}) == {"amount": 1}
