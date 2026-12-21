"""Garage Desk course server: serves the manual and the course, and keeps each learner's progress.

Standard library only (no install step). Run from the repo root:

    python docs/manual/course/server/course_server.py            # http://localhost:8091/course/
    python docs/manual/course/server/course_server.py --host 0.0.0.0   # shared on a team machine

Progress lives in SQLite at docs/manual/course/server/data/progress.db (git-ignored). The course is
a learning tool, not part of Garage Desk: this is not the product's database or memory.

Learners identify themselves by name and email, with no password. That is enough to keep each
person's place, and is not access control: anyone who can reach the server can read the team page.
Keep it on localhost or a trusted internal network.

API (JSON):
    GET  /api/course/ping                -> {"ok": true, "practice_url", "mailbox_url"}: the addresses
                                         the course page links to (--practice-url, --mailbox-url)
    GET  /api/course/progress?email=...  -> {"email", "name", "done": {"l1/s1": true, ...}, "started"}
    PUT  /api/course/progress            body {"email", "name", "done", "started"} -> merged progress
    POST /api/course/reset               body {"email"} -> blank progress
    GET  /api/course/team                -> [{"email", "name", "done": [keys], "updated_at"}]
    POST /api/course/export              body {"email", "pin"} -> every learner, for the CSV download;
                                         only for the admin email and PIN in data/admin.json
                                         ({"email": "...", "pin": "..."}, git-ignored, so the PIN
                                         never reaches the repo), or, with no file, in the settings
                                         COURSE_ADMIN_EMAIL and COURSE_ADMIN_PIN. Neither: no export.
    GET  /api/course/practice?email=...  -> this learner's practice company: {"slug", "generation",
                                         "state", "company", "tail", "error", "ahead"}
    POST /api/course/practice            body {"email", "fresh"} -> creates the learner's company, or
                                         with "fresh": true resets it (a new one; Cradle cannot delete
                                         the old). Runs docs/manual/practice/provision.py with the
                                         backend's Python, one company at a time; poll GET for "ready".
    POST /api/course/practice/seen       body {"email"} -> as GET /practice; the course page says "still
                                         here" with it every few minutes, and a sleeping company's
                                         agents are woken first, and so are their week company's.
    GET  /api/course/week?email=...      -> this learner's simulated week (Decision 103): {"state",
                                         "company", "tail", "error", "ahead", "played"}
    POST /api/course/week                body {"email"} -> starts a new week: a fresh week company,
                                         "Nissan · <slug> · week" (· N from the second), made and
                                         played by docs/manual/practice/week.py on the same one-at-a-
                                         time worker as practice companies; poll GET for "ready".
    GET  /api/course/week/summary?email=... -> the end-of-week summary: what happened, by day, as
                                         the week played, and, read live from Garage Desk as its
                                         people, what still waits and whether the request with a
                                         one-hour wait has moved up to the CEO.

Away monitor (Decision 101): every 5 minutes, the agents of a ready practice company whose learner
has not been heard from for 30 minutes are stopped, as its administrator, with Cradle's company
switch (POST /api/org/tenant/agents/stop); "still here" resumes them. An agent someone stopped by
hand stays stopped (the company switch is separate from an agent's own). A failed call is retried at
the next check.

A learner's week company sleeps and wakes with the same away monitor, on the same "still here".

A learner's practice company: any learner may create or reset their own (Phase 2 open question 3).
Its slug comes from their email and is unique among learners. Its people sign in as
<name>.<tail>@nissan.example, where the tail is the slug, plus ".N" from the second generation.
"""

from __future__ import annotations

import argparse
import hmac
import json
import os
import queue
import re
import sqlite3
import subprocess  # nosec B404
import sys
import threading
import time
import urllib.error
import urllib.request
from datetime import UTC, datetime, timedelta
from functools import partial
from http import HTTPStatus
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from typing import Any
from urllib.parse import parse_qs, urlsplit

HERE = Path(__file__).resolve().parent
MANUAL = HERE.parent.parent  # docs/manual: served as the site root
DB_PATH = HERE / "data" / "progress.db"
ADMIN_PATH = HERE / "data" / "admin.json"
STEP_KEY = re.compile(r"^l\d{1,3}/s\d{1,3}$")
EMAIL = re.compile(r"^[^@\s]{1,100}@[^@\s]{1,150}$")
MAX_BODY = 64 * 1024
PRACTICE = MANUAL / "practice"
BACKEND = MANUAL.parent.parent / "backend"
SLUG = re.compile(r"^[a-z][a-z0-9-]{1,19}$")  # provision.py's own rule
CEO_LINE = re.compile(r"^\s*ceo\.([a-z][a-z0-9-]{1,19})(?:\.(\d+))?@nissan\.example\s*$", re.MULTILINE)
HEAD_LINE = re.compile(r"^Nissan · [a-z0-9-]+(?: · (\d+))?:")
WEEK_CEO_LINE = re.compile(r"^\s*ceo\.([a-z][a-z0-9-]{1,19})\.week(?:\.(\d+))?@nissan\.example\s*$", re.MULTILINE)
WEEK_RESULT = re.compile(r"^WEEK-RESULT (\{.*\})\s*$", re.MULTILINE)
PRACTICE_COLS = {"practice_slug": "TEXT", "practice_gen": "INTEGER", "practice_state": "TEXT",
                 "practice_error": "TEXT", "practice_at": "TEXT",
                 "practice_seen_at": "TEXT", "practice_asleep": "INTEGER",
                 "week_gen": "INTEGER", "week_state": "TEXT", "week_error": "TEXT", "week_at": "TEXT",
                 "week_result": "TEXT", "week_asleep": "INTEGER"}
#: Set by main(): how provision.py is run. No python (an imported server, as in tests) runs nothing.
PROVISION: dict[str, Any] = {"python": None, "api": "http://localhost:8102",
                             "mailpit": "http://localhost:8025", "timeout": 900}
#: Where the course page sends people: the practice screens and the mailbox, as they reach them.
PUBLIC: dict[str, str] = {"practice_url": "http://localhost:5182", "mailbox_url": "http://localhost:8025"}

#: The away monitor: how long without a word from the learner, and how often to look.
AWAY = {"minutes": 30, "every_s": 300}
AWAY_REASON = "The learner is away from the course (the practice copy's away monitor)."

_lock = threading.Lock()
_jobs: queue.Queue[tuple[str, str, bool]] = queue.Queue()  # (kind, email, fresh)
_waiting: list[str] = []  # "<kind>:<email>" queued or being made, in order


def _db() -> sqlite3.Connection:
    DB_PATH.parent.mkdir(parents=True, exist_ok=True)
    con = sqlite3.connect(DB_PATH)
    con.execute("CREATE TABLE IF NOT EXISTS learners (email TEXT PRIMARY KEY, name TEXT NOT NULL, "
                "done TEXT NOT NULL, started INTEGER NOT NULL, updated_at TEXT NOT NULL)")
    have = {r[1] for r in con.execute("PRAGMA table_info(learners)")}
    for col, kind in PRACTICE_COLS.items():
        if col not in have:
            con.execute(f"ALTER TABLE learners ADD COLUMN {col} {kind}")
    return con


def _now() -> str:
    return datetime.now(UTC).isoformat(timespec="seconds")


def _blank(email: str) -> dict[str, Any]:
    return {"email": email, "name": "", "done": {}, "started": False, "updated_at": None}


def norm_email(value: object) -> str:
    email = str(value or "").strip().lower()
    if not EMAIL.match(email):
        raise ValueError("a valid email is needed")
    return email


def clean_done(value: object) -> set[str]:
    if not isinstance(value, dict):
        return set()
    return {k for k, v in value.items() if v is True and isinstance(k, str) and STEP_KEY.match(k)}


def _row(con: sqlite3.Connection, email: str) -> dict[str, Any] | None:
    r = con.execute("SELECT email, name, done, started, updated_at FROM learners WHERE email = ?",
                    (email,)).fetchone()
    if not r:
        return None
    return {"email": r[0], "name": r[1], "done": {k: True for k in json.loads(r[2])},
            "started": bool(r[3]), "updated_at": r[4]}


def _admin() -> dict[str, str] | None:
    try:
        a = json.loads(ADMIN_PATH.read_text(encoding="utf-8"))
    except OSError:
        a = {"email": os.environ.get("COURSE_ADMIN_EMAIL", ""), "pin": os.environ.get("COURSE_ADMIN_PIN", "")}
    except ValueError:
        return None
    if not isinstance(a, dict) or not a.get("email") or not a.get("pin"):
        return None
    return {"email": str(a["email"]).strip().lower(), "pin": str(a["pin"])}


def is_admin(email: str) -> bool:
    a = _admin()
    return bool(a and a["email"] == email)


def check_export(email: str, pin: str) -> bool:
    a = _admin()
    return bool(a and a["email"] == email and hmac.compare_digest(a["pin"].encode(), pin.encode()))


def get_progress(email: str) -> dict[str, Any]:
    with _lock:
        con = _db()
        try:
            out = _row(con, email) or _blank(email)
        finally:
            con.close()
    out["can_export"] = is_admin(email)
    return out


def merge_progress(email: str, name: str, done: set[str], started: bool) -> dict[str, Any]:
    """Completed steps only ever grow: a step done in any browser stays done (until a reset)."""
    with _lock:
        con = _db()
        try:
            old = _row(con, email)
            keys = (set(old["done"]) if old else set()) | done
            name = name or (old["name"] if old else "")
            started = started or bool(old and old["started"]) or bool(keys)
            con.execute("INSERT INTO learners (email, name, done, started, updated_at) "
                        "VALUES (?, ?, ?, ?, ?) ON CONFLICT(email) DO UPDATE SET name = excluded.name, "
                        "done = excluded.done, started = excluded.started, "
                        "updated_at = excluded.updated_at",
                        (email, name, json.dumps(sorted(keys)), int(started), _now()))
            con.commit()
            return _row(con, email) or _blank(email)
        finally:
            con.close()


def reset_progress(email: str) -> dict[str, Any]:
    with _lock:
        con = _db()
        try:
            con.execute("UPDATE learners SET done = '[]', started = 0, updated_at = ? WHERE email = ?",
                        (_now(), email))
            con.commit()
            return _row(con, email) or _blank(email)
        finally:
            con.close()


def team() -> list[dict[str, Any]]:
    with _lock:
        con = _db()
        try:
            rows = con.execute("SELECT email, name, done, updated_at, practice_slug, practice_gen, "
                               "practice_state FROM learners ORDER BY updated_at DESC").fetchall()
        finally:
            con.close()
    return [{"email": e, "name": n, "done": json.loads(d), "updated_at": u,
             "practice": _practice_view(slug, gen, state, None)}
            for e, n, d, u, slug, gen, state in rows]


# ── the learner's practice company ───────────────────────────────────────
def slug_for(email: str, taken: set[str]) -> str:
    """A provision.py slug from the email's local part, unique among the learners'."""
    base = re.sub(r"[^a-z0-9]+", "-", email.split("@", 1)[0].lower()).strip("-")[:16].strip("-")
    if not base or not base[0].isalpha():
        base = ("l" + base)[:16].rstrip("-")
    if len(base) < 2:
        base += "x"
    slug, n = base, 1
    while slug in taken:
        n += 1
        slug = f"{base}-{n}"
    return slug


def tail(slug: str, gen: int) -> str:
    return slug if gen <= 1 else f"{slug}.{gen}"


def week_tail(slug: str, gen: int) -> str:
    return f"{slug}.week" if gen <= 1 else f"{slug}.week.{gen}"


def _practice_view(slug: str | None, gen: int | None, state: str | None,
                   error: str | None) -> dict[str, Any]:
    made = bool(slug and gen)
    return {"slug": slug, "generation": gen if made else None, "state": state or "none",
            "company": (f"Nissan · {slug}" + (f" · {gen}" if gen and gen > 1 else "")) if made else None,
            "tail": tail(slug, gen) if slug and gen else None, "error": error}


def get_practice(email: str) -> dict[str, Any]:
    with _lock:
        con = _db()
        try:
            r = con.execute("SELECT practice_slug, practice_gen, practice_state, practice_error "
                            "FROM learners WHERE email = ?", (email,)).fetchone()
        finally:
            con.close()
        ahead = _waiting.index(f"practice:{email}") if f"practice:{email}" in _waiting else None
    out = _practice_view(*(r or (None, None, None, None)))
    out["ahead"] = ahead
    return out


def _set_practice(con: sqlite3.Connection, email: str, state: str, error: str | None = None,
                  slug: str | None = None, gen: int | None = None) -> None:
    """Set the state and error; the slug and generation only change when given."""
    con.execute("UPDATE learners SET practice_state = ?, practice_error = ?, "
                "practice_slug = COALESCE(?, practice_slug), practice_gen = COALESCE(?, practice_gen), "
                "practice_at = ? WHERE email = ?", (state, error, slug, gen, _now(), email))


def request_practice(email: str, fresh: bool) -> dict[str, Any]:
    """Queue creating this learner's company, or with ``fresh``, a new one in its place."""
    with _lock:
        con = _db()
        try:
            r = con.execute("SELECT practice_slug, practice_state FROM learners WHERE email = ?",
                            (email,)).fetchone()
            if r is None:
                raise ValueError("start the course first")
            slug, state = r
            if state in ("queued", "creating"):
                raise ValueError("your company is already being made")
            if not slug:
                taken = {x for (x,) in con.execute("SELECT practice_slug FROM learners "
                                                   "WHERE practice_slug IS NOT NULL")}
                slug = slug_for(email, taken)
            _set_practice(con, email, "queued", slug=slug)
            con.commit()
        finally:
            con.close()
        _waiting.append(f"practice:{email}")
    _jobs.put(("practice", email, fresh))
    return get_practice(email)


def run_provision(slug: str, fresh: bool) -> tuple[int | None, str | None]:
    """Run provision.py. Returns (generation if known, error or None)."""
    if not PROVISION["python"]:
        return None, "the course server can't find the backend's Python to run provision.py"
    args = [PROVISION["python"], str(PRACTICE / "provision.py"), "--learner", slug, "--api", PROVISION["api"],
            "--mailpit", PROVISION["mailpit"]]
    if fresh:
        args.append("--fresh")
    try:
        done = subprocess.run(args, cwd=PRACTICE, capture_output=True, text=True,  # nosec B603
                              encoding="utf-8", errors="replace", timeout=PROVISION["timeout"],
                              check=False, env={**os.environ, "PYTHONIOENCODING": "utf-8"})
    except (OSError, subprocess.TimeoutExpired) as e:
        return None, f"provision.py did not finish: {e}"[:300]
    ceo = CEO_LINE.search(done.stdout)
    head = HEAD_LINE.match(done.stdout)
    gen = (int(ceo.group(2) or 1) if ceo else int(head.group(1) or 1) if head else None)
    if done.returncode != 0 or not ceo:
        lines = [x for x in (done.stdout + "\n" + done.stderr).splitlines() if x.strip()]
        return gen, (lines[-1].strip() if lines else f"provision.py exited {done.returncode}")[:300]
    return gen, None


def provision_one(email: str, fresh: bool) -> None:
    with _lock:
        con = _db()
        try:
            slug, gen = con.execute("SELECT practice_slug, practice_gen FROM learners WHERE email = ?",
                                    (email,)).fetchone()
            _set_practice(con, email, "creating")
            con.commit()
        finally:
            con.close()
    # A learner's first company is always a new one (--fresh), so a slug someone used outside the
    # course is never shared; a retry after a failure finishes the one already started.
    new_gen, error = run_provision(slug, fresh or not gen)
    with _lock:
        con = _db()
        try:
            _set_practice(con, email, "failed" if error else "ready", error, gen=new_gen)
            con.commit()
        finally:
            con.close()


# ── the simulated week (Decision 103) ───────────────────────────────────
def get_week(email: str) -> dict[str, Any]:
    with _lock:
        con = _db()
        try:
            r = con.execute("SELECT practice_slug, week_gen, week_state, week_error, week_result IS NOT NULL "
                            "FROM learners WHERE email = ?", (email,)).fetchone()
        finally:
            con.close()
        ahead = _waiting.index(f"week:{email}") if f"week:{email}" in _waiting else None
    slug, gen, state, error, played = r or (None, None, None, None, False)
    made = bool(slug and gen)
    return {"state": state or "none", "error": error, "ahead": ahead, "played": bool(played),
            "company": (f"Nissan · {slug} · week" + (f" · {gen}" if gen and gen > 1 else "")) if made else None,
            "tail": week_tail(slug, gen) if slug and gen else None}


def request_week(email: str) -> dict[str, Any]:
    """Queue a new week: a fresh week company, made and played by week.py."""
    with _lock:
        con = _db()
        try:
            r = con.execute("SELECT practice_slug, week_state FROM learners WHERE email = ?", (email,)).fetchone()
            if r is None:
                raise ValueError("start the course first")
            slug, state = r
            if state in ("queued", "creating"):
                raise ValueError("your week is already being made")
            if not slug:
                taken = {x for (x,) in con.execute("SELECT practice_slug FROM learners "
                                                   "WHERE practice_slug IS NOT NULL")}
                slug = slug_for(email, taken)
                con.execute("UPDATE learners SET practice_slug = ? WHERE email = ?", (slug, email))
            con.execute("UPDATE learners SET week_state = 'queued', week_error = NULL, week_at = ? WHERE email = ?",
                        (_now(), email))
            con.commit()
        finally:
            con.close()
        _waiting.append(f"week:{email}")
    _jobs.put(("week", email, True))
    return get_week(email)


def run_week(slug: str) -> tuple[int | None, str | None, str | None]:
    """Run week.py --fresh. Returns (generation if known, error or None, the result's JSON or None)."""
    if not PROVISION["python"]:
        return None, "the course server can't find the backend's Python to run week.py", None
    args = [PROVISION["python"], str(PRACTICE / "week.py"), "--learner", slug, "--api", PROVISION["api"],
            "--mailpit", PROVISION["mailpit"], "--fresh"]
    try:
        done = subprocess.run(args, cwd=PRACTICE, capture_output=True, text=True,  # nosec B603
                              encoding="utf-8", errors="replace", timeout=PROVISION["timeout"] * 2,
                              check=False, env={**os.environ, "PYTHONIOENCODING": "utf-8"})
    except (OSError, subprocess.TimeoutExpired) as e:
        return None, f"week.py did not finish: {e}"[:300], None
    ceo = WEEK_CEO_LINE.search(done.stdout)
    result = WEEK_RESULT.search(done.stdout)
    gen = int(ceo.group(2) or 1) if ceo else None
    if done.returncode != 0 or not ceo or not result:
        lines = [x for x in (done.stdout + "\n" + done.stderr).splitlines() if x.strip() and not x.startswith("WEEK-RESULT")]
        return gen, (lines[-1].strip() if lines else f"week.py exited {done.returncode}")[:300], None
    return gen, None, result.group(1)


def week_one(email: str) -> None:
    with _lock:
        con = _db()
        try:
            (slug,) = con.execute("SELECT practice_slug FROM learners WHERE email = ?", (email,)).fetchone()
            con.execute("UPDATE learners SET week_state = 'creating', week_at = ? WHERE email = ?", (_now(), email))
            con.commit()
        finally:
            con.close()
    gen, error, result = run_week(slug)
    with _lock:
        con = _db()
        try:
            if error:
                con.execute("UPDATE learners SET week_state = 'failed', week_error = ?, week_at = ? WHERE email = ?",
                            (error, _now(), email))
            else:
                con.execute("UPDATE learners SET week_state = 'ready', week_error = NULL, week_gen = ?, "
                            "week_result = ?, week_asleep = 0, week_at = ? WHERE email = ?",
                            (gen, result, _now(), email))
            con.commit()
        finally:
            con.close()


def week_summary(email: str) -> dict[str, Any]:
    """What happened in the learner's week, as it played, and what is true now in Garage Desk."""
    with _lock:
        con = _db()
        try:
            r = con.execute("SELECT practice_slug, week_gen, week_result FROM learners WHERE email = ?",
                            (email,)).fetchone()
        finally:
            con.close()
    if not r or not r[2]:
        raise ValueError("no simulated week yet: start one first")
    slug, gen, raw = r
    result = json.loads(raw)
    where = week_tail(slug, gen)
    out: dict[str, Any] = {**get_week(email), "events": result["events"], "waiting": None, "moved_up": None}
    try:
        ceo = _login(f"ceo.{where}@nissan.example")
        out["waiting"] = _get("/api/process/bottlenecks", ceo)["items"]
        up = next((e for e in result["events"] if e.get("moves_up") and e.get("item_id")), None)
        if up:
            anoma = _login(f"anoma.{where}@nissan.example")
            moved = _status(f"/api/inbox/{up['item_id']}", anoma) == HTTPStatus.CONFLICT
            out["moved_up"] = {"item_id": up["item_id"], "moved": moved}
    except (OSError, ValueError, KeyError, TypeError) as e:  # the backend may be down; the events still show
        out["live_error"] = str(e)[:200]
    return out


def _login(email: str) -> str:
    password = json.loads((PRACTICE / "fixture.json").read_text(encoding="utf-8"))["password"]
    return str(_post("/api/login", {"email": email, "password": password})["token"])


def _get(path: str, token: str) -> Any:
    req = urllib.request.Request(PROVISION["api"] + path, headers={"Authorization": f"Bearer {token}"})
    with urllib.request.urlopen(req, timeout=20) as r:  # nosec B310
        return json.loads(r.read())


def _status(path: str, token: str) -> int:
    """The status of a GET: 200, or the error's (409 for an item that moved up the chart)."""
    try:
        _get(path, token)
    except urllib.error.HTTPError as e:
        return e.code
    return HTTPStatus.OK


# ── the away monitor ─────────────────────────────────────────────────────
def switch_agents(slug: str, gen: int, action: str, week: bool = False) -> str | None:
    """Stop or resume every agent in this learner's company (or, with ``week``, their week
    company), as its administrator. Returns an error, or None. ``action`` is "stop" or "resume"."""
    password = json.loads((PRACTICE / "fixture.json").read_text(encoding="utf-8"))["password"]
    email = f"ceo.{week_tail(slug, gen) if week else tail(slug, gen)}@nissan.example"
    try:
        token = _post("/api/login", {"email": email, "password": password})["token"]
        _post(f"/api/org/tenant/agents/{action}", {"reason": AWAY_REASON} if action == "stop" else None, token)
    except (OSError, ValueError, KeyError, TypeError) as e:  # URLError and HTTPError are OSErrors
        return f"{action} {email}: {e}"[:300]
    return None


def _post(path: str, body: dict[str, Any] | None, token: str | None = None) -> Any:
    headers = {"Content-Type": "application/json"}
    if token:
        headers["Authorization"] = f"Bearer {token}"
    req = urllib.request.Request(PROVISION["api"] + path, method="POST",
                                 data=json.dumps(body or {}).encode("utf-8"), headers=headers)
    with urllib.request.urlopen(req, timeout=20) as r:  # nosec B310
        raw = r.read()
    return json.loads(raw) if raw else None


def _mark_asleep(email: str, asleep: bool, week: bool = False) -> None:
    sql = ("UPDATE learners SET week_asleep = ? WHERE email = ?" if week
           else "UPDATE learners SET practice_asleep = ? WHERE email = ?")
    with _lock:
        con = _db()
        try:
            con.execute(sql, (1 if asleep else 0, email))
            con.commit()
        finally:
            con.close()


def still_here(email: str) -> dict[str, Any]:
    """The learner is on the course: note it, and wake their company's agents if asleep."""
    with _lock:
        con = _db()
        try:
            con.execute("UPDATE learners SET practice_seen_at = ? WHERE email = ?", (_now(), email))
            con.commit()
            r = con.execute("SELECT practice_slug, practice_gen, practice_state, practice_asleep, "
                            "week_gen, week_state, week_asleep FROM learners WHERE email = ?", (email,)).fetchone()
        finally:
            con.close()
    if r:
        for gen, state, asleep, week in ((r[1], r[2], r[3], False), (r[4], r[5], r[6], True)):
            if asleep and state == "ready":
                error = switch_agents(r[0], gen, "resume", week)
                if error is None:
                    _mark_asleep(email, False, week)
                else:
                    print(f"away monitor: {error}", file=sys.stderr, flush=True)
    return get_practice(email)


def put_away_to_sleep(now: datetime | None = None) -> list[str]:
    """Stop the agents of every ready company whose learner has been away. Returns their emails."""
    cutoff = ((now or datetime.now(UTC)) - timedelta(minutes=AWAY["minutes"])).isoformat(timespec="seconds")
    with _lock:
        con = _db()
        try:
            away = [(*row, False) for row in con.execute(
                "SELECT email, practice_slug, practice_gen FROM learners "
                "WHERE practice_state = 'ready' AND COALESCE(practice_asleep, 0) = 0 "
                "AND (practice_seen_at IS NULL OR practice_seen_at < ?)", (cutoff,))]
            away += [(*row, True) for row in con.execute(
                "SELECT email, practice_slug, week_gen FROM learners "
                "WHERE week_state = 'ready' AND COALESCE(week_asleep, 0) = 0 "
                "AND (practice_seen_at IS NULL OR practice_seen_at < ?)", (cutoff,))]
        finally:
            con.close()
    slept = []
    for email, slug, gen, week in away:
        error = switch_agents(slug, gen, "stop", week)
        if error is None:
            _mark_asleep(email, True, week)
            slept.append(f"{email} (week)" if week else email)
        else:
            print(f"away monitor: {error}", file=sys.stderr, flush=True)
    return slept


def _monitor() -> None:
    while True:
        time.sleep(AWAY["every_s"])
        try:
            put_away_to_sleep()
        except Exception as e:  # noqa: BLE001 - the monitor must outlive one bad check
            print(f"away monitor: {e}", file=sys.stderr, flush=True)


def _worker() -> None:
    """One company at a time: making one drives the one practice backend hard."""
    while True:
        kind, email, fresh = _jobs.get()
        try:
            if kind == "week":
                week_one(email)
            else:
                provision_one(email, fresh)
        finally:
            with _lock:
                if f"{kind}:{email}" in _waiting:
                    _waiting.remove(f"{kind}:{email}")
            _jobs.task_done()


def recover_interrupted() -> None:
    """A company left half-made by a server restart shows as failed, so the learner can try again."""
    with _lock:
        con = _db()
        try:
            con.execute("UPDATE learners SET practice_state = 'failed', practice_error = "
                        "'the course server restarted while making it; try again' "
                        "WHERE practice_state IN ('queued', 'creating')")
            con.execute("UPDATE learners SET week_state = 'failed', week_error = "
                        "'the course server restarted while making it; try again' "
                        "WHERE week_state IN ('queued', 'creating')")
            con.commit()
        finally:
            con.close()


class Handler(SimpleHTTPRequestHandler):
    def end_headers(self) -> None:
        # Always revalidate, so lesson edits show on a plain reload.
        self.send_header("Cache-Control", "no-cache")
        super().end_headers()

    def log_message(self, format: str, *args: Any) -> None:
        if self.path.startswith("/api/"):
            super().log_message(format, *args)

    def _json(self, status: int, payload: object) -> None:
        body = json.dumps(payload).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def _body(self) -> dict[str, Any]:
        length = int(self.headers.get("Content-Length") or 0)
        if length <= 0 or length > MAX_BODY:
            raise ValueError("missing or oversized body")
        data = json.loads(self.rfile.read(length))
        if not isinstance(data, dict):
            raise ValueError("expected a JSON object")  # noqa: TRY004 - a bad request body, answered 400
        return data

    def _query_email(self) -> str:
        return norm_email(parse_qs(urlsplit(self.path).query).get("email", [""])[0])

    def _read(self, route: str) -> tuple[int, object] | None:
        """GET routes."""
        if route == "/api/course/ping":
            return HTTPStatus.OK, {"ok": True, **PUBLIC}
        if route == "/api/course/progress":
            return HTTPStatus.OK, get_progress(self._query_email())
        if route == "/api/course/practice":
            return HTTPStatus.OK, get_practice(self._query_email())
        if route == "/api/course/week":
            return HTTPStatus.OK, get_week(self._query_email())
        if route == "/api/course/week/summary":
            return HTTPStatus.OK, week_summary(self._query_email())
        return None

    def _write(self, method: str, route: str) -> tuple[int, object] | None:
        """PUT and POST routes, each with a JSON body."""
        if (method, route) == ("PUT", "/api/course/progress"):
            b = self._body()
            return HTTPStatus.OK, merge_progress(
                norm_email(b.get("email")), str(b.get("name") or "").strip()[:100],
                clean_done(b.get("done")), b.get("started") is True)
        if (method, route) == ("POST", "/api/course/reset"):
            return HTTPStatus.OK, reset_progress(norm_email(self._body().get("email")))
        if (method, route) in (("POST", "/api/course/team"), ("POST", "/api/course/export")):
            # Everyone's names, emails and progress: the admin's email and PIN, never open.
            b = self._body()
            if check_export(norm_email(b.get("email")), str(b.get("pin") or "")):
                return HTTPStatus.OK, team()
            return HTTPStatus.FORBIDDEN, {"error": "wrong email or PIN"}
        if (method, route) == ("POST", "/api/course/practice/seen"):
            return HTTPStatus.OK, still_here(norm_email(self._body().get("email")))
        if (method, route) == ("POST", "/api/course/week"):
            return HTTPStatus.ACCEPTED, request_week(norm_email(self._body().get("email")))
        if (method, route) == ("POST", "/api/course/practice"):
            b = self._body()
            return HTTPStatus.ACCEPTED, request_practice(norm_email(b.get("email")), b.get("fresh") is True)
        return None

    def _api(self, method: str) -> None:
        route = urlsplit(self.path).path.rstrip("/")
        try:
            out = self._read(route) if method == "GET" else self._write(method, route)
            self._json(*(out or (HTTPStatus.NOT_FOUND, {"error": "no such endpoint"})))
        except ValueError as e:  # includes json.JSONDecodeError
            self._json(HTTPStatus.BAD_REQUEST, {"error": str(e)})

    def do_GET(self) -> None:
        if self.path.startswith("/api/"):
            self._api("GET")
        elif self.path in ("/", ""):
            self.send_response(HTTPStatus.FOUND)
            self.send_header("Location", "/course/")
            self.end_headers()
        else:
            super().do_GET()

    def do_PUT(self) -> None:
        if self.path.startswith("/api/"):
            self._api("PUT")
        else:
            self.send_error(HTTPStatus.METHOD_NOT_ALLOWED)

    def do_POST(self) -> None:
        if self.path.startswith("/api/"):
            self._api("POST")
        else:
            self.send_error(HTTPStatus.METHOD_NOT_ALLOWED)


def _venv_python() -> Path:
    win = BACKEND / ".venv" / "Scripts" / "python.exe"
    return win if sys.platform == "win32" else BACKEND / ".venv" / "bin" / "python"


def main() -> None:
    ap = argparse.ArgumentParser(description="Serve the Garage Desk manual and course, with saved progress.")
    ap.add_argument("--host", default="127.0.0.1", help="0.0.0.0 to share on a team machine")
    ap.add_argument("--port", type=int, default=8091)
    ap.add_argument("--practice-python", default=str(_venv_python()),
                    help="the backend's Python, which runs provision.py")
    ap.add_argument("--practice-api", default="http://localhost:8102", help="the practice backend")
    ap.add_argument("--practice-mailpit", default="http://localhost:8025",
                    help="Mailpit, as this server reaches it: practice companies verify their people there")
    ap.add_argument("--practice-url", default=PUBLIC["practice_url"],
                    help="the practice screens, as learners reach them")
    ap.add_argument("--mailbox-url", default=PUBLIC["mailbox_url"], help="the mailbox, as learners reach it")
    a = ap.parse_args()
    _db().close()
    PROVISION.update(python=a.practice_python if Path(a.practice_python).exists() else None,
                     api=a.practice_api, mailpit=a.practice_mailpit)
    PUBLIC.update(practice_url=a.practice_url.rstrip("/"), mailbox_url=a.mailbox_url.rstrip("/"))
    recover_interrupted()
    threading.Thread(target=_worker, name="provision", daemon=True).start()
    threading.Thread(target=_monitor, name="away-monitor", daemon=True).start()
    srv = ThreadingHTTPServer((a.host, a.port), partial(Handler, directory=str(MANUAL)))
    shown = "localhost" if a.host == "127.0.0.1" else a.host
    print(f"Garage Desk course on http://{shown}:{a.port}/course/", flush=True)
    srv.serve_forever()


if __name__ == "__main__":
    main()
