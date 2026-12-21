"""Tests for agent/authz/facts.py, and facts in conditions — no database."""

from __future__ import annotations

from collections.abc import Iterator
from contextlib import contextmanager
from typing import Any

import pytest

from agent.authz import facts as facts_mod
from agent.authz.conditions import InvalidCondition, holds, validate
from agent.authz.permissions import Permissions


class FakeConn:
    @contextmanager
    def transaction(self) -> Iterator[None]:
        yield


@pytest.fixture(autouse=True)
def _isolate() -> Iterator[None]:
    saved, reads = dict(facts_mod._FACTS), dict(facts_mod._READS)
    yield
    facts_mod._FACTS.clear()
    facts_mod._FACTS.update(saved)
    facts_mod._READS.clear()
    facts_mod._READS.update(reads)


def test_a_fact_is_declared_once_by_a_plain_name() -> None:
    @facts_mod.fact("example_on_record")
    def on_record(conn: Any, args: Any) -> bool:
        return True

    assert "example_on_record" in facts_mod.known_facts()
    with pytest.raises(ValueError, match="twice"):
        facts_mod.fact("example_on_record")(lambda conn, args: False)
    with pytest.raises(ValueError, match="snake_case"):
        facts_mod.fact("On-Record")


def test_only_named_facts_are_computed_and_a_failing_one_is_absent() -> None:
    calls: list[str] = []

    @facts_mod.fact("example_good")
    def good(conn: Any, args: Any) -> int:
        calls.append("example_good")
        return 7

    @facts_mod.fact("example_bad")
    def bad(conn: Any, args: Any) -> int:
        raise RuntimeError("down")

    @facts_mod.fact("example_unused")
    def unused(conn: Any, args: Any) -> int:
        calls.append("example_unused")
        return 0

    names = facts_mod.referenced(["facts.example_good > 1 && facts.example_bad > 1", "facts.nope"])
    assert names == {"example_good", "example_bad", "nope"}
    assert facts_mod.compute(FakeConn(), names, {}) == {"example_good": 7}
    assert calls == ["example_good"]


def test_a_condition_on_an_absent_fact_fails_closed() -> None:
    assert holds("facts.example_on_record", {}, {}, {"example_on_record": True})
    assert not holds("facts.example_on_record", {}, {}, {})


def test_a_condition_naming_an_unknown_fact_is_refused_when_written() -> None:
    @facts_mod.fact("example_on_record")
    def on_record(conn: Any, args: Any) -> bool:
        return True

    assert validate("facts.example_on_record", [], [], facts_mod.known_facts()) == "facts.example_on_record"
    with pytest.raises(InvalidCondition, match="no such fact: on_recrd"):
        validate("facts.on_recrd", [], [], facts_mod.known_facts())


# ── What a fact reads (CRADLE-DECISIONS.md #110) ────────────────────


def _declare_margin() -> None:
    @facts_mod.fact("example_margin", reads=("example_stock.cost",))
    def margin(conn: Any, args: Any) -> float:
        return 40.0

    @facts_mod.fact("example_on_record")
    def on_record(conn: Any, args: Any) -> bool:
        return True


def test_a_fact_says_which_columns_it_reads() -> None:
    _declare_margin()
    assert facts_mod.reads("example_margin") == {"example_stock.cost"}
    assert facts_mod.reads("example_on_record") == frozenset()
    with pytest.raises(ValueError, match="<resource>.<column>"):
        facts_mod.fact("example_bad", reads=("cost",))
    with pytest.raises(ValueError, match="not one string"):
        facts_mod.fact("example_bad", reads="example_stock.cost")


def test_a_fact_reading_a_hidden_column_is_hidden_from_that_person_only() -> None:
    _declare_margin()
    names = ["example_margin", "example_on_record", "example_unknown"]
    hiding = Permissions(denied_columns={"example_stock": frozenset({"cost"})})
    assert facts_mod.hidden_from(hiding, names) == ["example_margin"]
    assert facts_mod.hidden_from(Permissions(), names) == []
    other = Permissions(denied_columns={"example_stock": frozenset({"price"})})
    assert facts_mod.hidden_from(other, names) == []


def test_unresolved_permissions_hide_every_fact_that_reads_a_column() -> None:
    _declare_margin()
    assert facts_mod.hidden_from(None, ["example_margin", "example_on_record"]) == [
        "example_margin"]


def test_the_refusal_names_the_facts_and_never_a_value() -> None:
    text = facts_mod.unseeable(["example_margin"])
    assert "facts.example_margin" in text and "cannot see" in text
