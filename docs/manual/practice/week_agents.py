"""The agents' side of a simulated week: their tool calls, through the agent gate (Decision 103).

    python week_agents.py < calls.json

Reads a JSON list of calls, ``[{"agent": <agent principal id>, "tool": <tool>, "args": {...}}]``,
and makes each one as that agent, through the same adapter and gate a live agent's tool call goes
through: limits, rules, approvals, budgets and stops all apply, and a call the agent may not make
alone becomes an inbox item. A call may carry ``"reading"`` (what the bill reader reads on its
document) or ``"verdicts"`` (what the reply reader makes of a customer's text): the week is
scripted and runs with the AI off, so these stand in for the models through Garage Desk's own
installable readers. Run in ``backend/`` with the practice database's settings, as
``agent_call.py`` is. Prints one line of JSON: each call's outcome, in order.
"""
from __future__ import annotations

import json
import sys
from pathlib import Path
from typing import Any

sys.path.insert(0, str(Path(__file__).resolve().parents[3] / "backend"))

from agent import bill_reader, reply_classifier, server, transactions  # noqa: E402
from agent.settings import Settings  # noqa: E402
from agent.toolkits.adapter import AgentAdapter  # noqa: E402

_reading: dict[str, Any] = {}
_verdicts: dict[str, str] = {}


def _read_bill(_pages: list[bytes]) -> dict[str, Any]:
    """The scripted reading of the bill being read now."""
    return dict(_reading)


def _read_reply(text: str) -> reply_classifier.Verdict:
    """The scripted verdict on a customer's reply; anything not scripted is unclear."""
    verdict = _verdicts.get(text.strip(), "unclear")
    return "yes" if verdict == "yes" else "no" if verdict == "no" else "unclear"


#: Tools whose result is an inbox item of their own: a question, a gap report.
_ITEM_TOOLS = ("ask_owner", "report_gap")


def outcome(tool: str, result: Any) -> dict[str, Any]:
    """What the gate made of one call: done, sent to a person (with the item), or refused."""
    item_id = result.item_id
    if item_id is None and result.ok and tool in _ITEM_TOOLS and isinstance(result.result, dict):
        item_id = result.result.get("id")
    return {"ok": bool(result.ok), "item_id": None if item_id is None else str(item_id),
            "error": result.error, "detail": result.detail,
            "result": result.result if result.ok else None}


def main() -> None:
    calls = json.loads(sys.stdin.read())
    settings = Settings()
    pool = server._open_database(settings)
    principals, _ = server._start_permissions(settings, pool)
    if principals is None:  # a per-user deployment always has them
        raise SystemExit("the practice backend's settings have no permissions database")
    bus = server._start_event_bus(settings, pool, principals.resolve)
    transactions.install_pool(pool)
    bill_reader.install(_read_bill)
    reply_classifier.install(_read_reply)
    out = []
    try:
        adapter = AgentAdapter(principals)
        for call in calls:
            _reading.clear()
            _reading.update(call.get("reading") or {})
            _verdicts.update(call.get("verdicts") or {})
            result = adapter.call(adapter.principal(call["agent"]), call["tool"], call.get("args") or {})
            out.append(outcome(call["tool"], result))
    finally:
        if hasattr(bus, "stop"):  # the Postgres bus has a listener thread; the in-memory one has none
            bus.stop()
    print(json.dumps(out, default=str))


if __name__ == "__main__":
    main()
