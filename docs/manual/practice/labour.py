"""Give a practice company the illustrative standard labour list and garage rates (Decision 97).

    python labour.py --email ceo@nissan.example        # the shared company (bootstrap.sh)

``provision.py`` calls ``load`` for each learner's company. Through the product's API as
someone who may keep the list (the Service Manager, or the administrator); safe to run
again: an operation already on the list and a rate already set are left alone.
"""
from __future__ import annotations

import argparse
import json
from pathlib import Path
from typing import Any

import httpx

FIXTURE = json.loads((Path(__file__).parent / "fixture.json").read_text(encoding="utf-8"))["labour"]


def load(http: Any, headers: dict[str, str]) -> tuple[int, int]:
    """Add the operations the list lacks and the rates not yet set; how many of each."""
    have = set()
    cursor = None
    while True:
        page = _ok(http.get("/api/labour", headers=headers,
                            params={"include_retired": "true", "limit": 200, **({"cursor": cursor} if cursor else {})}))
        have |= {o["code"] for o in page["items"]}
        cursor = page["next_cursor"]
        if not cursor:
            break
    added = 0
    for code, name, hours in FIXTURE["operations"]:
        if code not in have:
            _ok(http.put(f"/api/labour/{code}", headers=headers, json={"name": name, "hours": hours}))
            added += 1
    rates = {r["garage"]: r["rate"] for r in _ok(http.get("/api/labour-rates", headers=headers))["items"]}
    set_ = 0
    for garage, rate in FIXTURE["rates"].items():
        if garage in rates and rates[garage] is None:
            _ok(http.put(f"/api/labour-rates/{garage}", headers=headers, json={"rate": rate}))
            set_ += 1
    return added, set_


def _ok(response: Any) -> Any:
    if response.status_code >= 400:
        raise SystemExit(f"{response.request.method} {response.request.url} → {response.status_code}: {response.text}")
    return response.json()


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__.split("\n\n")[0])
    parser.add_argument("--email", required=True, help="someone who may keep the list, e.g. the administrator")
    parser.add_argument("--password", default="GarageDesk#2026")
    parser.add_argument("--api", default="http://localhost:8102")
    a = parser.parse_args()
    with httpx.Client(base_url=a.api, timeout=60) as http:
        token = _ok(http.post("/api/login", json={"email": a.email, "password": a.password}))["token"]
        added, set_ = load(http, {"Authorization": f"Bearer {token}"})
    print(f"labour list: {added} operations added, {set_} rates set")


if __name__ == "__main__":
    main()
