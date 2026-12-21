"""The Screen Assistant's help loads at startup, and a container can find it
(AGENT.md §3 → Screen Assistant, Decision 109)."""

from __future__ import annotations

from pathlib import Path

import yaml

from agent.seats import documents

REPO = Path(__file__).resolve().parents[2]
HELP = ("agents", "estimates", "getting-around", "jobs", "money", "parts",
        "people-and-access", "reports", "rules-and-limits")


def test_the_screen_assistant_knows_every_help_file() -> None:
    loaded = documents.load()
    assert set(loaded) == {"screen_assistant"}
    files = {Path(s.doc).stem for s in loaded["screen_assistant"]}
    assert files == set(HELP)
    assert all(s.doc.startswith("docs/help/") for s in loaded["screen_assistant"])


def test_every_help_section_is_named_and_has_a_body() -> None:
    for section in documents.load()["screen_assistant"]:
        assert " › " in section.section and section.body.strip(), section.section


def test_each_compose_backend_mounts_the_help_where_the_loader_looks() -> None:
    for name in ("docker-compose.yml", "docker-compose.dev.yml"):
        backend = yaml.safe_load((REPO / name).read_text(encoding="utf-8"))["services"]["backend"]
        root = backend["environment"]["KNOWLEDGE_ROOT"]
        assert f"./docs/help:{root}/docs/help:ro" in backend["volumes"], name
