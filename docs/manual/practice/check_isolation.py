"""Prove two learners' practice companies never see each other (Phase 2 Major Task 5).

    python check_isolation.py --learners ravi tara

Both companies must already exist (``provision.py``). Then, through the API only:

- learner A's Kumari adds a customer; learner B's Kumari and CEO never find it, and
  B cannot open it, or A's invoices, even by id;
- each company's people (the administrators' list and the appointing search), groups,
  inbox and agent seats are its own, with nothing shared;
- each agent seat has its own memory fabric.

Prints one line per check and exits non-zero if any fails.
"""
from __future__ import annotations

import argparse
import io
import sys
import uuid
from pathlib import Path
from typing import Any

import httpx

sys.path.insert(0, str(Path(__file__).resolve().parent))

from provision import FIXTURE, Practice  # noqa: E402

failures: list[str] = []


def check(what: str, passed: bool) -> None:
    print(f"  {'ok  ' if passed else 'FAIL'} {what}", flush=True)
    if not passed:
        failures.append(what)


def latest(api: str, learner: str) -> Practice:
    generation = 1
    while Practice(api, "", "", learner, generation + 1).exists():
        generation += 1
    p = Practice(api, "", "", learner, generation)
    if not p.exists():
        raise SystemExit(f"no practice company for {learner!r}: run provision.py --learner {learner} first")
    return p


def every(p: Practice, who: str, path: str) -> list[dict[str, Any]]:
    from agent.garage_groups import all_pages
    return all_pages(p.http, path, p.as_(who))


def main() -> None:
    if isinstance(sys.stdout, io.TextIOWrapper):  # the company name has a "·"
        sys.stdout.reconfigure(encoding="utf-8")
    parser = argparse.ArgumentParser(description=__doc__.split("\n\n")[0])
    parser.add_argument("--learners", nargs=2, required=True, metavar=("A", "B"))
    parser.add_argument("--api", default="http://localhost:8102")
    args = parser.parse_args()
    a, b = (latest(args.api, learner) for learner in args.learners)
    print(f"{a.company} and {b.company}:")

    name = f"Isolation check {uuid.uuid4().hex[:8]}"
    made = a.call("kumari", "POST", "/api/customers", {"name": name, "phone": "0700000000"})
    check("A's Kumari finds the customer she added", any(c["id"] == made["id"] for c in
                                                        a.every("kumari", f"/api/customers?q={name}")))
    for who in ("kumari", "ceo", "anoma"):
        check(f"B's {who} does not find it", b.every(who, f"/api/customers?q={name}") == [])
    check("B's CEO cannot open it by id",
          b.http.get(f"/api/customers/{made['id']}", headers=b.as_("ceo")).status_code == 404)
    invoice = next(i for i in a.every("ceo", "/api/invoices?which=all") if i["number"] == "COL-00001")
    check("B's CEO cannot open A's COL-00001 by id",
          b.http.get(f"/api/invoices/{invoice['id']}", headers=b.as_("ceo")).status_code == 404)
    mine = {i["id"] for i in b.every("ceo", "/api/invoices?which=all")}
    check("each has its own COL-00001", invoice["id"] not in mine and len(mine) == len(
        [j for j in FIXTURE["jobs"] if "invoice" in j]))

    tails = {p.company: p.email("x").split("@")[0][1:] for p in (a, b)}  # ".ravi", ".tara.2"
    for p in (a, b):
        people = every(p, "ceo", "/api/admin/principals")
        emails = [str(x.get("email")) for x in people if x.get("email")]
        check(f"{p.company}: the administrators' people list is its own ({len(emails)} people)",
              bool(emails) and all(e.endswith(f"{tails[p.company]}@nissan.example") for e in emails))
        found = every(p, "priya", "/api/org/people")
        check(f"{p.company}: Priya's appointing search lists only its people",
              bool(found) and all(str(x["email"]).endswith(f"{tails[p.company]}@nissan.example") for x in found))

    groups = [{g["id"] for g in every(p, "ceo", "/api/admin/groups")} for p in (a, b)]
    check("no group is shared", not groups[0] & groups[1])
    inbox = [{i["id"] for i in every(p, "ruwan", "/api/inbox?state=all")} for p in (a, b)]
    check("each Ruwan has his own inbox item, and only his own", all(inbox) and not inbox[0] & inbox[1])
    seats = [every(p, "ceo", "/api/org/agents") for p in (a, b)]
    ids = [{s["id"] for s in s_} for s_ in seats]
    fabrics = [{s.get("fabric_name") for s in s_} for s_ in seats]
    check("no agent seat is shared", not ids[0] & ids[1])
    check("each agent seat has its own memory fabric",
          all(None not in f and len(f) == len(s) for f, s in zip(fabrics, seats, strict=True))
          and not fabrics[0] & fabrics[1])

    if failures:
        raise SystemExit(f"{len(failures)} check(s) failed")
    print("isolated: nothing of one company is visible to the other")


if __name__ == "__main__":
    try:
        main()
    except httpx.HTTPError as e:
        raise SystemExit(f"the practice backend did not answer: {e}") from None
