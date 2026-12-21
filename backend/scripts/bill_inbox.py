"""Watch a folder for suppliers' bills and upload each one — an outside source of bills
for the Parts agent to pick up (AGENT.md §11, Decision 85).

    python -m scripts.bill_inbox --url http://localhost:8100 --folder ./bill-inbox \\
        --email sunil@nissan.example

Prompts for the password unless ``BILL_INBOX_PASSWORD`` is set. Every PDF, PNG or JPEG
dropped into the folder is uploaded through ``POST /api/supplier-bills`` as that person,
exactly as if they had uploaded it on the Supplier bills page, so its event wakes the
garage's Parts agent. An uploaded file moves to ``uploaded/``; a refused one to
``refused/``, beside a ``.txt`` giving the reason. A file that fails for any other reason
(the backend is down) stays, and is tried again on the next pass.
"""

from __future__ import annotations

import argparse
import base64
import getpass
import os
import sys
import time
from pathlib import Path

import httpx

TYPES = {".pdf": "application/pdf", ".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg"}


def waiting(folder: Path) -> list[Path]:
    """Bills in the folder, oldest first: files of a bill type, not hidden or partial."""
    files = [p for p in folder.iterdir() if p.is_file() and p.suffix.lower() in TYPES
             and not p.name.startswith((".", "~"))]
    return sorted(files, key=lambda p: (p.stat().st_mtime, p.name))


def upload_one(http: httpx.Client, headers: dict[str, str], path: Path,
               garage: str | None = None) -> tuple[str, str]:
    """Upload one bill; returns ("uploaded", id), ("refused", reason) or ("retry", reason)."""
    body = {"filename": path.name, "content_type": TYPES[path.suffix.lower()],
            "content_base64": base64.b64encode(path.read_bytes()).decode("ascii"), "garage": garage}
    try:
        response = http.post("/api/supplier-bills", headers=headers, json=body)
    except httpx.HTTPError as err:
        return "retry", str(err)
    if response.status_code == 201:
        return "uploaded", str(response.json()["id"])
    if 400 <= response.status_code < 500 and response.status_code != 401:
        return "refused", f"{response.status_code}: {response.text}"
    return "retry", f"{response.status_code}: {response.text}"


def file_away(path: Path, outcome: str, detail: str) -> Path:
    """Move a handled bill to uploaded/ or refused/; a refusal keeps its reason beside it."""
    target_dir = path.parent / outcome
    target_dir.mkdir(exist_ok=True)
    target = target_dir / path.name
    if target.exists():
        target = target_dir / f"{path.stem}-{int(time.time())}{path.suffix}"
    path.replace(target)
    if outcome == "refused":
        target.with_suffix(target.suffix + ".txt").write_text(detail + "\n", encoding="utf-8")
    return target


def sweep(http: httpx.Client, headers: dict[str, str], folder: Path,
          garage: str | None = None) -> list[tuple[str, str, str]]:
    """One pass over the folder: (file, outcome, detail) for each bill tried."""
    done = []
    for path in waiting(folder):
        outcome, detail = upload_one(http, headers, path, garage)
        if outcome != "retry":
            file_away(path, outcome, detail)
        done.append((path.name, outcome, detail))
    return done


def main(argv: list[str] | None = None) -> int:  # pragma: no cover - I/O
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--url", default="http://localhost:8000")
    parser.add_argument("--folder", type=Path, required=True)
    parser.add_argument("--email", required=True)
    parser.add_argument("--garage", default=None, help="for a company-wide seat: the garage")
    parser.add_argument("--every", type=float, default=5.0, help="seconds between passes")
    parser.add_argument("--once", action="store_true", help="one pass, then stop")
    args = parser.parse_args(argv)
    args.folder.mkdir(parents=True, exist_ok=True)
    password = os.environ.get("BILL_INBOX_PASSWORD") or getpass.getpass("Password: ")
    with httpx.Client(base_url=args.url, timeout=60) as http:
        login = http.post("/api/login", json={"email": args.email, "password": password})
        if login.status_code != 200:
            print(f"login failed: {login.status_code} {login.text}", file=sys.stderr)
            return 1
        headers = {"Authorization": f"Bearer {login.json()['token']}"}
        print(f"watching {args.folder.resolve()} — drop a bill in to upload it", flush=True)
        while True:
            for name, outcome, detail in sweep(http, headers, args.folder, args.garage):
                print(f"{name}: {outcome} {detail}", flush=True)
            if args.once:
                return 0
            time.sleep(args.every)


if __name__ == "__main__":  # pragma: no cover
    sys.exit(main())
