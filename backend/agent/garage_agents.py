"""Garage Desk's agent seats as configured at the start, and the garage boundary on
each garage seat — the reviewable record behind AGENT.md §3 → Organization and agents.

DERIVED FROM AGENT.md §3 (agent seats: job and job description, wakes on, schedule, delegations, limits,
budget, supervisor; pre-authorizations), §10 (Change policy; the garage boundary as a
principal-scope row restriction) and project Decisions 69, 71, 75.

Applied by ``scripts/garage_org.py`` after ``make org-import``, as the company's
administrator through the org and admin endpoints, so every setting is authorized and
audited like a person setting it in the app. Idempotent. After this the database is the
live configuration: people change it in the app, within §10 → Change policy.

Each agent's memory instructions are in ``garage_memory`` and set only on a seat that has
none, so a manager's edits survive a re-run (Decision 108).

Budgets count Cradle's built-in ``calls`` metric — one per capability call an agent
makes in its seat (``CRADLE-DECISIONS.md`` #65, from pilot F25).
"""

from __future__ import annotations

from dataclasses import dataclass, field
from typing import Any

from agent.garage_groups import all_pages
from agent.garage_memory import MEMORY, SCREEN_ASSISTANT

TIMEZONE = "Asia/Colombo"
DAILY_CALLS = 200
WATCH_DAILY_CALLS = 50
DEADLINE_HOURS = 24
STUCK_AFTER_HOURS = 4

#: The garages of a company built from each chart template: key (used on every record
#: of the garage) and name (Decisions 86, 91). Keyed by template, not company name, so
#: a practice company such as "Nissan · kumari" gets Nissan's garages.
GARAGES: dict[str, tuple[tuple[str, str], ...]] = {
    "garagedesk_nissan": (("colombo", "Colombo"), ("jaffna", "Jaffna")),
    "garagedesk_mitsubishi": (("main", "Main"),),
}

#: Every workshop resource a garage seat's row restriction covers.
GARAGE_RESOURCES = ("customer", "vehicle", "booking", "job", "estimate", "stock", "part_request",
                    "purchase_order", "invoice", "cashup", "supplier_bill", "labour_rate")


@dataclass(frozen=True)
class Subscription:
    event_key: str
    pile: str | None = None
    stuck_after_hours: int | None = None


@dataclass(frozen=True)
class AgentSpec:
    """One kind of agent seat; ``suffix`` matches the template key's ending."""

    suffix: str
    job: str  # the job description the seat's prompt reads as "Your job: …"
    delegations: tuple[str, ...]
    subscriptions: tuple[Subscription, ...] = ()
    conditions: dict[str, tuple[str, str]] = field(default_factory=dict)  # capability: (CEL, sentence)
    preauthorized: tuple[str, ...] = ()
    #: capability: (CEL, sentence) — goes ahead without asking only when the rule holds
    #: (CRADLE-DECISIONS.md #95, Decision 102)
    rules: dict[str, tuple[str, str]] = field(default_factory=dict)
    schedule: tuple[str, str] | None = None  # (RRULE, instruction)
    daily_calls: int = DAILY_CALLS


AGENTS: tuple[AgentSpec, ...] = (
    AgentSpec("_intake",
              "When a booking is made or a vehicle is checked in, read it and the vehicle's "
              "history, then draft the job card: in its notes, the customer's complaint and the "
              "services now due; as its planned labour, the operations you expect, from the "
              "company's standard labour list (list_labour, then plan_labour with their codes; "
              "never a code that is not on the list). If something you need is missing, report it "
              "as a gap rather than writing it into the draft.",
              ("booking:list", "vehicle:read", "customer:read", "job:read", "job:draft",
               "labour:list", "job:plan_labour"),
              (Subscription("booking.create.succeeded"), Subscription("job.check_in.succeeded"))),
    AgentSpec("_customer_comms",
              "When an estimate is priced, send the customer one message asking them to "
              "approve it. When a job is completed, tell the customer the car is ready with "
              "the ready email (notify_car_ready); only if the "
              "customer has no email address, send a text instead. "
              "When a customer replies, classify the reply; record an approval only for a "
              "clear YES matched to that customer's open estimate, and leave anything else "
              "for your supervisor.",
              ("job:read", "estimate:list", "estimate:read", "customer:read", "customer:email", "customer:sms",
               "customer:notify_ready", "customer_message:list", "customer_message:classify_reply",
               "customer_message:receive", "estimate:record_customer_approval"),
              (Subscription("estimate.price.succeeded", "estimate:customer_not_asked", STUCK_AFTER_HOURS),
               Subscription("job.complete.succeeded", "job:customer_not_told", STUCK_AFTER_HOURS),
               Subscription("customer_message.receive.succeeded")),
              preauthorized=("customer:notify_ready",)),
    AgentSpec("_customer_care",
              "After a job is closed, send the customer a short follow-up. When a vehicle "
              "is due for a service, send a reminder. Always send rather than hold it back.",
              ("job:read", "vehicle:read", "customer:read", "customer:email", "customer:sms",
               "customer_message:list"),
              (Subscription("job.close.succeeded"),
               Subscription("vehicle.update.succeeded", "vehicle:service_due")),
              schedule=("FREQ=DAILY;BYHOUR=9;BYMINUTE=0",
                        "Draft today's follow-ups for recently closed jobs and reminders for "
                        "vehicles whose service is due.")),
    AgentSpec("_parts",
              "When a part is requested for a job, check your garage's stock. If it is "
              "there, reserve it for the job; if not, draft a purchase order to the "
              "supplier for what is missing, then send it. Never leave a drafted purchase "
              "order unsent. "
              "When a supplier bill is uploaded, read it and record it against its purchase "
              "order. Match a bill to its purchase order by the reference on it, or by "
              "supplier and total among sent orders. If you can't match it, or it doesn't "
              "reconcile, ask your supervisor; never leave a bill unrecorded without saying "
              "so. Each day at 17:00, check stock against reorder levels, then draft and "
              "send purchase orders for anything low. When you ask your supervisor about a "
              "part request, give that request as the case (part_request:<id>), never the "
              "job.",
              ("job:read", "stock:read", "stock:reserve", "part_request:list", "supplier:list",
               "purchase_order:draft", "purchase_order:read", "purchase_order:list",
               "purchase_order:send", "supplier_bill:list", "supplier_bill:read_document",
               "supplier_bill:record", "inbox:ask"),
              (Subscription("job.request_parts.succeeded", "part_request:requested", STUCK_AFTER_HOURS),
               Subscription("supplier_bill.upload.succeeded")),
              conditions={"purchase_order:draft": (
                  "facts.po_value <= 50000",
                  "Purchase orders up to LKR 50,000; a larger one goes to your supervisor.")},
              schedule=("FREQ=DAILY;BYHOUR=17;BYMINUTE=0",
                        "Check stock against reorder levels and draft purchase orders for anything "
                        "low.")),
    AgentSpec("_receivables",
              "When an invoice is overdue, send the customer a reminder. On the 1st of each "
              "month, send a statement to every customer with an open balance. After a "
              "reminder has gone, wait 7 days for payment before reminding again "
              "(wait_for_outside_reply).",
              ("invoice:read", "invoice:list", "customer:read", "invoice:send_reminder",
               "customer:send_statement"),
              (Subscription("invoice.issue.succeeded", "invoice:overdue"),),
              rules={"invoice:send_reminder": (
                  "facts.days_overdue > 14 && facts.reminders_in_last_7_days == 0",
                  "The invoice is more than 14 days overdue and no reminder "
                  "went in the last 7 days.")},
              schedule=("FREQ=MONTHLY;BYMONTHDAY=1;BYHOUR=8;BYMINUTE=0",
                        "Draft statements for every customer with an open balance.")),
    AgentSpec("_operations_watch",
              "Every morning, review jobs, part requests and purchase orders waiting too "
              "long, overdue inbox items, agents near their budget, and missing data, and "
              "put one summary in your supervisor's inbox, filed under that day's date "
              "(ops_summary:<YYYY-MM-DD>) as its case.",
              ("job:list", "part_request:list", "purchase_order:list", "invoice:list",
               "report:garage_summary", "org_process:read_bottlenecks", "org_agent:read_spend",
               "inbox:ask"),
              schedule=("FREQ=DAILY;BYHOUR=8;BYMINUTE=0",
                        "Check the company's health: jobs, part requests and purchase orders "
                        "waiting too long, overdue inbox items, agents near their budget, and "
                        "missing data. Put one summary in the System Administrator's inbox."),
              daily_calls=WATCH_DAILY_CALLS),
)


def apply(http: Any, headers: dict[str, str]) -> dict[str, Any]:
    """Configure the caller's company's garages, agent seats and garage boundaries to
    match this module. Idempotent: what is already set is left alone."""
    chart = _ok(http.get("/api/org/chart", headers=headers))
    garages = _define_garages(http, headers, chart)
    by_key = {str(p["template_ref"]).split(":", 1)[1]: p for p in chart if p.get("template_ref")}
    _hold_the_root(http, headers, chart)
    report: dict[str, Any] = {"garages": garages, "seats": {},
                              "garage_restrictions": _garages(http, headers, by_key)}
    for key, position in sorted(by_key.items()):
        spec = next((a for a in AGENTS if key.endswith(a.suffix)), None)
        if spec is not None and position.get("seat_type") == "agent":
            report["seats"][key] = _seat(http, headers, position["id"], spec)
    assistant = by_key.get("screen_assistant")
    if assistant is not None:
        _memory(http, headers, _ok(http.get(f"/api/org/agents/{assistant['id']}", headers=headers)),
                SCREEN_ASSISTANT)
    return report


def _define_garages(http: Any, headers: dict[str, str], chart: list[dict[str, Any]]) -> list[str]:
    """The company's garages, before anything that names one (a customer, a stock item):
    the database refuses a record for a garage the company has not defined. Which
    garages follows the template the company's chart was imported from."""
    template = chart_template(chart)
    if template not in GARAGES:
        raise RuntimeError(f"no garages are configured for chart template {template!r} "
                           "in garage_agents.GARAGES")
    for key, name in GARAGES[template]:
        _ok(http.put(f"/api/garages/{key}", headers=headers, json={"name": name}))
    return [key for key, _ in GARAGES[template]]


def chart_template(chart: list[dict[str, Any]]) -> str | None:
    """The template the chart's root position was imported from (``garagedesk_nissan``
    for ``garagedesk_nissan@1:nissan_ceo``), or None for a chart built by hand."""
    root = next((p for p in chart if p["reports_to"] is None and p["seat_type"] != "agent"), None)
    ref = root.get("template_ref") if root else None
    return str(ref).split("@", 1)[0] if ref else None


def _hold_the_root(http: Any, headers: dict[str, str], chart: list[dict[str, Any]]) -> None:
    """Appoint the administrator to the chart's root seat (CEO / Owner) if it is vacant:
    only someone acting in a seat above an agent manages it (VIRTUAL-EMPLOYEES.md §3)."""
    root = next(p for p in chart if p["reports_to"] is None and p["seat_type"] != "agent")
    if root["holders"]:
        return
    me = _ok(http.get("/api/me", headers=headers))
    _ok(http.put(f"/api/org/positions/{root['id']}/holders/{me['user_id']}", headers=headers))


def _seat(http: Any, headers: dict[str, str], seat_id: str, spec: AgentSpec) -> dict[str, int]:
    seat = _ok(http.get(f"/api/org/agents/{seat_id}", headers=headers))
    if seat.get("description") != spec.job:
        _ok(http.put(f"/api/org/agents/{seat_id}/description", headers=headers,
                     json={"description": spec.job}))
    if spec.suffix in MEMORY:
        _memory(http, headers, seat, MEMORY[spec.suffix])
    _what_it_may_do(http, headers, seat_id, seat, spec)
    _ok(http.put(f"/api/org/agents/{seat_id}/budgets/calls/day", headers=headers,
                 json={"cap": spec.daily_calls, "warn_at": 0.8}))
    _ok(http.put(f"/api/org/agents/{seat_id}/deadline", headers=headers,
                 json={"hours": DEADLINE_HOURS}))
    subscribed = {s["event_key"] for s in seat.get("subscriptions", [])}
    for sub in spec.subscriptions:
        if sub.event_key not in subscribed:
            _ok(http.post(f"/api/org/agents/{seat_id}/subscriptions", headers=headers,
                          json={"event_key": sub.event_key, "pile": sub.pile,
                                "stuck_after_hours": sub.stuck_after_hours}))
    if spec.schedule is not None:
        existing = all_pages(http, f"/api/org/agents/{seat_id}/schedules", headers)
        if not any(s.get("rrule") == spec.schedule[0] for s in existing):
            _ok(http.post(f"/api/org/agents/{seat_id}/schedules", headers=headers,
                          json={"rrule": spec.schedule[0], "instruction": spec.schedule[1],
                                "timezone": TIMEZONE}))
    return {"delegations": len(spec.delegations), "subscriptions": len(spec.subscriptions)}


def _memory(http: Any, headers: dict[str, str], seat: dict[str, Any], parts: dict[str, str]) -> None:
    """Set a seat's memory instructions, only if it has none (Decision 108)."""
    if not seat.get("memory"):
        _ok(http.put(f"/api/org/agents/{seat['id']}/memory", headers=headers, json=parts))


def _what_it_may_do(http: Any, headers: dict[str, str], seat_id: str, seat: dict[str, Any],
                    spec: AgentSpec) -> None:
    """Its delegations, their limits, and what it does without asking (always, or under a rule)."""
    held = set(seat.get("delegated", []))
    for capability in spec.delegations:
        if capability not in held:
            _ok(http.put(f"/api/org/agents/{seat_id}/delegations/{capability}", headers=headers))
    for capability, (condition, sentence) in spec.conditions.items():
        _ok(http.put(f"/api/org/agents/{seat_id}/delegations/{capability}/condition",
                     headers=headers, json={"condition": condition, "description": sentence}))
    for capability in spec.preauthorized:
        _ok(http.put(f"/api/org/agents/{seat_id}/delegations/{capability}/preauthorized",
                     headers=headers, json={"preauthorized": True}))
    for capability, (rule, sentence) in spec.rules.items():
        _ok(http.put(f"/api/org/agents/{seat_id}/delegations/{capability}/preauthorized",
                     headers=headers, json={"preauthorized": True, "when": rule,
                                            "when_description": sentence}))


def _garages(http: Any, headers: dict[str, str], by_key: dict[str, Any]) -> int:
    """A principal-scope ``garage = <g>`` row restriction on every person seat of a
    garage (``<company>_<garage>_*``); the agents beneath inherit it."""
    added = 0
    for key, position in by_key.items():
        parts = key.split("_")
        if position.get("seat_type") == "agent" or len(parts) < 3 or parts[1] not in ("colombo", "jaffna"):
            continue
        current = {r["resource"] for r in _ok(http.get(
            f"/api/admin/principals/{position['id']}", headers=headers)).get("restrictions", [])}
        for resource in GARAGE_RESOURCES:
            if resource not in current:
                _ok(http.post("/api/admin/restrictions", headers=headers, json={
                    "scope": "principal", "target_id": position["id"], "resource": resource,
                    "row_predicate": {"field": "garage", "op": "eq", "value": parts[1]}}))
                added += 1
    return added


def _ok(response: Any) -> Any:
    if response.status_code >= 400:
        raise RuntimeError(f"{response.request.method} {response.request.url} → "
                           f"{response.status_code}: {response.text}")
    return None if response.status_code == 204 else response.json()
