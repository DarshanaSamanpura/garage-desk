"""Garage Desk's agent seats say the work, not their permissions, and its gap topics
are declared (AGENT.md §3, Decision 100)."""

from __future__ import annotations

import pytest

import agent.services.accounts  # noqa: F401 — declares the reminder rule's facts
import agent.services.parts  # noqa: F401 — declares the parts gap topics
import agent.services.workshop  # noqa: F401 — declares the workshop gap topics
from agent import garage_agents
from agent.authz import conditions, facts
from agent.seats import gaps

#: Words that restate a permission the agent is now told every turn (#86).
_PERMISSION_WORDING = ("for confirmation", "goes without asking", "Draft only", "Read only",
                       "Never take payments", "ask about it once", "Send without waiting")


@pytest.mark.parametrize("spec", garage_agents.AGENTS, ids=lambda s: s.suffix)
def test_a_job_description_says_the_work_not_the_permissions(spec: garage_agents.AgentSpec) -> None:
    for words in _PERMISSION_WORDING:
        assert words not in spec.job


def test_the_parts_limit_reads_as_a_person_would_say_it_at_either_company() -> None:
    parts = next(a for a in garage_agents.AGENTS if a.suffix == "_parts")
    _, sentence = parts.conditions["purchase_order:draft"]
    assert sentence == "Purchase orders up to LKR 50,000; a larger one goes to your supervisor."


def test_receivables_waits_a_week_after_a_reminder_and_the_watch_files_by_day() -> None:
    jobs = {a.suffix: a.job for a in garage_agents.AGENTS}
    assert "wait 7 days" in jobs["_receivables"] and "wait_for_outside_reply" in jobs["_receivables"]
    assert "ops_summary:<YYYY-MM-DD>" in jobs["_operations_watch"]


def test_the_six_gap_topics_are_declared() -> None:
    assert {"labour_list", "labour_rate", "customer_contact", "vehicle_details", "supplier",
            "reorder_level"} <= gaps.known_topics()


def test_receivables_reminds_without_asking_only_under_its_rule() -> None:
    """Decision 102: the first rule, and the only one at the start; purchase orders keep asking."""
    rules = {(a.suffix, cap): rule for a in garage_agents.AGENTS for cap, rule in a.rules.items()}
    assert list(rules) == [("_receivables", "invoice:send_reminder")]
    rule, sentence = rules[("_receivables", "invoice:send_reminder")]
    assert conditions.validate(rule, ["invoice_id"], [], facts.known_facts()) == rule
    assert "14 days overdue" in sentence and "last 7 days" in sentence
    assert conditions.holds(rule, {}, {}, {"days_overdue": 15, "reminders_in_last_7_days": 0})
    for seen in ({"days_overdue": 14, "reminders_in_last_7_days": 0},
                 {"days_overdue": 30, "reminders_in_last_7_days": 1},
                 {"days_overdue": 30}):  # a fact that failed is missing: ask
        assert not conditions.holds(rule, {}, {}, seen)


def test_setting_up_an_agent_sets_its_rule() -> None:
    class Http:
        def __init__(self) -> None:
            self.puts: list[tuple[str, object]] = []

        def put(self, path: str, headers: object = None, json: object = None) -> object:
            self.puts.append((path, json))
            return type("R", (), {"status_code": 200, "content": b"", "json": lambda _: {}})()

    receivables = next(a for a in garage_agents.AGENTS if a.suffix == "_receivables")
    http = Http()
    garage_agents._what_it_may_do(http, {}, "s1", {"delegated": list(receivables.delegations)}, receivables)
    rule, sentence = receivables.rules["invoice:send_reminder"]
    assert http.puts == [("/api/org/agents/s1/delegations/invoice:send_reminder/preauthorized",
                          {"preauthorized": True, "when": rule, "when_description": sentence})]
