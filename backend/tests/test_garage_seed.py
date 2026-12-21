"""Garage Desk's seed hangs together (AGENT.md §4): every bridge joins a seeded
concept to a registered tool, every anchor points at a seeded concept, and the
whole seed is marked illustrative."""

from __future__ import annotations

from agent import tools
from agent.seed.anchors import ANCHORS
from agent.seed.bridges import BRIDGES
from agent.seed.concepts import CONCEPTS

_TYPES = {"HUB", "VEHICLE_MODEL", "SERVICE_TYPE", "LABOUR_OPERATION", "PART_CATEGORY",
          "JOB_STATE", "SYMPTOM", "DOCUMENT"}


def test_the_seed_is_small_typed_and_illustrative() -> None:
    labels = [c.label for c in CONCEPTS]
    assert 60 <= len(CONCEPTS) <= 100 and len(labels) == len(set(labels))
    assert {c.type for c in CONCEPTS} == _TYPES
    assert all("illustrative" in c.tags and c.description for c in CONCEPTS)


def test_every_bridge_joins_a_concept_to_a_tool() -> None:
    labels, names = {c.label for c in CONCEPTS}, set(tools.tool_names())
    assert BRIDGES and all(b.concept_label in labels and b.tool_name in names for b in BRIDGES)
    assert all(0.0 < b.weight <= 1.0 for b in BRIDGES)


def test_every_anchor_points_at_a_seeded_concept() -> None:
    labels = {c.label for c in CONCEPTS}
    assert ANCHORS and all(a.to in labels for a in ANCHORS)
