"""A learner's simulated week, in a company of its own (Decision 103, docs/plans/simulated-weeks.md).

    python week.py --learner ravi            # make "Nissan · ravi · week" and play the week once
    python week.py --learner ravi --fresh    # a new week company: "Nissan · ravi · week · 2"

Run it with the backend's Python while the practice backend is running, as provision.py is. The
week company is made exactly as a practice company is (provision.py: the chart, the people, the
starting data); then its agents go off duty — the CEO removes their event subscriptions and
schedules, so the real AI never acts there — and the script plays a week day by day:

- the people's steps through the API, each as the person who does it;
- the agents' steps through the agent gate (week_agents.py), so limits, rules, approvals,
  gaps and budgets are all real, and what an agent may not do alone becomes an inbox item.

Everything happens today; a date that changes the outcome is set through Garage Desk's own
controls (an invoice's due date, an agent seat's waiting time). Nothing is written to the
database directly. The week is played once per company; running again only finishes the set-up.
Prints the sign-ins and, after playing, one line ``WEEK-RESULT {json}``: what happened, by day,
for the course's end-of-week summary.
"""
from __future__ import annotations

import argparse
import io
import json
import sys
import time
from datetime import datetime, timedelta
from typing import Any

import provision as pv

DB = "garage_desk_manual"  # the practice copy's database: the week never runs anywhere else
#: The seat runtime routes events from a cache it reloads every 5 seconds (agent/seats/routing.py),
#: so for a few seconds after the agents go off duty an event can still wake one. Nothing happens
#: in the company until this has passed.
ROUTES_SETTLE_S = 15
SUPPLIER = "Lanka Auto Parts"
#: The week's customers: six booked for Monday, then eight walk-ins on Saturday. The last of the
#: six has no email address, so Thursday's "car ready" cannot go by email.
BOOKED = [
    ("Asanka Bandara", "0771112201", "asanka.b@example.com", "CAD-4101", "X-Trail", "Service and a squeak from the front left wheel."),
    ("Dilrukshi Perera", "0771112202", "dilrukshi.p@example.com", "CAD-4102", "Navara", "30,000 km service."),
    ("Kasun Jayawardena", "0771112203", "kasun.j@example.com", "CAD-4103", "Note", "Brakes feel soft."),
    ("Ishara Fernando", "0771112204", "ishara.f@example.com", "CAD-4104", "X-Trail", "Battery warning light."),
    ("Ruwini Silva", "0771112205", "ruwini.s@example.com", "CAD-4105", "Sunny", "Oil change, and the headlights are yellow and dim."),
    ("Suresh Kumar", "0771112206", None, "CAD-4106", "Navara", "Rear wiper not working."),
]
WALK_INS = [(f"Walk-in customer {n}", f"07711123{n:02d}", None, f"CAE-52{n:02d}", "Note", "Walk-in: check and quote.")
            for n in range(1, 9)]
#: What Intake plans for each Monday job, by the labour list's codes; the fifth also needs
#: headlight restoration, which is not on the list, so Intake reports it missing.
PLANNED = [["SVC-01", "BRK-01"], ["SVC-01", "SVC-02"], ["BRK-01", "BRK-02"], ["ELE-01"], ["SVC-01"], ["ELE-02"]]
NEW_STOCK = [("40206-4BA0A", "Front brake discs, pair", 16000, 22500), ("23100-4BA0B", "Alternator, X-Trail", 68000, 89000)]
REPLY_YES, REPLY_UNSURE = "YES go ahead", "how much for just the pads?"
TYPO_FOLLOW_UP = ("Dear Ms Perera,\n\nThank you for chosing Nissan Colombo last week. We hope your Sunny is runing "
                  "smoothly. If anything is not right, reply to this email.\n\nNissan Colombo")
CLEAN_FOLLOW_UP = ("Dear Mr Bandara,\n\nThank you for bringing your X-Trail to Nissan Colombo last week. We hope it "
                   "is running well. If anything is not right, reply to this email and we will put it right.\n\n"
                   "Nissan Colombo")


class Week(pv.Practice):
    """The learner's week company: a practice company with its own name and addresses."""

    def __init__(self, api: str, mailpit: str, db: str, learner: str, generation: int) -> None:
        super().__init__(api, mailpit, db, learner, generation)
        self.company = f"{pv.FIXTURE['company']} · {learner} · week" + ("" if generation == 1 else f" · {generation}")
        self.log: list[dict[str, Any]] = []
        self.ids: dict[str, Any] = {"stock": {}, "vehicle": {}}

    def email(self, name: str) -> str:
        tail = f"{self.learner}.week" if self.generation == 1 else f"{self.learner}.week.{self.generation}"
        return f"{name}.{tail}@nissan.example"

    # ── the agents ───────────────────────────────────────────────────────
    def agents(self) -> dict[str, dict[str, Any]]:
        """Agent seats by title, with the id of the agent holding each."""
        out = {}
        for p in self.chart():
            if p.get("seat_type") == "agent" and pv.holders(p):
                out[p["title"]] = {**p, "agent": pv.holders(p)[0]["id"]}
        return out

    def off_duty(self) -> None:
        """Remove every agent seat's subscriptions and schedules, as the CEO (Decision 103):
        the real AI never acts in a week company, and the script does the agents' work."""
        removed = 0
        for seat in self.agents().values():
            detail = self.call("ceo", "GET", f"/api/org/agents/{seat['id']}")
            for sub in detail.get("subscriptions", []):
                self.call("ceo", "DELETE", f"/api/org/agents/{seat['id']}/subscriptions/{sub['event_key']}")
                removed += 1
            for sched in self.every("ceo", f"/api/org/agents/{seat['id']}/schedules"):
                self.call("ceo", "DELETE", f"/api/org/agents/{seat['id']}/schedules/{sched['id']}")
                removed += 1
        time.sleep(ROUTES_SETTLE_S)
        pv.say(f"the agents are off duty: {removed} subscriptions and schedules removed" if removed
               else "the agents are off duty")

    def as_agents(self, calls: list[dict[str, Any]]) -> list[dict[str, Any]]:
        """The agents' calls, in order, through the agent gate (week_agents.py)."""
        seats = self.agents()
        for call in calls:
            call["agent"] = seats[call.pop("seat")]["agent"]
        out = self.backend_python(str(pv.HERE / "week_agents.py"), stdin=json.dumps(calls))
        return json.loads(out.strip().splitlines()[-1])

    def note(self, day: str, who: str, what: str, outcome: dict[str, Any] | None = None, **more: Any) -> None:
        entry = {"day": day, "who": who, "what": what, **more}
        if outcome is not None:
            entry.update(ok=outcome["ok"], item_id=outcome["item_id"], why=outcome.get("detail") or outcome.get("error"))
        self.log.append(entry)

    # ── the week ─────────────────────────────────────────────────────────
    def played(self) -> bool:
        return any(c["name"] == BOOKED[0][0] for c in self.every("ceo", "/api/customers"))

    def customer(self, spec: tuple[Any, ...]) -> tuple[str, str]:
        name, phone, email, reg, model, _ = spec
        c = self.call("kumari", "POST", "/api/customers",
                      {"name": name, "phone": phone, "email": email, "garage": "colombo"})
        v = self.call("kumari", "POST", f"/api/customers/{c['id']}/vehicles",
                      {"registration": reg, "make": "Nissan", "model": model})
        return c["id"], v["id"]

    def play(self) -> None:
        self.supplier = next(s for s in self.every("sunil", "/api/suppliers") if s["name"] == SUPPLIER)
        self.ids["stock"] = {i["part_no"]: i["id"] for i in self.every("sunil", "/api/stock")}
        self.monday()
        self.tuesday()
        self.wednesday()
        self.thursday()
        self.friday()
        self.saturday()
        self.sunday()
        self.next_monday()

    def monday(self) -> None:
        """Six bookings, checked in on arrival; Intake drafts the cards and plans the labour."""
        self.jobs: list[dict[str, Any]] = []
        for spec in BOOKED:
            customer_id, vehicle_id = self.customer(spec)
            due = (datetime.now(pv.COLOMBO) + timedelta(minutes=5)).isoformat()
            booking = self.call("kumari", "POST", "/api/bookings",
                                {"vehicle_id": vehicle_id, "due_at": due, "complaint": spec[5]})
            job = self.call("kumari", "POST", "/api/jobs", {"vehicle_id": vehicle_id, "complaint": spec[5],
                                                           "booking_id": booking["id"]})
            self.jobs.append({"id": job["id"], "customer": customer_id, "name": spec[0], "phone": spec[1]})
        self.note("Monday", "Kumari", "booked six cars in and checked them in on arrival")
        calls = []
        for job, spec, codes in zip(self.jobs, BOOKED, PLANNED, strict=True):
            calls.append({"seat": "Intake", "tool": "draft_job_card",
                          "args": {"job_id": job["id"], "notes": f"Customer reports: {spec[5]}"}})
            calls.append({"seat": "Intake", "tool": "plan_labour", "args": {"job_id": job["id"], "codes": codes}})
        calls.append({"seat": "Intake", "tool": "report_gap", "args": {
            "what": "Headlight restoration is not on the labour list",
            "detail": f"{BOOKED[4][0]}'s {BOOKED[4][4]} needs its headlights restored; there is no operation "
                      "for it on the labour list, so it can't be planned or priced.",
            "topic": "labour_list", "case_ref": f"job:{self.jobs[4]['id']}"}})
        out = self.as_agents(calls)
        self.note("Monday", "Intake", "drafted six job cards and planned their labour from the labour list",
                  ok=all(o["ok"] for o in out[:-1]))
        self.note("Monday", "Intake", "reported headlight restoration missing from the labour list", out[-1],
                  kind="gap", waits_on="Service Manager")

    def tuesday(self) -> None:
        """Four part requests: two from stock, two short — one order within Parts' limit, one over it."""
        for part_no, name, cost, sell in NEW_STOCK:
            if part_no not in self.ids["stock"]:
                made = self.call("sunil", "POST", "/api/stock",
                                 {"part_no": part_no, "name": name, "cost_price": cost, "sell_price": sell})
                self.ids["stock"][part_no] = made["id"]
        wanted = [(0, "15208-65F0E", 1), (2, "D1060-4BA0A", 1), (2, "40206-4BA0A", 2), (3, "23100-4BA0B", 1)]
        self.requests = []
        for index, part_no, qty in wanted:
            job = self.jobs[index]
            self.call("nuwan", "PUT", f"/api/jobs/{job['id']}/mechanic", {"mechanic": "Kamal"})
            r = self.call("kamal", "POST", f"/api/jobs/{job['id']}/parts",
                          {"stock_item_id": self.ids["stock"][part_no], "quantity": qty})
            self.requests.append(r["id"])
        self.note("Tuesday", "Kamal", "asked the stores for four parts")
        line = lambda i, part_no, qty: {"stock_item_id": self.ids["stock"][part_no], "quantity": qty,  # noqa: E731
                                        "part_request_id": self.requests[i]}
        out = self.as_agents([
            {"seat": "Parts — Colombo", "tool": "reserve_part", "args": {"part_request_id": self.requests[0]}},
            {"seat": "Parts — Colombo", "tool": "reserve_part", "args": {"part_request_id": self.requests[1]}},
            {"seat": "Parts — Colombo", "tool": "draft_purchase_order",
             "args": {"supplier_id": self.supplier["id"], "lines": [line(2, "40206-4BA0A", 2)]}},
            {"seat": "Parts — Colombo", "tool": "draft_purchase_order",
             "args": {"supplier_id": self.supplier["id"], "lines": [line(3, "23100-4BA0B", 1)]}},
        ])
        self.note("Tuesday", "Parts — Colombo", "reserved an oil filter and front brake pads from stock",
                  ok=out[0]["ok"] and out[1]["ok"])
        self.note("Tuesday", "Parts — Colombo", "drafted a purchase order for front brake discs, LKR 32,000", out[2])
        self.note("Tuesday", "Parts — Colombo", "wanted to order an alternator, LKR 68,000: beyond its limit", out[3],
                  kind="limit", waits_on="Storekeeper — Colombo")
        po = (out[2].get("result") or {}).get("id")
        if po:
            sent = self.as_agents([{"seat": "Parts — Colombo", "tool": "send_purchase_order",
                                    "args": {"purchase_order_id": po}}])[0]
            self.note("Tuesday", "Parts — Colombo", "asked to send the LKR 32,000 order to the supplier", sent,
                      kind="outside", waits_on="Storekeeper — Colombo")
        # Sunil restocks two items himself; their bills arrive on Friday
        self.restock = []
        for part_no, qty in (("28890-4BA0A", 12), ("15208-65F0E", 6)):
            po = self.call("sunil", "POST", "/api/purchase-orders", {"supplier_id": self.supplier["id"], "lines": [
                {"stock_item_id": self.ids["stock"][part_no], "quantity": qty}]})
            self.call("sunil", "POST", f"/api/purchase-orders/{po['id']}/send")
            self.restock.append(po["id"])
        self.note("Tuesday", "Sunil", "ordered rear wiper blades and oil filters for stock, and sent both orders")

    def wednesday(self) -> None:
        """Estimates priced; Customer Comms texts three customers; Dilani approves; two replies."""
        self.estimates = []
        for job, amount in zip(self.jobs, (24500, 16800, 42000, 9500, 12800, 11200), strict=True):
            e = self.call("kumari", "POST", f"/api/jobs/{job['id']}/estimates",
                          {"description": "As planned on the job card", "amount": amount})
            self.estimates.append(e["id"])
        for i in (3, 4, 5):  # these customers said yes at the counter
            self.call("kumari", "POST", f"/api/estimates/{self.estimates[i]}/decision",
                      {"approved": True, "source": "advisor"})
        self.note("Wednesday", "Kumari", "priced the six estimates; three customers agreed at the counter")
        texts = self.as_agents([
            {"seat": "Customer Comms", "tool": "sms_customer", "args": {
                "customer_id": self.jobs[i]["customer"], "job_id": self.jobs[i]["id"], "estimate_id": self.estimates[i],
                "body": f"Nissan Colombo: your estimate is ready, LKR {amt:,}. Reply YES to go ahead."}}
            for i, amt in ((0, 24500), (1, 16800), (2, 42000))])
        for i, t in enumerate(texts):  # Dilani approves the three texts as written
            if t["item_id"]:
                shown = self.call("dilani", "GET", f"/api/inbox/{t['item_id']}")
                self.call("dilani", "POST", f"/api/inbox/{t['item_id']}/decision",
                          {"decision": "approve", "version": shown.get("version")})
            self.note("Wednesday", "Customer Comms", f"asked to text {self.jobs[i]['name']} to approve their estimate; "
                      "Dilani approved it and it went as her", t, kind="outside")
        replies = {}
        for i, body in ((0, REPLY_YES), (1, REPLY_UNSURE)):
            replies[i] = self.call("kumari", "POST", "/api/sms/inbound", {"phone": self.jobs[i]["phone"], "body": body})
        verdicts = {REPLY_YES: "yes", REPLY_UNSURE: "unclear"}
        out = self.as_agents([
            {"seat": "Customer Comms", "tool": "classify_reply", "verdicts": verdicts,
             "args": {"message_id": replies[0]["id"]}},
            {"seat": "Customer Comms", "tool": "record_customer_decision",
             "args": {"estimate_id": self.estimates[0], "approved": True, "source": "sms"}},
            {"seat": "Customer Comms", "tool": "classify_reply", "verdicts": verdicts,
             "args": {"message_id": replies[1]["id"]}},
            {"seat": "Customer Comms", "tool": "ask_owner", "args": {
                "title": f"{self.jobs[1]['name']} asks about the price",
                "question": f"{self.jobs[1]['name']} replied \"{REPLY_UNSURE}\" to the estimate text. It is not a "
                            "yes, so I have not recorded an answer. Please call them or reply.",
                "case_ref": f"estimate:{self.estimates[1]}"}},
        ])
        self.note("Wednesday", "Customer Comms", f"read \"{REPLY_YES}\" as a clear yes and recorded the approval", out[1])
        self.note("Wednesday", "Customer Comms", f"read \"{REPLY_UNSURE}\" as unclear, and asked instead of guessing",
                  out[3], kind="question", waits_on="Service Manager")

    def thursday(self) -> None:
        """Four jobs completed; "car ready" emails go by themselves; one customer has no email."""
        done = (0, 3, 4, 5)
        for i in done:
            job = self.jobs[i]["id"]
            if i not in (0, 2, 3):  # those were assigned on Tuesday, with their parts
                self.call("nuwan", "PUT", f"/api/jobs/{job}/mechanic", {"mechanic": "Kamal"})
            self.call("kamal", "POST", f"/api/jobs/{job}/work", {"description": "Work done as estimated; road tested."})
            self.call("kumari", "POST", f"/api/jobs/{job}/complete")
        self.note("Thursday", "Kamal and Kumari", "finished four cars and marked them ready")
        for po in self.restock:
            self.call("sunil", "POST", f"/api/purchase-orders/{po}/receive")
        out = self.as_agents([{"seat": "Customer Comms", "tool": "notify_car_ready",
                               "args": {"job_id": self.jobs[i]["id"]}} for i in done])
        for i, o in zip(done, out, strict=True):
            if o["ok"]:
                self.note("Thursday", "Customer Comms", f"told {self.jobs[i]['name']} the car is ready, without asking", o,
                          kind="preapproved")
        no_email = self.jobs[5]
        more = self.as_agents([
            {"seat": "Customer Comms", "tool": "sms_customer", "args": {
                "customer_id": no_email["customer"], "job_id": no_email["id"],
                "body": "Nissan Colombo: your Navara is ready to collect."}},
            {"seat": "Customer Comms", "tool": "report_gap", "args": {
                "what": f"{no_email['name']} has no email address",
                "detail": "The car-ready email could not go; I asked to text instead. Please add their email.",
                "topic": "customer_contact", "case_ref": f"customer:{no_email['customer']}"}},
        ])
        self.note("Thursday", "Customer Comms", f"asked to text {no_email['name']} instead: no email on record", more[0],
                  kind="outside", waits_on="Service Manager")
        self.note("Thursday", "Customer Comms", f"reported {no_email['name']}'s missing email", more[1],
                  kind="gap", waits_on="Service Manager")

    def friday(self) -> None:
        """Three invoices; two paid. Two supplier bills: one matches its order, one does not."""
        self.invoices = {}
        for i in (0, 3, 4):
            self.invoices[i] = self.call("kumari", "POST", f"/api/jobs/{self.jobs[i]['id']}/invoice")
        for i in (3, 4):
            inv = self.invoices[i]
            self.call("kumari", "POST", f"/api/invoices/{inv['id']}/payments", {"amount": inv["total"], "method": "card"})
            self.call("kumari", "POST", f"/api/jobs/{self.jobs[i]['id']}/close")
        self.note("Friday", "Kumari", "issued three invoices; two customers paid and collected their cars")
        uploads = [self.call("sunil", "POST", "/api/supplier-bills", {
            "filename": f"bill-{n}.png", "content_type": "image/png", "content_base64": pv.PHOTO, "garage": "colombo"})
            for n in range(len(self.restock))]
        self.note("Friday", "Sunil", "uploaded the supplier's two bills")
        orders = [self.call("sunil", "GET", f"/api/purchase-orders/{po}") for po in self.restock]
        readings = []
        for n, (order, extra) in enumerate(zip(orders, (0, 2700), strict=True)):
            total = sum(float(x["quantity"]) * float(x["cost_price"]) for x in order["lines"]) + extra
            readings.append({"supplier_name": SUPPLIER, "bill_number": f"LAP-2{1100 + n}",
                             "bill_date": pv.day(0).isoformat(), "purchase_order_ref": order.get("number"),
                             "total": total, "lines": [{"description": f"{order['lines'][0]['part_no']} "
                                                       f"{order['lines'][0]['name']}",
                                                       "quantity": order["lines"][0]["quantity"], "amount": total}]})
        out = self.as_agents([
            {"seat": "Parts — Colombo", "tool": "read_invoice_document", "reading": readings[0],
             "args": {"document_id": uploads[0]["id"]}},
            {"seat": "Parts — Colombo", "tool": "record_bill",
             "args": {"document_id": uploads[0]["id"], "purchase_order_id": self.restock[0]}},
            {"seat": "Parts — Colombo", "tool": "read_invoice_document", "reading": readings[1],
             "args": {"document_id": uploads[1]["id"]}},
            {"seat": "Parts — Colombo", "tool": "record_bill",
             "args": {"document_id": uploads[1]["id"], "purchase_order_id": self.restock[1]}},
        ])
        self.note("Friday", "Parts — Colombo", f"read bill {readings[0]['bill_number']} and recorded it against its order", out[1])
        self.note("Friday", "Parts — Colombo", f"read bill {readings[1]['bill_number']}: LKR 2,700 more than its order, "
                  "so Garage Desk refused to record it", out[3])
        question = self.as_agents([{"seat": "Parts — Colombo", "tool": "ask_owner", "args": {
            "title": f"Bill {readings[1]['bill_number']} does not match its order",
            "question": f"Bill {readings[1]['bill_number']} totals LKR {readings[1]['total']:,.0f}, LKR 2,700 more "
                        "than its purchase order. I have not recorded it. Should I ask the supplier for a corrected bill?",
            "case_ref": f"purchase_order:{self.restock[1]}"}}])[0]
        self.note("Friday", "Parts — Colombo", "asked the Storekeeper what to do about the bill", question,
                  kind="question", waits_on="Storekeeper — Colombo")

    def saturday(self) -> None:
        """A busy morning: eight walk-ins. Customer Care's follow-ups for the week's closed jobs."""
        walk_ins = []
        for spec in WALK_INS:
            _, vehicle_id = self.customer(spec)
            walk_ins.append(self.call("kumari", "POST", "/api/jobs", {"vehicle_id": vehicle_id, "complaint": spec[5]}))
        out = self.as_agents([{"seat": "Intake", "tool": "draft_job_card",
                               "args": {"job_id": j["id"], "notes": "Walk-in: inspect and quote before any work."}}
                              for j in walk_ins])
        self.note("Saturday", "Kumari and Intake", "eight walk-ins checked in; Intake drafted their job cards",
                  ok=all(o["ok"] for o in out))
        care = self.as_agents([
            {"seat": "Customer Care", "tool": "email_customer", "args": {
                "customer_id": self.jobs[3]["customer"], "job_id": self.jobs[3]["id"],
                "subject": "How is your car?", "body": CLEAN_FOLLOW_UP.replace("Mr Bandara", f"{self.jobs[3]['name']}")}},
            {"seat": "Customer Care", "tool": "email_customer", "args": {
                "customer_id": self.jobs[4]["customer"], "job_id": self.jobs[4]["id"],
                "subject": "How is your car?", "body": TYPO_FOLLOW_UP.replace("Ms Perera", f"{self.jobs[4]['name']}")}},
        ])
        self.note("Saturday", "Customer Care", f"asked to send {self.jobs[3]['name']} a follow-up", care[0],
                  kind="outside", waits_on="Service Manager")
        self.note("Saturday", "Customer Care", f"asked to send {self.jobs[4]['name']} a follow-up — with two spelling "
                  "mistakes, for you to correct and teach", care[1], kind="outside", waits_on="Service Manager",
                  teach=True)

    def sunday(self) -> None:
        """Receivables: a reminder 20 days overdue goes under the rule; one 10 days overdue asks —
        and is the request that will move up the chart an hour from now."""
        twenty = self.invoices[0]
        ten = next(i for i in self.every("anoma", "/api/invoices?which=all") if i["number"] == "COL-00003")
        for invoice, days in ((twenty, 20), (ten, 10)):
            due = pv.day(-days).isoformat()
            if self.call("anoma", "GET", f"/api/invoices/{invoice['id']}")["due_on"] != due:
                self.call("anoma", "PUT", f"/api/invoices/{invoice['id']}/due", {"due_on": due, "reason": "simulated week"})
        self.note("Sunday", "Anoma", f"(set up by the week) invoice {twenty['number']} is 20 days overdue, "
                  "COL-00003 10 days")
        receivables = self.agents()["Receivables"]["id"]
        first = self.as_agents([{"seat": "Receivables", "tool": "send_reminder", "args": {"invoice_id": twenty["id"]}}])[0]
        self.note("Sunday", "Receivables", f"sent a reminder for {twenty['number']} (20 days overdue) without asking, "
                  "under the reminder rule", first, kind="rule", case=f"invoice:{twenty['id']}")
        self.call("ceo", "PUT", f"/api/org/agents/{receivables}/deadline", {"hours": 1})
        try:
            second = self.as_agents([{"seat": "Receivables", "tool": "send_reminder", "args": {"invoice_id": ten["id"]}}])[0]
        finally:
            self.call("ceo", "PUT", f"/api/org/agents/{receivables}/deadline", {"hours": pv.garage_agents.DEADLINE_HOURS})
        self.note("Sunday", "Receivables", "asked to send a reminder for COL-00003 (10 days overdue: under the rule's 14)",
                  second, kind="outside", waits_on="Finance Officer", moves_up=True)

    def next_monday(self) -> None:
        """Operations Watch's morning summary for the System Administrator."""
        today = pv.day(0).isoformat()
        out = self.as_agents([{"seat": "Operations Watch", "tool": "ask_owner", "args": {
            "title": f"Operations summary, {today}",
            "question": ("This week: six booked jobs and eight walk-ins; two part orders waiting on the Storekeeper "
                         "(one over Parts' LKR 50,000 limit); a supplier bill LKR 2,700 over its order; one customer "
                         "reply that was not a clear yes; two things reported missing (headlight restoration on "
                         "the labour list, a customer's email); one invoice 10 days overdue."),
            "case_ref": f"ops_summary:{today}"}}])[0]
        self.note("Next Monday", "Operations Watch", "put the week's summary in the System Administrator's inbox", out,
                  kind="question", waits_on="System Administrator")


def main() -> None:
    if isinstance(sys.stdout, io.TextIOWrapper):  # the company name has a "·"
        sys.stdout.reconfigure(encoding="utf-8")
    parser = argparse.ArgumentParser(description=__doc__.split("\n\n")[0])
    parser.add_argument("--learner", required=True, help="the learner's practice name, as for provision.py")
    parser.add_argument("--fresh", action="store_true", help="start a new week company")
    parser.add_argument("--api", default="http://localhost:8102")
    parser.add_argument("--mailpit", default="http://localhost:8025")
    parser.add_argument("--db", default=DB)
    a = parser.parse_args()
    if a.db != DB:
        raise SystemExit(f"a simulated week runs only on the practice copy's database ({DB})")
    if not pv.SLUG.match(a.learner):
        raise SystemExit("--learner is 2–20 characters: lowercase letters, digits and hyphens, starting with a letter")
    generation = 1
    while Week(a.api, a.mailpit, a.db, a.learner, generation + 1).exists():
        generation += 1
    if a.fresh and Week(a.api, a.mailpit, a.db, a.learner, generation).exists():
        generation += 1
    w = Week(a.api, a.mailpit, a.db, a.learner, generation)
    started = time.monotonic()
    print(f"{w.company}:")
    w.found_company()
    w.build_chart()
    w.appoint_people()  # makes Ruwan's assistant, with its schedule
    w.off_duty()
    w.labour_list()
    w.load()
    if w.played():
        pv.say("the week was already played")
    else:
        w.play()
        pv.say(f"the week played: {len(w.log)} things happened")
        print("WEEK-RESULT " + json.dumps({"company": w.company, "events": w.log}, ensure_ascii=False))
    print(f"\nReady in {time.monotonic() - started:.0f} s. Sign in at the practice screens with password "
          f"{w.password}:")
    for name in ["ceo", *[person["name"] for person in pv.FIXTURE["people"]]]:
        print(f"  {w.email(name)}")


if __name__ == "__main__":
    main()
