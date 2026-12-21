"""Configure a company's agent seats and garage boundaries — run once per company, as
its administrator, against the running backend, after ``make org-import``.
Idempotent: safe to run again.

    python -m scripts.garage_org --url http://localhost:8100 --email ceo@nissan.example

Prompts for the password. What is configured is ``agent/garage_agents.py``
(AGENT.md §3 → Organization and agents).
"""

from __future__ import annotations

import argparse
import getpass
import json
import sys

import httpx

from agent import garage_agents


def main(argv: list[str] | None = None) -> int:  # pragma: no cover - I/O
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--url", default="http://localhost:8000")
    parser.add_argument("--email", required=True)
    args = parser.parse_args(argv)
    with httpx.Client(base_url=args.url, timeout=60) as http:
        login = http.post("/api/login", json={"email": args.email,
                                              "password": getpass.getpass("Password: ")})
        if login.status_code != 200:
            print(f"login failed: {login.status_code} {login.text}", file=sys.stderr)
            return 1
        headers = {"Authorization": f"Bearer {login.json()['token']}"}
        print(json.dumps(garage_agents.apply(http, headers), indent=2))
    return 0


if __name__ == "__main__":  # pragma: no cover
    sys.exit(main())
