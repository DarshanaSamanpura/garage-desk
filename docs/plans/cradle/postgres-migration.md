# Cradle Core Development Plan — SSE-only transport + SQLite → PostgreSQL

**Source:** the 2026-09-27 planning session on branch `pg_migration` — **not** `AGENT.md`, which stays `brd_status: pristine` and describes a future downstream agent, not this template's own platform roadmap. This plan tracks *Cradle Core's own* work. The previous plan (HQ Integration) is archived at `docs/plans/hq-integration.md` with its ops-only Major Task 3 still open; it is carried forward in Notes/risks below, not re-planned here.
**Plan written:** 2026-09-27. **Last revised:** 2026-09-27 — Major Task 2 inserted, later tasks renumbered; see Resolved questions Q5.
**Status legend:** 🔴 todo · 🟡 in progress · 🟢 done · ⚪ deferred

This file is **not tracked in Cradle Core** (local `.git/info/exclude`) — it is a per-project working document, and this repo ships the template, not a plan. Downstream projects still commit theirs per `CLAUDE.md` Step 3.8. `make hq-sync` reads it from the working tree regardless of tracking.

Note for `hq_report.py`'s parser: every structured field below (`Goal`, `Status`, and every sub-task line) is kept to a single physical line — wrapping one across multiple lines breaks the line-based parser. Long lines are intentional.

---

## Overview

Seven major tasks. Tasks 1–2 finish the SSE transport story v1.8.0 started: it documented and enforced mandates it never implemented, leaving both a production nginx defect and two unimplemented frontend guards. Tasks 3–7 are the Postgres migration proper, ordered so each unblocks the next: rewrite the data layer, re-point the tests, provision the container stack, rewrite the docs and the locked stack decision, then cut the release.

**Decisions taken in the planning session:** SSE is the mandatory chat transport and every WebSocket remnant goes; psycopg 3 sync + `psycopg_pool.ConnectionPool` (route handlers stay plain `def`); testcontainers for tests (real SQL exercised, Docker becomes a prerequisite for the suite); no SQLAlchemy and no Alembic — the no-ORM / deps-light stance in `backend/CLAUDE.md` holds for two tables; the dev compose file runs its own Postgres while the production one expects an external managed database; released as **v1.9.0**.

**No data-migration work is needed.** Every existing downstream project already moved itself from SQLite to Postgres independently. Cradle Core is catching up to what its own users already do, not breaking them — which is also the core rationale for the decisions-log entry in Major Task 6.

**Out of scope:** the HippoDb memory fabric (untouched — not a SQL store, and `CLAUDE.md` forbids altering it); the `sessions` table's currently-unused status (ported as-is); a general test/lint CI step in `bitbucket-pipelines.yml`; WebSocket use by third-party vendor APIs we do not control (see Major Task 1.5).

---

## Major Task 1: Retire the WebSocket remnants and fix the SSE proxy config

**Goal:** SSE is the only chat transport the repo describes or configures for, and the production nginx config actually streams instead of buffering — v1.8.0 moved streaming from `/ws/chat` to `POST /api/chat/stream` but left the streaming-friendly proxy settings behind on the now-dead WebSocket block.
**Docs affected:** `frontend/README.md`, `docs/guides/VOICE-FEATURES.md`, `docs/protocols/HARDENING-TASKS.md` (new proxy check), inline comments in both Dockerfiles and `frontend/nginx.conf`.
**Status:** 🟢 done
**Estimated commits:** 1

### Sub-tasks
- 1.1 🟢 Fix the real defect in `frontend/nginx.conf`'s `location /api/` block — add `proxy_http_version 1.1`, `proxy_buffering off`, `proxy_cache off` and a long `proxy_read_timeout`, since that block now carries the SSE endpoint while the streaming-friendly settings (including `proxy_read_timeout 3600s`) sit on the dead `/ws/` block.
- 1.2 🟢 Delete the dead `location /ws/` block from `frontend/nginx.conf` and correct its file-header comment that still advertises proxying `/ws`.
- 1.3 🟢 Drop the unused `websockets>=13.0` production dependency from `backend/pyproject.toml` (zero imports anywhere in the backend) and from `backend/Dockerfile`'s explicit pip line, keeping `uvicorn[standard]` as-is so `uvloop`/`httptools` are retained.
- 1.4 🟢 Correct the stale transport references in comments and prose — `backend/Dockerfile` (`/ws/chat` → `POST /api/chat/stream`), `frontend/Dockerfile`, and `frontend/README.md`'s `backend client (HTTP + WS)`.
- 1.5 🟢 Reword only line 14 of `docs/guides/VOICE-FEATURES.md`, leaving every other WebSocket reference in that file intact — they describe xAI's `wss://api.x.ai/v1/realtime` realtime voice API, a third-party protocol Cradle does not choose.
- 1.6 🟢 Leave the deliberately historical WebSocket references untouched and say so in the commit message: `docs/guides/UPGRADING-CRADLE.md` (a version-detection heuristic — "still on `/ws/chat`" means the project predates v1.8.0), `docs/protocols/HARDENING-TASKS.md`, and `docs/cradle-overview.html` (both explain why the `wsReady` gate was retired).
- 1.7 🟢 Add a proxy-buffering check to `backend/scripts/audit_hardening.py` and its entry in `docs/protocols/HARDENING-TASKS.md`, so a future config that buffers the SSE endpoint fails `make audit` instead of silently breaking streaming in production, and extend `backend/tests/test_audit_hardening.py` to cover it.

### Done when
`frontend/nginx.conf` has no `/ws/` block and its `/api/` block disables buffering with an extended read timeout, no WebSocket reference remains outside the four historical/vendor locations named in 1.5–1.6, `make audit` covers the new check, and the suite is green. **Met** — commit `7f8a126`, 12 new tests; 279 passing at 98.3% coverage once the baseline was repaired in `3579931`.

---

## Major Task 2: Implement the SSE hardening mandates the starter ships without

**Goal:** a fresh clone passes its own `make audit` Task 1 instead of failing it, because the two frontend guards `docs/protocols/HARDENING-TASKS.md` mandates — `intentionallyAborted` and `flushSync` — exist in the shipped starter rather than being left for every downstream project to rediscover and reimplement.
**Docs affected:** `docs/protocols/HARDENING-TASKS.md` (Task 1 fixes 1, 2 and 4 change from "implement this" to "ships in the starter — keep it").
**Status:** 🟢 done
**Estimated commits:** 1

### Sub-tasks
- 2.1 🟢 Read `frontend/CLAUDE.md` in full before writing any component code — component patterns, state conventions, TanStack Query/Zustand usage and Vitest conventions live there, and root `CLAUDE.md` Step 3.3 makes reading it mandatory for any sub-task touching `frontend/`.
- 2.2 🟢 Add an `intentionallyAborted` guard to `frontend/src/lib/sse.ts` so the `AbortError` raised by `controller.abort()` inside `cancel()` is suppressed rather than surfacing as a visible error or overwriting state belonging to a newer, live stream.
- 2.3 🟢 Wrap the `complete` state transition in `frontend/src/pages/Chat.tsx` in `flushSync` so React 18's concurrent scheduler cannot defer the final re-render and leave the UI looking mid-stream after the last chunk arrived.
- 2.4 🟢 Audit the other two exits from the same path while here — the error handler's `setStreaming(false)` and the unmount `streamRef.current?.cancel()` in the `useEffect` cleanup — so the abort guard and the eager commit cover every way a stream can end, not just the happy one.
- 2.5 🟢 Run the frontend static-analysis loop (`tsc --noEmit` → `eslint`) over every modified TypeScript file per `docs/protocols/STATIC-ANALYSIS.md`, before writing tests.
- 2.6 🟢 Write Vitest coverage for both behaviours: a stream cancelled mid-flight surfaces no error and does not clobber a newer stream's state, and a `complete` event commits synchronously.
- 2.7 🟢 Run `npm install` in `frontend/` (skipped so far — nothing before this task needed it) so the frontend suite and `make audit`'s npm dependency scan can both run, then confirm `make audit` reports no Task 1 failures at all.
- 2.8 🟢 Ship Task 1's third mandate too, surfaced by 2.7's own criterion: set `LITELLM_LOCAL_MODEL_COST_MAP` via `os.environ` in `backend/agent/server.py` (a `.env` line cannot work — pydantic-settings never pushes into `os.environ`), with a test pinning it and the doc reworded from "implement this" to "ships in the starter".

### Done when
`make audit` reports zero Task 1 failures on a clean checkout, the frontend Vitest suite is green, and navigating away from a live stream produces no error bubble and does not disturb a stream started afterwards. **Met** — `make audit` reports no Task 1 failure of any kind; frontend 152 passing across 31 files, backend 280 passing at 98.3%. The three new behavioural tests were verified against the unfixed source (`git stash` on the two source files only) and all three failed there, so they pin real behaviour rather than passing vacuously.

---

## Major Task 3: Rewrite the data layer on psycopg 3

**Goal:** `backend/agent/db.py` talks to PostgreSQL through a pooled connection, with no `sqlite3` import anywhere under `backend/agent/`, and schema DDL no longer runs on every request.
**Docs affected:** `db.py`'s own module docstring, plus `backend/CLAUDE.md`'s stack line and `agent/settings.py`'s `app_db_url` default — both pulled forward rather than left knowingly wrong until Major Task 6.
**Status:** 🟢 done
**Estimated commits:** 1

### Sub-tasks
- 3.1 🟢 Add `psycopg[binary]` and `psycopg-pool` to `[project.dependencies]` in `backend/pyproject.toml` via `uv add`, and `testcontainers[postgres]` to the `dev` extra (used in Major Task 4).
- 3.2 🟢 Rewrite `backend/agent/db.py`: `postgresql://` URL handling replacing `_parse_db_url`'s sqlite path logic, `dict_row` row factory, `%s` placeholders, and `psycopg.errors.UniqueViolation` replacing the documented `sqlite3.IntegrityError` contract on `create_user`.
- 3.3 🟢 Port `_SCHEMA` to Postgres types — `uuid` primary keys and `TIMESTAMPTZ NOT NULL DEFAULT now()` in place of `TEXT` + `CURRENT_TIMESTAMP` — keeping it to the same two tables (`users`, `sessions`) and keeping every statement `IF NOT EXISTS`-idempotent.
- 3.4 🟢 Create the pool once at app startup in `backend/agent/server.py` (FastAPI lifespan), stash it on `app.state`, run `init_schema` there exactly once, and add a `get_db_conn` provider to `backend/agent/routes/dependencies.py`.
- 3.5 🟢 Convert the three `db.connect(settings.app_db_url)` call sites in `backend/agent/routes/auth_routes.py` (lines 74, 85, 104) to take a pooled connection via `Depends`, drop the per-request `db.init_schema(conn)` calls, and keep the register-rollback path (`delete_user` on seed failure) behaviourally identical.
- 3.6 🟢 Run the static-analysis loop (ruff → mypy → bandit) over every file touched, per `docs/protocols/STATIC-ANALYSIS.md`, before writing any test.

### Done when
`grep -rn sqlite3 backend/agent/` returns nothing, register and login both succeed against a real local Postgres, and the static-analysis loop exits clean on every modified file. **Met** — no `import sqlite3` or `sqlite3.` usage remains under `agent/`; register/login are exercised against a real container by the suite; ruff/mypy/bandit clean on all five modified modules.

---

## Major Task 4: Re-point the test suite at a real Postgres

**Goal:** the suite runs against a throwaway `postgres` container, stays green, and holds the 80% coverage floor on `agent/`.
**Docs affected:** `backend/CLAUDE.md` (testing stack line), `STARTER.md` (what "80% coverage" means in practice — Docker is now a prerequisite).
**Status:** 🟢 done
**Estimated commits:** 1

### Sub-tasks
- 4.1 🟢 Add a session-scoped testcontainers Postgres fixture to `backend/tests/conftest.py` and rewrite the `per_user_settings` fixture's `app_db_url=f"sqlite:///{db_path}"` (line 44) to point at the container.
- 4.2 🟢 Give each test a clean database — truncate `users`/`sessions` between tests (or a per-test schema) — replacing the isolation that a fresh `tmp_path` SQLite file used to provide for free.
- 4.3 🟢 Rewrite `backend/tests/test_db.py` for Postgres semantics, including the `pytest.raises(sqlite3.IntegrityError)` assertion at line 77 and the `import sqlite3` at line 5.
- 4.4 🟢 Fix the remaining direct `db.connect` usage in `backend/tests/test_server.py` (line 166) and any other test reaching the app DB.
- 4.5 🟢 Decide and implement the Docker-absent behaviour — a loud, actionable skip or failure message naming Docker as the prerequisite, never a silent pass that hides untested auth code.
- 4.6 🟢 Run the full suite and confirm ≥80% coverage on `backend/agent/` with no drop attributable to newly-untested branches.

### Done when
The full suite is green with ≥80% coverage on `agent/` against a real container, and running it with Docker stopped produces a message that names Docker as the missing prerequisite. **Met** — 288 passing at 98.5%; verified the Docker-absent path by pointing `DOCKER_HOST` at a dead port, which failed naming Docker while the two non-container tests still passed.

---

## Major Task 5: Provision Postgres in the container stack and the init wizard

**Goal:** a developer with Docker gets a working Postgres-backed agent from the dev stack alone, production points at an external managed database, and the wizard stops handing out a URL for a file that will never exist.
**Docs affected:** `backend/.env.example`, `.gitignore` (the `*.db` / `*.sqlite` block), `docs/guides/DEV-ENVIRONMENT.md`, plus `backend/Dockerfile.dev` and both compose files.
**Status:** 🟢 done
**Estimated commits:** 1

### Sub-tasks
- 5.1 🟢 Add a pinned `postgres` service with a healthcheck and its own named volume to `docker-compose.dev.yml`, replacing `APP_DB_URL: sqlite:////data/app.db` (line 45) and the `backend-dev-data` volume, with `depends_on: condition: service_healthy` so the backend never boots before the database accepts connections.
- 5.2 🟢 Point `docker-compose.yml` (production) at an external database — set `APP_DB_URL` from the environment, ship no `postgres` service, and drop the now-unused `backend-data` volume — per the planning decision that production uses a managed database.
- 5.3 🟢 Change `APP_DB_URL` in `backend/.env.example` to a `postgresql://` URL and document the host-vs-container difference, since `init.py`'s `render_env` renders `.env` straight from this file.
- 5.4 🟢 Extend `backend/scripts/init.py`'s wizard to ask for the database connection — Postgres has no zero-config default the way a SQLite file did — and thread the answer through `render_env`.
- 5.5 🟢 Update `backend/tests/test_init_wizard.py` and `backend/tests/test_dev_scaffolding.py` for the new question and the new `.env.example` contents.
- 5.6 🟢 Retire the `*.db` / `*.db-journal` / `*.sqlite` / `*.sqlite3` block from `.gitignore` and confirm nothing else in the repo still expects a local DB file.
- 5.7 🟢 Set an explicit `name:` (compose project) in both compose files — unplanned, added after the collision described in Notes/risks: without it Compose derives the project from the directory, which for a Cradle checkout is usually just `cradle`, so two unrelated stacks in two directories of that name share a namespace and one can adopt and recreate the other's containers wherever a service name matches.
- 5.8 🟢 Install `curl` in `backend/Dockerfile.dev` — also unplanned, and the reason the dev stack could never bring its frontend up: the compose healthcheck shells out to `curl`, the dev image never installed it (the production image does), so the backend stayed `health: starting` forever and the frontend, gated on `condition: service_healthy`, sat in `Created`. `up -d` reported success throughout. Pinned by a parametrized test in `test_dev_scaffolding.py` covering both compose/Dockerfile pairs.

### Done when
The dev stack brings up Postgres, backend and frontend; registering a user then restarting the stack shows the user still present; production compose starts against an external `APP_DB_URL`; and a fresh `make init` produces a `.env` that works without hand-editing. **Met, verified end to end.** All three services up under project `cradle-agent-dev`; backend healthy in per-user mode, which proves the pool was built and `init_schema` ran at startup — `users` and `sessions` exist in `cradle_agent` with `id uuid` and `created_at timestamp with time zone`. Frontend served HTTP 200 on :5173 and proxied `/api/health` through to the backend. A row written to the database survived both a `--force-recreate` of the postgres container and a full `down` + `up` of the stack, with the backend reconnecting through its pool afterwards. `register` itself was not driven end to end because it seeds a HippoDb fabric and rolls back with a 503 when that is unreachable, and no HippoDb runs here; register/login against real PostgreSQL are covered by the suite with a fake seeder instead. Stack torn down with `down -v` afterwards.

---

## Major Task 6: Rewrite the SQLite-era docs and the locked stack decision

**Goal:** no document in the repo still describes SQLite as the app database, and the stack-wide locked decision that mandated it is deliberately superseded rather than quietly contradicted by the code.
**Docs affected:** `CLAUDE.md`, `backend/CLAUDE.md`, `AGENT.md`, `docs/templates/agent-md-template.md`, `backend/tests/fixtures/agent_md_template.md`, `docs/protocols/HARDENING-TASKS.md`, `docs/guides/DEV-ENVIRONMENT.md`, `docs/README.md`, `docs/reference/FABRIC-NAMING.md`, `STARTER.md`, `docs/decisions/DECISIONS.md`.
**Status:** 🟢 done
**Estimated commits:** 1

### Sub-tasks
- 6.1 🟢 Rewrite the locked "Auth defaults" decision at `CLAUDE.md` line 791 ("SQLite + JWT + bcrypt for per-user variants. No shared-postgres") and the stack line at `backend/CLAUDE.md` line 10 — this is the one repo where changing a stack-wide locked decision is legitimate, since `CLAUDE.md` directs such changes upstream and this *is* upstream.
- 6.2 🟢 Update the three `AGENT.md`-shaped files in lockstep (`AGENT.md`, `docs/templates/agent-md-template.md`, `backend/tests/fixtures/agent_md_template.md`) and re-run `audit_agent_md.py` to confirm the template and the project file still agree.
- 6.3 🟢 Invert the now-backwards instruction in `docs/protocols/HARDENING-TASKS.md` (lines 131–148), whose Docker reconciliation checklist currently tells the developer what to change *if* the agent uses PostgreSQL instead of SQLite.
- 6.4 🟢 Sweep the remaining prose references in `docs/guides/DEV-ENVIRONMENT.md`, `docs/README.md`, `docs/reference/FABRIC-NAMING.md` and `STARTER.md`; leave `docs/released_versions/v1.2.1.md` and `v1.3.0.md` untouched, as historical release notes must keep describing what shipped at the time.
- 6.5 🟢 Append the superseding entry to `docs/decisions/DECISIONS.md` recording both changes (Postgres as the app database, SSE as the only transport), their rationale — every downstream project had already migrated itself, so the template was the last thing still specifying SQLite — and the `CLAUDE.md` decision superseded.

### Done when
A case-insensitive `sqlite` grep across the repo hits only `docs/released_versions/` and this plan; `audit_agent_md.py` reports conformant; `docs/decisions/DECISIONS.md` carries the superseding entry. **Met in substance, not literally.** `audit_agent_md.py` reports conformant and `DECISIONS.md` carries entries 2 and 3. The grep still returns hits, all four categories deliberate: the migration guards that must exist (`db.py`'s sqlite-URL rejection and its two tests, `.env.example`'s note); historical context in docstrings explaining why the code changed; `CLAUDE.md`'s list of stores that must never replace the fabric, where SQLite is still correctly named; and examples from a fictional project in `REPORTING.md` and the plan template that teach report formatting rather than describing Cradle's stack. Nothing left describes SQLite as Cradle's app database, which was the point of the criterion.

---

## Major Task 7: Cut v1.9.0

**Goal:** v1.9.0 ships with a changelog that accounts for everything actually in it, including the Luthen HQ integration that shipped with no changelog entry at all.
**Docs affected:** `CHANGELOG.md`, `release_note.md`, `docs/released_versions/`, `AGENT.md` front-matter (`cradle_version`).
**Status:** 🟢 done
**Estimated commits:** 1

### Sub-tasks
- 7.1 🟢 Add the Postgres migration and the SSE-only transport work (the nginx fix and the newly-implemented frontend guards) to `CHANGELOG.md`'s `[Unreleased]`, noting for the former that no downstream action is required because every project had already migrated itself.
- 7.2 🟢 Backfill the four missing Luthen HQ integration entries found this session (`hq_report.py`, `announce_to_hq.py`, `bitbucket-pipelines.yml`, the luthen.ai domain change) — all shipped in commits `4f2be72`–`3ca2e54` but recorded nowhere in `CHANGELOG.md`.
- 7.3 🟢 Move the current `release_note.md` to `docs/released_versions/v1.8.0.md` and write the new `release_note.md` for v1.9.0, following the structure the existing archived notes use.
- 7.4 🟢 Bump `cradle_version` to `v1.9.0` in `AGENT.md`'s front-matter per the release checklist in `docs/released_versions/README.md`, and confirm `announce_to_hq.py` reads the new value (it parses that same front-matter key).

### Done when
`CHANGELOG.md` accounts for every shipped change including the HQ integration, `release_note.md` describes v1.9.0, `docs/released_versions/v1.8.0.md` exists, and `cradle_version` matches. **Met.** All five steps of the release checklist in `docs/released_versions/README.md` followed: v1.8.0's notes archived, a new `release_note.md` written, `CHANGELOG.md` given a `[1.9.0]` entry with `[Unreleased]` folded into it and v1.8.0's link repointed at its archive, and `cradle_version` bumped in both files that carry it. `announce_to_hq.read_cradle_version()` resolves `1.9.0`; `audit_agent_md.py` reports conformant; 292 backend and 152 frontend tests pass.

---

## Open questions

- 🔴 **Q6 — `make audit` Task 3 (eager conversation title) cannot pass in the starter.** It is the one remaining audit failure after Major Task 2. The check looks for a title derived and persisted before the LLM call, but the starter has no conversation model at all — no conversation list, no titles, nothing to name — so the mandate is not merely unimplemented, it is inapplicable here. Options: make the check skip when no conversation model exists (as `check_sse_proxy_buffering` skips with no nginx.conf), scope the mandate explicitly to agents that persist conversations, or leave `make audit` permanently red-by-one in Cradle Core. Not fixed in Major Task 2 — its acceptance criterion covers Task 1 only.
- 🔴 **Q7 — `frontend/CLAUDE.md`'s design gate is unsatisfiable in Cradle Core.** Both it and `AGENT.md §8 → Frontend design` (🔴 `[OPEN]`) say to stop and run the design interview before writing a single line of component code. In this repo `AGENT.md` is pristine by design, so the gate can never go 🟢 and all frontend work in the template would be permanently blocked. Major Task 2 proceeded on the reading that these AGENT.md-derived gates bind downstream projects, not the template itself — the same reading that lets the session-start BRD interview be skipped here. That carve-out is written down nowhere, which is why it needs rediscovering; worth stating explicitly in `frontend/CLAUDE.md` during Major Task 6.

---

## Resolved questions

- ✅ **Q1 — data migration for SQLite-era projects.** Resolved 2026-09-27: not needed. Every existing downstream project already migrated itself to Postgres, so there is no data to move and no cutover to document.
- ✅ **Q2 — version number.** Resolved 2026-09-27: **v1.9.0**. Nothing downstream breaks, and v1.8.0 set the precedent of shipping a transport change as a minor.
- ✅ **Q3 — production database topology.** Resolved 2026-09-27: the dev compose file runs its own Postgres container; production compose expects an external managed database and only sets `APP_DB_URL`.
- ✅ **Q4 — four pre-existing test failures.** Resolved 2026-09-27 in commit `3579931`, fixed as a precursor rather than carried: three `test_dev_scaffolding.py` assertions repointed from `CLAUDE.md` to `docs/protocols/REPORTING.md` where the reporting contract actually moved, and `test_logging_config.py::test_configure_is_idempotent` rewritten to count only the handlers `configure()` owns (pytest 9.1.1 attaches two `LogCaptureHandler`s of its own, and they subclass `StreamHandler` so they cannot be filtered by type). Baseline green again: 279 passing, 0 failing.
- ✅ **Q5 — the starter not satisfying its own Task 1 hardening mandates.** Resolved 2026-09-27: folded into this plan as Major Task 2 rather than deferred to a later phase or left to downstream projects. Tasks 2–6 of the original six-task plan became 3–7.

## Notes / risks

- **A compose project-name collision replaced an unrelated container (2026-09-27).** Bringing up the new dev `postgres` service recreated a `cradle-postgres` container belonging to a different stack (`CradleGit/cradle/docker-compose.dapr.yml`). Both directories are named `cradle`, so Compose derived the same project name for both, and the service name `postgres` matched. **No data was lost** — its volume `cradle_cradle-pgdata` is an intact PostgreSQL 17 data directory, and the new service used a separate new volume — the container itself was removed and then restored from its own compose file, after which it came back healthy with all 37 tables and both the `cradle` and `praxis` databases intact. Restoring it recreated `cradle-postgres-dev` back into `cradle-postgres`, which confirmed the diagnosis from the other direction. Sub-task 5.7 is the fix that stops this recurring for anyone using this template. The lesson worth keeping: a compose file without an explicit `name:` is not namespaced by its own file, only by its directory.

- **Docker becomes mandatory to run the test suite.** Chosen deliberately over a fake-repository abstraction, so the suite exercises real SQL and real constraint violations. Every downstream Cradle developer inherits this; Major Task 4.5's failure message is what keeps it from being a confusing breakage.
- **`bitbucket-pipelines.yml` runs no tests**, by design (archived plan, Major Task 2). The local suite is therefore the only gate on this migration — there is no CI safety net, so the Major Task 4 work carries more weight than usual.
- **`frontend/` npm dependencies are not installed yet.** Deliberate — nothing before Major Task 2 needed them. Task 2.7 installs them, which also unblocks `make audit`'s npm dependency scan, currently skipping for want of `node_modules`.
- **Unpinned dev tooling has now cost something.** `pytest>=8.3.0` resolving to 9.1.1 silently changed handler attachment and broke a test (Q4). Pinning the `dev` extras was offered and deliberately not taken in that pass; if it bites again, revisit.
- **The nginx SSE defect was inferred from the config, not reproduced.** Read off `frontend/nginx.conf` against nginx's documented defaults (buffering on, `proxy_read_timeout` 60s, HTTP/1.0 upstream). The fix is committed and unit-checked, but confirming it against a running production-profile stack is worth doing when Major Task 5 brings that stack up.
- **`make` is not available on this machine** (Git Bash has no `make`); the Windows path is `install.bat` / `start.bat`, and `uv sync --directory backend --python 3.12 --extra dev` is the direct equivalent. Every "run `make X`" step in this plan means the equivalent direct invocation here.
- **HQ Integration Major Task 3 is still open** and carried forward from `docs/plans/hq-integration.md`: an HQ admin must issue the project bearer key and the `cradle_core` HMAC system key, and the four Bitbucket repo variables must be set. Ops work, no code, unrelated to this plan.
- **The `sessions` table is unused today** — nothing reads or writes it. Ported as-is rather than dropped or built out, to keep the migration a like-for-like swap.

## Out of scope for this phase

- Any data-migration tooling for SQLite-era databases — every downstream project already migrated itself, so there is nothing to migrate.
- Alembic or any migration framework — two idempotent `CREATE TABLE IF NOT EXISTS` statements do not warrant it, and it would contradict `backend/CLAUDE.md`'s deps-light stance.
- Async database access (`asyncpg`, `async def` route handlers) — considered and rejected in planning; revisit only if connection throughput becomes a real measured problem.
- Any change to the HippoDb memory fabric, `fabric.py`, or `HippoClient` — explicitly forbidden by `CLAUDE.md` and irrelevant to the app database.
- Removing WebSocket support from vendor integrations — `docs/guides/VOICE-FEATURES.md`'s xAI realtime API offers no alternative protocol.
