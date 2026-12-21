"""One tool call by an agent seat, through the agent gate a live agent's call goes through.

    python agent_call.py <agent principal id> <tool> '<json arguments>'

The practice copy runs with the AI off, so nothing chooses the call; ``provision.py``
does, for the two inbox items its starting data needs. The seat, the gate and the
inbox item are the real ones: an ``external`` call becomes a request to the seat's
supervisor, a question becomes a question. Run in ``backend/`` with the practice
database's settings. Prints the outcome as one line of JSON.
"""
from __future__ import annotations

import json
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[3] / "backend"))

from agent import server, transactions  # noqa: E402
from agent.settings import Settings  # noqa: E402
from agent.toolkits.adapter import AgentAdapter  # noqa: E402


def main(agent_id: str, tool: str, arguments: str) -> None:
    settings = Settings()
    pool = server._open_database(settings)
    principals, _ = server._start_permissions(settings, pool)
    assert principals is not None  # a per-user deployment always has them
    bus = server._start_event_bus(settings, pool, principals.resolve)
    transactions.install_pool(pool)
    try:
        adapter = AgentAdapter(principals)
        result = adapter.call(adapter.principal(agent_id), tool, json.loads(arguments))
    finally:
        if hasattr(bus, "stop"):  # the Postgres bus has a listener thread; the in-memory one has none
            bus.stop()
    # an external call stopped at the gate becomes a request (item_id); a question is its own item
    item_id = result.item_id
    if item_id is None and result.ok and isinstance(result.result, dict):
        item_id = result.result.get("id")
    if item_id is None:
        raise SystemExit(f"{tool} made no inbox item: {result.error} {result.detail}")
    print(json.dumps({"ok": result.ok, "item_id": item_id}))


if __name__ == "__main__":
    main(*sys.argv[1:4])
