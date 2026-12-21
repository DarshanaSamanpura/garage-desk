"""Garage Desk's approved memory instructions are in the form Cradle stores
(CRADLE-DECISIONS.md #106, Decision 108)."""

from __future__ import annotations

from agent import garage_agents
from agent.garage_memory import MEMORY, SCREEN_ASSISTANT
from agent.seats import memory


def test_each_agent_kind_has_all_four_parts_as_stored() -> None:
    assert set(MEMORY) == {a.suffix for a in garage_agents.AGENTS}
    for suffix, parts in MEMORY.items():
        assert memory.cleaned(parts) == parts, suffix
        assert all(text.startswith("- ") for text in parts.values()), suffix


def test_the_screen_assistant_keeps_methods_never_one_case() -> None:
    """Decision 111: its memory is shared by everyone who asks."""
    assert memory.cleaned(SCREEN_ASSISTANT) == SCREEN_ASSISTANT
    assert all(text.startswith("- ") for text in SCREEN_ASSISTANT.values())
    assert "shared by everyone who asks" in SCREEN_ASSISTANT["never_remember"]
