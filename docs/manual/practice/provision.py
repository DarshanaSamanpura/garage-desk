"""Create a learner's own practice company in the practice copy (Phase 2 Major Task 5).

    python provision.py --learner ravi            # create it, or finish creating it
    python provision.py --learner ravi --fresh    # a new one: "Nissan · ravi · 2", new addresses

Run it with the backend's Python (it imports the project's set-up appliers), while the
practice backend is running. Everything goes through the product: the API as the person
who would do each step, Cradle's own set-up scripts for the first administrator and the
chart, and, for the two inbox items an agent would have raised, the same agent gate a
live agent's tool call goes through. Nothing is written to the database directly.

It is safe to run again: each step looks first and does only what is missing. The
starting data (``fixture.json``) is loaded once, when the company has no customers yet.

Addresses: ``<name>.<learner>@nissan.example`` — ``ceo.ravi@``, ``kumari.ravi@`` — and,
for generation N, ``kumari.ravi.N@``. Cradle cannot delete a person or a company, so a
fresh start is a new company with new addresses; the old one stays, unused.
"""
from __future__ import annotations

import argparse
import base64
import io
import json
import os
import re
import subprocess  # nosec B404
import sys
import time
from dataclasses import dataclass
from datetime import datetime, timedelta
from pathlib import Path
from typing import Any
from zoneinfo import ZoneInfo

import httpx

HERE = Path(__file__).resolve().parent
BACKEND = HERE.parents[2] / "backend"
sys.path.insert(0, str(BACKEND))

import labour  # noqa: E402 — beside this file

from agent import garage_agents, garage_groups  # noqa: E402

FIXTURE = json.loads((HERE / "fixture.json").read_text(encoding="utf-8"))
COLOMBO = ZoneInfo("Asia/Colombo")
SLUG = re.compile(r"^[a-z][a-z0-9-]{1,19}$")
#: A 1×1 PNG, standing in for the mechanic's photo of the seized wiper motor.
PHOTO = base64.b64encode(bytes.fromhex(
    "89504e470d0a1a0a0000000d4948445200000001000000010806000000"
    "1f15c4890000000d49444154789c6360f8cfc0f01f0005fe02fe0ccc59e70000000049454e44ae426082")).decode()


@dataclass(frozen=True)
class Crew:
    """Who does each step of a job: Colombo's people, or the CEO in Jaffna."""
    advisor: str
    foreman: str
    mechanic: str
    manager: str


class Practice:
    """One learner's company, generation ``generation``, reached through ``api``."""

    def __init__(self, api: str, mailpit: str, db: str, learner: str, generation: int) -> None:
        self.http = httpx.Client(base_url=api, timeout=120)
        self.mailpit = mailpit
        self.db = db
        self.learner = learner
        self.generation = generation
        self.password = FIXTURE["password"]
        suffix = "" if generation == 1 else f" · {generation}"
        self.company = f"{FIXTURE['company']} · {learner}{suffix}"
        self._tokens: dict[str, dict[str, str]] = {}

    # ── who ──────────────────────────────────────────────────────────────
    def email(self, name: str) -> str:
        tail = self.learner if self.generation == 1 else f"{self.learner}.{self.generation}"
        return f"{name}.{tail}@nissan.example"

    def as_(self, name: str) -> dict[str, str]:
        if name not in self._tokens:
            r = self.http.post("/api/login", json={"email": self.email(name), "password": self.password})
            ok(r)
            self._tokens[name] = {"Authorization": f"Bearer {r.json()['token']}"}
        return self._tokens[name]

    def call(self, who: str, method: str, path: str, body: Any = None, *, allow: tuple[int, ...] = ()) -> Any:
        r = self.http.request(method, path, headers=self.as_(who), json=body)
        if r.status_code in allow:
            return None
        return ok(r)

    def every(self, who: str, path: str) -> list[Any]:
        """Every item of a paged list (Decision 95), page after page."""
        items: list[Any] = []
        cursor = None
        while True:
            sep = "&" if "?" in path else "?"
            page = self.call(who, "GET", f"{path}{sep}limit=200" + (f"&cursor={cursor}" if cursor else ""))
            items += page["items"]
            cursor = page["next_cursor"]
            if not cursor:
                return items

    # ── the company ──────────────────────────────────────────────────────
    def exists(self) -> bool:
        r = self.http.post("/api/login", json={"email": self.email("ceo"), "password": self.password})
        return r.status_code == 200

    def found_company(self) -> None:
        r = self.http.post("/api/register", json={"email": self.email("ceo"), "password": self.password})
        if r.status_code not in (201, 409):
            ok(r)
        company = self.call("ceo", "GET", "/api/me/company", allow=(403, 404))
        if company and company.get("company") == self.company:
            return
        self.script("scripts.authz_grant", "--email", self.email("ceo"), "--tenant", self.company,
                    "--group", "tenant_admins", "--capabilities", "*")
        self._tokens.pop("ceo", None)
        say(f"{self.company}: founded, {self.email('ceo')} is its administrator")

    def build_chart(self) -> None:
        headers = self.as_("ceo")
        garage_groups.apply(self.http, headers)
        if not self.chart():
            self.script("scripts.org_import", "--email", self.email("ceo"), "--template", FIXTURE["template"])
        garage_agents.apply(self.http, headers)
        say("groups, the Nissan chart, its agents and its garages: set up")

    def chart(self) -> list[dict[str, Any]]:
        return self.call("ceo", "GET", "/api/org/chart")

    def position(self, key: str) -> dict[str, Any]:
        """A position by its template key (``nissan_finance_officer``) or its title."""
        for p in self.chart():
            ref = str(p.get("template_ref") or "")
            if ref.endswith(f":{key}") or p["title"] == key:
                return p
        raise SystemExit(f"no position {key!r} on {self.company}'s chart")

    # ── people ───────────────────────────────────────────────────────────
    def appoint_people(self) -> None:
        self.receptionist_post()
        for person in FIXTURE["people"]:
            self.join(person["name"])
            position = self.position(person["position"])
            if not any(h["id"] == self.user_id(person["name"]) for h in holders(position)):
                appointer = "priya" if person["position"] == FIXTURE["receptionist"]["title"] else "ceo"
                self.call(appointer, "PUT", f"/api/org/positions/{position['id']}/holders/{self.user_id(person['name'])}")
        say(f"{len(FIXTURE['people'])} people invited, joined and appointed")
        self.assistant()

    def user_id(self, name: str) -> str:
        return str(self.call(name, "GET", "/api/me")["user_id"])

    def join(self, name: str) -> None:
        email = self.email(name)
        self.call("ceo", "POST", "/api/admin/invitations", {"email": email}, allow=(409,))
        r = self.http.post("/api/register", json={"email": email, "password": self.password})
        if r.status_code not in (201, 409):
            ok(r)
        company = self.call(name, "GET", "/api/me/company", allow=(403, 404))
        if company and company.get("company") == self.company:
            return
        self.call(name, "POST", "/api/me/verify-email")
        ok(self.http.post("/api/verify-email", json={"token": self.mailed_token(email)}))
        self.call(name, "POST", "/api/me/invitation")
        self._tokens.pop(name, None)

    def mailed_token(self, email: str) -> str:
        for _ in range(30):
            found = httpx.get(f"{self.mailpit}/api/v1/search", params={"query": f"to:{email}"}).json()["messages"]
            for message in found:
                text = httpx.get(f"{self.mailpit}/api/v1/message/{message['ID']}").json()["Text"]
                m = re.search(r"token=([A-Za-z0-9_\-]+)", text)
                if m:
                    return m.group(1)
            time.sleep(1)
        raise SystemExit(f"no verification email for {email} in the practice mailbox ({self.mailpit})")

    def receptionist_post(self) -> None:
        spec = FIXTURE["receptionist"]
        groups = {g["name"]: g for g in garage_groups.all_pages(self.http, "/api/admin/groups", self.as_("ceo"))}
        group = groups.get(spec["group"]) or self.call("ceo", "POST", "/api/admin/groups",
                                                       {"name": spec["group"], "description": spec["description"]})
        for key in spec["capabilities"]:
            self.call("ceo", "PUT", f"/api/admin/groups/{group['id']}/capabilities/{key}")
        self.join(spec["added_by"])
        self.join(spec["groups_by"])
        manager = self.position(spec["beneath"])
        self.appoint(spec["added_by"], manager)
        self.appoint(spec["groups_by"], self.position("nissan_system_admin"))
        if not any(p["title"] == spec["title"] for p in self.chart()):
            self.call(spec["added_by"], "POST", "/api/org/positions", {"title": spec["title"], "reports_to": manager["id"]})
        post = self.position(spec["title"])
        for name in (spec["group"], "assistant_owners"):
            gid = (groups.get(name) or group)["id"]
            self.call(spec["groups_by"], "PUT", f"/api/admin/groups/{gid}/members/{post['id']}")

    def appoint(self, name: str, position: dict[str, Any]) -> None:
        uid = self.user_id(name)
        if not any(h["id"] == uid for h in holders(position)):
            self.call("ceo", "PUT", f"/api/org/positions/{position['id']}/holders/{uid}")

    def assistant(self) -> None:
        spec = FIXTURE["assistant"]
        owner = spec["owner"]
        mine = garage_groups.all_pages(self.http, "/api/org/agents", self.as_(owner))
        if any(a["title"] == spec["title"] for a in mine):
            return
        seat_of_owner = self.position("nissan_system_admin")
        seat = self.call(owner, "POST", "/api/org/agents", {"title": spec["title"], "reports_to": seat_of_owner["id"],
                                                            "description": spec["description"]})
        for key in spec["capabilities"]:
            self.call(owner, "PUT", f"/api/org/agents/{seat['id']}/delegations/{key}")
        self.call(owner, "POST", f"/api/org/agents/{seat['id']}/schedules",
                  {**spec["schedule"], "timezone": "Asia/Colombo"})
        say(f"{owner}'s assistant set up, with no budget yet")

    # ── the starting data ────────────────────────────────────────────────
    def labour_list(self) -> None:
        """The illustrative labour list and garage rates, kept by Dilani (Decision 97)."""
        added, rates = labour.load(self.http, self.as_("dilani"))
        say(f"labour list: {added} operations added, {rates} rates set" if added or rates else "labour list: already there")

    def load(self) -> None:
        if self.call("ceo", "GET", "/api/customers?limit=1")["items"]:
            invoiced = sum(1 for j in FIXTURE["jobs"] if "invoice" in j)  # the last steps of the jobs
            if len(self.every("ceo", "/api/invoices?which=all")) < invoiced:
                raise SystemExit("the starting data is only partly loaded (a run stopped part way): "
                                 "start a new company with --fresh")
            self.agent_items()
            say("starting data: already loaded")
            return
        self.ids: dict[str, Any] = {"stock": {}, "vehicle": {}}
        self.stock_and_purchases()
        self.customers()
        for job in FIXTURE["jobs"]:
            self.job(job)
        self.agent_items()
        say("starting data loaded: 7 customers, 7 jobs, 3 invoices in Colombo and 1 in Jaffna, stock and bills")

    def stock_and_purchases(self) -> None:
        """Sunil's supplier, stock and opening orders. They may be there already, from a
        run that stopped early, so each is looked for first."""
        known = {s["name"]: s for s in self.every("sunil", "/api/suppliers")}
        for s in FIXTURE["suppliers"]:
            self.supplier = known.get(s["name"]) or self.call("sunil", "POST", "/api/suppliers", s)
        stocked = {i["part_no"]: i for i in self.every("sunil", "/api/stock")}
        for item in FIXTURE["stock"]:
            made = stocked.get(item["part_no"]) or self.call("sunil", "POST", "/api/stock", {
                "part_no": item["part_no"], "name": item["name"], "cost_price": item["cost"], "sell_price": item["sell"]})
            self.ids["stock"][item["part_no"]] = made["id"]
            if item["reorder"] is not None:
                self.call("sunil", "PUT", f"/api/stock/{made['id']}/reorder",
                          {"reorder_level": item["reorder"], "preferred_supplier_id": self.supplier["id"]})
        billed = {b["bill_number"] for b in self.every("anoma", "/api/supplier-bills?unpaid_only=false")}
        for purchase in FIXTURE["purchases"]:
            if purchase["bill"] not in billed:
                self.buy([(self.ids["stock"][p], q, None) for p, q in purchase["lines"]], purchase)

    def customers(self) -> None:
        for c in FIXTURE["customers"]:
            by = c.get("by", "kumari")
            customer = self.call(by, "POST", "/api/customers", {k: c.get(k) for k in ("name", "phone", "email", "garage")})
            v = c["vehicle"]
            vehicle = self.call(by, "POST", f"/api/customers/{customer['id']}/vehicles",
                                {k: v[k] for k in ("registration", "make", "model")})
            if "mileage_km" in v:
                self.call(by, "PATCH", f"/api/vehicles/{vehicle['id']}/service",
                          {"mileage_km": v["mileage_km"], "next_service_km": v.get("next_service_km")})
            self.ids["vehicle"][v["registration"]] = (vehicle["id"], customer["id"])

    def buy(self, lines: list[tuple[str, float, str | None]], spec: dict[str, Any]) -> None:
        """Order, send, receive, enter the supplier's bill and pay it — Sunil, then Anoma."""
        po = self.call("sunil", "POST", "/api/purchase-orders", {"supplier_id": self.supplier["id"], "lines": [
            {"stock_item_id": s, "quantity": q, "part_request_id": r} for s, q, r in lines]})
        self.call("sunil", "POST", f"/api/purchase-orders/{po['id']}/send")
        self.call("sunil", "POST", f"/api/purchase-orders/{po['id']}/receive")
        po = self.call("sunil", "GET", f"/api/purchase-orders/{po['id']}")
        bill_lines = [{"description": f"{line['part_no']} {line['name']}", "quantity": line["quantity"],
                       "amount": float(line["quantity"]) * float(line["cost_price"])} for line in po["lines"]]
        total = sum(line["amount"] for line in bill_lines)
        bill = self.call("sunil", "POST", "/api/supplier-bills/entered", {
            "purchase_order_id": po["id"], "bill_number": spec["bill"], "bill_date": day(spec["bill_day"]).isoformat(),
            "lines": bill_lines, "total": total})
        self.call("anoma", "POST", f"/api/supplier-bills/{bill['id']}/payments", {"amount": total, "method": spec["paid"]})

    def job(self, spec: dict[str, Any]) -> None:
        """One job, as far as the fixture takes it, each step by the person who does it.
        In Jaffna, where nobody is appointed, the CEO does them all."""
        by = spec.get("by", "kumari")
        crew = Crew(by, foreman="ceo" if by == "ceo" else "nuwan", mechanic="ceo" if by == "ceo" else "kamal",
                    manager="ceo" if by == "ceo" else "priya")
        vehicle_id, customer_id = self.ids["vehicle"][spec["vehicle"]]
        jid = self.call(by, "POST", "/api/jobs", {"vehicle_id": vehicle_id, "complaint": spec["complaint"],
                                                  "mileage_in_km": spec.get("mileage_in_km")})["id"]
        if "notes" in spec:
            self.call(by, "PUT", f"/api/jobs/{jid}/draft", {"notes": spec["notes"]})
        if "promise" in spec:
            when = datetime.combine(day(spec["promise"]["day"]),
                                    datetime.strptime(spec["promise"]["time"], "%H:%M").time(), COLOMBO)
            self.call(crew.foreman, "PUT", f"/api/jobs/{jid}/promise", {"promised_at": when.isoformat()})
        estimate = self.call(by, "POST", f"/api/jobs/{jid}/estimates",
                             {"description": spec["estimate"]["description"], "amount": spec["estimate"]["amount"]})
        self.call(by, "POST", f"/api/estimates/{estimate['id']}/decision", {"approved": True, "source": "advisor"})
        if "mechanic" in spec:
            self.call(crew.foreman, "PUT", f"/api/jobs/{jid}/mechanic", {"mechanic": spec["mechanic"]})
        self.parts(crew.mechanic, jid, spec["estimate"].get("parts", []))
        for line in spec.get("work", []):
            self.call(crew.mechanic, "POST", f"/api/jobs/{jid}/work", {"description": line})
        if "extra" in spec:
            self.extra_work(crew, jid, customer_id, spec["extra"])
        if spec.get("ready"):
            self.finish(crew, jid, spec)

    def extra_work(self, crew: Crew, jid: str, customer_id: str, extra: dict[str, Any]) -> None:
        """The mechanic's finding, priced, agreed with the customer and done."""
        eid = self.call(crew.mechanic, "POST", f"/api/jobs/{jid}/findings", {"description": extra["description"]})["id"]
        if extra.get("photo"):
            self.call(crew.mechanic, "POST", f"/api/estimates/{eid}/photos",
                      {"content_type": "image/png", "content_base64": PHOTO})
        self.call(crew.advisor, "PUT", f"/api/estimates/{eid}/price", {"amount": extra["amount"]})
        if "discount" in extra:
            self.call(crew.advisor, "PUT", f"/api/estimates/{eid}/discount", {"percent": extra["discount"]})
        if "large_discount" in extra:
            self.call(crew.manager, "PUT", f"/api/estimates/{eid}/large-discount", {"percent": extra["large_discount"]})
        if "sms" in extra:
            self.call(crew.advisor, "POST", f"/api/customers/{customer_id}/sms",
                      {"body": extra["sms"], "job_id": jid, "estimate_id": eid})
            phone = self.call(crew.advisor, "GET", f"/api/customers/{customer_id}")["phone"]
            self.call(crew.advisor, "POST", "/api/sms/inbound", {"phone": phone, "body": extra["reply"]})
        # with the AI off nothing reads the SMS reply, so the advisor records the yes
        self.call(crew.advisor, "POST", f"/api/estimates/{eid}/decision", {"approved": True, "source": "advisor"})
        self.parts(crew.mechanic, jid, extra.get("parts", []))
        if "work" in extra:
            self.call(crew.mechanic, "POST", f"/api/jobs/{jid}/work", {"description": extra["work"], "estimate_id": eid})

    def finish(self, crew: Crew, jid: str, spec: dict[str, Any]) -> None:
        """Ready, invoiced, and whatever happened to the money after."""
        by, money = crew.advisor, spec["invoice"]
        self.call(by, "POST", f"/api/jobs/{jid}/complete")
        if by != "ceo":
            self.call(by, "POST", f"/api/jobs/{jid}/notify-ready")
        invoice = self.call(by, "POST", f"/api/jobs/{jid}/invoice")
        path = f"/api/invoices/{invoice['id']}"
        if "pay" in money:
            self.call(by, "POST", f"{path}/payments", {"amount": invoice["total"], "method": money["pay"]})
        if "due_day" in money:
            self.call("anoma", "PUT", f"{path}/due",
                      {"due_on": day(money["due_day"]).isoformat(), "reason": money["due_reason"]})
        if "credit_note" in money:
            self.call("ceo", "POST", f"{path}/credit-notes", money["credit_note"])
        if "refund" in money:
            self.call("ceo", "POST", f"{path}/refunds", money["refund"])
        if spec.get("close"):
            self.call(by, "POST", f"/api/jobs/{jid}/close")

    def parts(self, mechanic: str, job_id: str, wanted: list[dict[str, Any]]) -> None:
        for part in wanted:
            stock_id = self.ids["stock"][part["part_no"]]
            request = self.call(mechanic, "POST", f"/api/jobs/{job_id}/parts",
                                {"stock_item_id": stock_id, "quantity": part["quantity"]})
            if "order" in part:  # not in stock: ordered for this job, reserved when it arrives
                self.buy([(stock_id, part["quantity"], request["id"])], part["order"])
            else:
                self.call("sunil", "POST", f"/api/part-requests/{request['id']}/reserve")

    def agent_items(self) -> None:
        """The inbox items an agent would have raised, through the agent gate itself —
        each once: an item the seat already raised is left alone."""
        seats = {p["title"]: p for p in self.chart() if p.get("seat_type") == "agent"}
        stop = self.call("ceo", "GET", f"/api/org/agents/{next(iter(seats.values()))['id']}").get("stop")
        if stop and stop.get("scope") == "tenant":  # asleep (the course's away monitor): the gate refuses
            say("the company's agents are stopped: their inbox items are left until they are resumed")
            return
        for item in FIXTURE["inbox"]:
            who = item["addressed_to"]
            seat = seats[item["agent"]]["id"]
            mine = garage_groups.all_pages(self.http, "/api/inbox?state=all", self.as_(who))
            found = next((i for i in mine if i.get("raised_by_seat") == seat), None)
            if found is None:
                args = dict(item["args"])
                if "customer" in item:
                    customer = self.call("kumari", "GET", f"/api/customers?q={item['vehicle']}")["items"][0]
                    args["customer_id"] = customer["id"]
                    args["job_id"] = next(j["id"] for j in self.every("kumari", "/api/jobs?status=closed")
                                          if j["customer_id"] == customer["id"])
                agent_id = next(h["id"] for h in holders(seats[item["agent"]]))
                out = self.backend_python(str(HERE / "agent_call.py"), agent_id, item["call"], json.dumps(args))
                # a re-run gets the item it raised before; past its deadline that one has
                # moved to the seat above (409), so it is no longer this person's to decide
                found = self.call(who, "GET", f"/api/inbox/{json.loads(out.strip().splitlines()[-1])['item_id']}",
                                  allow=(409,))
                if found is None:
                    say(f"{item['agent']}'s item has already moved above {who}: left alone")
                    continue
            if item.get("approve") and found.get("state") == "open":
                shown = self.call(who, "GET", f"/api/inbox/{found['id']}")
                self.call(who, "POST", f"/api/inbox/{found['id']}/decision",
                          {"decision": "approve", "version": shown.get("version")})

    # ── running Cradle's scripts ─────────────────────────────────────────
    def env(self) -> dict[str, str]:
        """The backend's settings, pointed at the practice database, with the AI off."""
        env = dict(os.environ)
        url = env.get("APP_DB_URL") or dotenv("APP_DB_URL")
        if not url:
            raise SystemExit("APP_DB_URL is not set and backend/.env has none")
        env.update(APP_DB_URL=re.sub(r"/([^/?]+)(\?.*)?$", lambda m: f"/{self.db}{m.group(2) or ''}", url),
                   ANTHROPIC_API_KEY="", AUTHZ_CACHE_SIZE="0", PYTHONIOENCODING="utf-8")
        return env

    def script(self, module: str, *args: str) -> None:
        self.backend_python("-m", module, *args, stdin="\n".join([self.password] * 4) + "\n")

    def backend_python(self, *args: str, stdin: str | None = None) -> str:
        done = subprocess.run([sys.executable, *args], cwd=BACKEND, env=self.env(), input=stdin,  # nosec B603
                              capture_output=True, text=True, encoding="utf-8", check=False)
        if done.returncode != 0:
            raise SystemExit(f"{' '.join(args[:2])} failed:\n{done.stdout[-2000:]}\n{done.stderr[-2000:]}")
        return done.stdout


def holders(position: dict[str, Any]) -> list[dict[str, Any]]:
    return position.get("holders") or []


def day(offset: int) -> Any:
    return (datetime.now(COLOMBO) + timedelta(days=offset)).date()


def dotenv(key: str) -> str | None:
    path = BACKEND / ".env"
    if not path.exists():
        return None
    for line in path.read_text(encoding="utf-8").splitlines():
        if line.startswith(f"{key}="):
            return line.split("=", 1)[1].strip()
    return None


def ok(r: httpx.Response) -> Any:
    if r.status_code >= 400:
        raise SystemExit(f"{r.request.method} {r.request.url.path} → {r.status_code}: {r.text[:500]}")
    return None if r.status_code == 204 or not r.content else r.json()


def say(text: str) -> None:
    print(f"  {text}", flush=True)


def main() -> None:
    if isinstance(sys.stdout, io.TextIOWrapper):  # the company name has a "·"
        sys.stdout.reconfigure(encoding="utf-8")
    parser = argparse.ArgumentParser(description=__doc__.split("\n\n")[0])
    parser.add_argument("--learner", required=True, help="a short name: lowercase letters, digits and hyphens")
    parser.add_argument("--fresh", action="store_true", help="start a new company instead of finishing the latest")
    parser.add_argument("--api", default="http://localhost:8102")
    parser.add_argument("--mailpit", default="http://localhost:8025")
    parser.add_argument("--db", default="garage_desk_manual")
    a = parser.parse_args()
    if not SLUG.match(a.learner):
        raise SystemExit("--learner is 2–20 characters: lowercase letters, digits and hyphens, starting with a letter")
    generation = 1
    while Practice(a.api, a.mailpit, a.db, a.learner, generation + 1).exists():
        generation += 1
    if a.fresh and Practice(a.api, a.mailpit, a.db, a.learner, generation).exists():
        generation += 1
    p = Practice(a.api, a.mailpit, a.db, a.learner, generation)
    started = time.monotonic()
    print(f"{p.company}:")
    p.found_company()
    p.build_chart()
    p.appoint_people()
    p.labour_list()
    p.load()
    print(f"\nReady in {time.monotonic() - started:.0f} s. Sign in at the practice screens with password "
          f"{p.password}:")
    for name in ["ceo", *[person["name"] for person in FIXTURE["people"]]]:
        print(f"  {p.email(name)}")


if __name__ == "__main__":
    main()
