"""Create Garage Desk's groups in one company — run once per company, as its
administrator, against the running backend. Idempotent: safe to run again.

    python -m scripts.garage_groups --url http://localhost:8000 --email ceo@nissan.example

Prompts for the password. The groups and what each grants are
``agent/garage_groups.py`` (AGENT.md §10 → Roles and groups).
"""

from __future__ import annotations

import argparse
import getpass
import json
import sys

import httpx

from agent import garage_groups


def main(argv: list[str] | None = None) -> int:  # pragma: no cover - I/O
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--url", default="http://localhost:8000")
    parser.add_argument("--email", required=True)
    args = parser.parse_args(argv)
    with httpx.Client(base_url=args.url, timeout=30) as http:
        login = http.post("/api/login", json={"email": args.email,
                                              "password": getpass.getpass("Password: ")})
        if login.status_code != 200:
            print(f"login failed: {login.status_code} {login.text}", file=sys.stderr)
            return 1
        headers = {"Authorization": f"Bearer {login.json()['token']}"}
        print(json.dumps(garage_groups.apply(http, headers), indent=2))
    return 0


if __name__ == "__main__":  # pragma: no cover
    sys.exit(main())
