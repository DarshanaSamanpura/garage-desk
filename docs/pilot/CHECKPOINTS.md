# Pilot checkpoints — Phase B readiness test

Record of this project's checkpoints against Cradle Core (`cradle-cb`).
The log is the record; SendMessage reports are only signals. Each entry is
committed with the work it describes.

Columns per entry: date, checkpoint, evidence, verdict, defects, reminders.

---

## Session log

### 2026-10-07 — session start

- Read `CLAUDE.md` and the pasted pilot protocol.
- Step 0: `python backend/scripts/audit_agent_md.py` → "AGENT.md is structurally
  conformant" (exit 0). Content-level pass: `AGENT.md` body is byte-identical to
  `docs/templates/agent-md-template.md` below the front-matter — pristine skeleton,
  no drift.
- `brd_status: pristine` → first-session interview required before any code.
- `git init -b main`.

### Findings (gaps discovered by this project)

| # | Date | Finding | Severity | Reported at |
|---|---|---|---|---|
| F1 | 2026-10-07 | `make` is not installed on this Windows machine; every `make <target>` the docs prescribe has to be run as the underlying command (`python backend/scripts/...`, `install.bat`, `check.bat`). Docs mostly say "(or `python ...`)" for some targets but not all (e.g. `make org-import`, `make authz-grant`, `make hq-sync`). | low | CP1 |
| F2 | 2026-10-07 | `py -3.12` not present on the machine (only 3.14); `install.bat` relies on `uv sync --python 3.12`, which lets uv download a managed 3.12 — works, but the error text "Is Python 3.12 installed?" would mislead if it failed for another reason. | info | CP1 |
| F3 | 2026-10-07 | **Fresh project's test suite is red.** `tests/test_hq_report.py::test_parses_the_live_development_plan` reads `<repo>/DEVELOPMENT_PLAN.md`, which does not exist until the development-plan step (CLAUDE.md Step 1). `make test` therefore fails on a brand-new project (`FileNotFoundError`). Not patched locally — Cradle's test. | medium | CP1 |
| F4 | 2026-10-07 | Full suite takes ~15 min on Windows + Docker Desktop (1542 tests; ~4–6 s *setup* per per-user test against the Postgres testcontainer). With `-q` the dots stall long enough to look like a hang — I mistook it for one twice before profiling with `--durations`. No `pytest-timeout` in dev deps to distinguish a real hang. | low | CP1 |
| F5 | 2026-10-07 | `.gitignore` excludes `uv.lock`, so the backend's transitive dependency set is not reproducible from the repo (only direct deps are pinned in `pyproject.toml`). | info | CP1 |

| F6 | 2026-10-07 | **Tenancy exists only as a column — nothing puts a person in a tenant.** `auth_routes.py` calls `ensure_principal(conn, user.id, kind="human")` at register and login with no tenant, so every person is `tenant_id = NULL`; `ensure_principal` deliberately never updates a row afterwards; `authz_grant.py` has no tenant option; there is no tenants table and no admin endpoint that creates a tenant or assigns a principal to one. AUTHORIZATION.md §"Tenancy: yes" asks for "a genuinely multi-tenant case from the first commit", but a project cannot reach that case through Cradle's own surfaces. Found while confirming the pilot BRD's two-garage tenancy is buildable. | high | CP2 |
| F7 | 2026-10-07 | **No cross-tenant principal.** Tenant matching is equality (`tenant_id IS NOT DISTINCT FROM %s`), so a NULL-tenant principal sees only NULL-tenant rows, not every tenant. A vendor/support operator with audited read-only access across tenants (pilot BRD requirement) cannot be expressed. Per CLAUDE.md this is recorded as a 🔴 in the BRD, not invented in project code. | medium | CP2 |
| F8 | 2026-10-08 | Pre-authorization is granted per person (`org_agent:preauthorize`), not per capability. A rule like "sending a PO to a supplier must always ask a person, whatever a manager configures" (an `external` capability) can only be enforced by withholding the whole pre-authorize capability from managers. Developer accepted that for the pilot (CEO/Owner only hold it); noted as a possible per-capability "never pre-authorizable" marker. | low | CP2 |
| F9 | 2026-10-08 | **No time triggers a person (or their Buddy) can set up.** Cradle has an internal job runner (`agent/jobs.py`, fixed `JOBS_INTERVAL_SECONDS`) for its own deadlines/escalation, and piles + sweeps for "records in a state" (service due, invoice overdue). Nothing lets a person ask their assistant "every Monday 08:00 email me Colombo's weekly summary" or "on the 1st send statements to every customer with an open balance" — a schedule that wakes a seat at a time, acting as that seat. Developer wants this as a Cradle Core feature, not project code; raised with `cradle-cb` before CP2. | medium | pre-CP2 |
| F10 | 2026-10-08 | **Memory guidance is stated too absolutely, and inconsistently.** `AUTHORIZATION.md` §11 (and `VIRTUAL-EMPLOYEES.md` around the inherited-fabric passage) say a fabric holds cognitive memory, "not business data"; CLAUDE.md "Architecture in this starter" says data needing a store should "almost always" go into HippoDb. Developer's ruling: HippoDb is not the *primary* source of business data, but writing business records to it is not forbidden — it's a per-agent balance the BRD decides (§6). The docs should say that, not a hard gate. | low | CP2 |
| F11 | 2026-10-08 | **AGENT.md §1 Identity is still single-agent.** It asks for one agent's name, one-liner and personality, but in v2.0 `agent_name` is the application's name (prefix of every fabric, `fabric.py:28`; reported by health/auth) and each agent's identity is its seat on the chart. Developer spotted the mismatch. The pilot writes §1 as product identity (name, shared voice, pointer to §3 for seat roles). | low | CP2 |
| F12 | 2026-10-09 | **`AGENT_NAME` with a space breaks fabric names.** The wizard accepts "Garage Desk"; `fabric.py:28` lowercases `{app_env}_{agent_name}` without slugifying, giving `local_garage desk_user_<id>`. FABRIC-NAMING.md says spaces break things, and `FABRIC_NAME` is validated for them, but `AGENT_NAME` is not. Pilot used `GarageDesk`. | low | CP2 |
| F13 | 2026-10-09 | **The interview guidance never mentions personal assistants in a charted org.** With a chart, chat with no seat named reaches only the person's memory (AGENT-RUNTIME.md), and #55 says a person's own seat never runs schedules — so "ask my assistant to do X" needs an agent seat beneath the person's seat. CLAUDE.md's interview and §3 template only prompt for work agents; I nearly locked a BRD whose chat could act for nobody. | low | CP2 |
| F14 | 2026-10-09 | **Project and Cradle migrations share one numbered sequence.** `agent/migrations/` holds Cradle's `0001`–`0015`; its README tells a project to number "one above the highest here" and never to edit or delete an applied file. A project `0016_*.sql` collides with Cradle's next migration on the following upgrade, and nothing namespaces or documents the split. Pilot works around it with baseline `init_schema` DDL for its (all new) Phase 1 tables. | medium | CP3 |
| F15 | 2026-10-09 | **A project that locks its BRD fails `make test`.** `tests/test_audit_tenancy.py::test_the_template_asks_for_it_and_cradle_core_passes` asserts `declared_tenancy(<repo>/AGENT.md) is None` ("pristine: nothing to check") — true only in Cradle Core. Any project whose locked §10 has the now-required `**Tenancy:**` line fails it. Same class as F3. Not patched locally. | medium | CP3 |
| F16 | 2026-10-09 | **Init-wizard tests fail once a project's BRD is locked.** `tests/test_init_wizard.py::test_apply_writes_all_four_files`, `test_apply_merges_into_existing_env` and `test_apply_raises_when_template_missing` copy the repo's real AGENT.md into `tmp_path` (or leave `AGENT_MD` unpatched) and call `apply()`, whose locked-BRD guard then raises `LockedBRDError`. Real files are untouched (the guard works), but `make test` is red for every locked project. Same class as F3/F15. | medium | CP3 |
| F17 | 2026-10-09 | **Cradle and project decisions share one numbered log.** `docs/decisions/DECISIONS.md` carries Cradle's #2–#56 and the project appends "next available" (#57–#64 here: BRD lock, tenancy, messaging, models, memory, hard gates, design, name). Cradle's next upgrade (`84e0545`) brings its own **Decision #57** — a collision on every upgrade after a project has logged anything. `make fix-decisions` renumbers by git-blame date, which would renumber one side and break `→ see Decision N` references in AGENT.md §14. Same class as F14. Raised with `cradle-cb` during DEFECT 3. | medium | CP3 |
| F18 | 2026-10-09 | **A project's first tool or migration turns `make test` red.** Four Cradle tests assert the template's empty state, so they fail as soon as a project adds its own work (found in Major Task 1): (1) `tests/routes/test_authz_tool_event_routes.py::test_the_catalog_is_memory_tools_and_the_projects_own` — catalog must be *exactly* the memory tools; (2) `tests/test_authz_grant.py::test_patterns_add_domain_capabilities_to_the_admin_group[patterns3-expected3]` — expects the registry's exact capability set; (3) `tests/test_migrate.py::test_the_shipped_migrations_apply_on_top_of_the_baseline` — expects exactly Cradle's migration list, not `project:0001`; (4) `tests/test_migrate.py::test_cradle_ships_the_project_folder_with_no_migrations` — asserts `migrations/project/` is empty. Same class as F3/F15/F16. Not patched locally. | medium | CP4 |
| F19 | 2026-10-09 | **Filling the seed turns `make test` red.** `tests/test_seed_primitives.py` asserts `BRIDGES == []`, `INTENTS == []`, `RULES == []`, `WORKFLOWS == []` (lines 60, 85, 123, 147) and `tests/test_seed_anchors.py:57` asserts `ANCHORS == []` — CLAUDE.md asks every project to fill these from AGENT.md §4/§6. Found before writing the seed (Major Task 1.5); raised with `cradle-cb` alongside F18. Same class as F3/F15/F16/F18. | medium | CP4 |
| F20 | 2026-10-09 | **No project hook for background jobs or event subscribers.** The job runner's list (`agent/server.py:234–250`) and the bus subscriptions (`server.py:166`, `:270`) are hard-coded in Cradle's `server.py`; nothing a project imports can add to them. Garage Desk's email outbox (deliver and retry after commit) needs a job. Editing `server.py` would conflict with every upgrade — same class as F14/F17. Raised early at the developer's request, who asked `cradle-cb` to discuss it with them before fixing. Interim: email sent between two short transactions, no outbox. | medium | CP4 |
| F21 | 2026-10-09 | **No way to tell a system agent from a business agent.** `positions` stores only `seat_type`; org templates' work pattern is not persisted and describes how an agent works, not where it sits (#61). Screens can't colour system vs business agents, which the developer wants for the demo. Requested a `layer` ('business' or 'system') on agent seats; `cradle-cb` to discuss with the developer first. | medium | CP4 |
| F22 | 2026-10-09 | **A real external capability must do its outside I/O inside a held transaction.** `@requires` runs a journalled call inside one unit of work (`_journalled_call`) and, for any agent with conditions, budgets or a ledger, opens a unit + connection around the whole call (`limits.py:198`). So an agent's SMTP send, PO-to-supplier or vision-model call holds a connection and a ledger lock — against #47 / backend/CLAUDE.md "never call anything slow inside a unit". Cradle's only external example does no I/O. Raised as a question; `cradle-cb` to discuss with the developer. Interim: SMTP inside the unit with a 5 s timeout. | medium | CP4 |
| F23 | 2026-10-09 | **Cradle's test fixtures claim real capability names (critical, per the developer).** `tests/fixtures/services/ap` and `.../employee` register `invoice:read`, `invoice:ingest`, `invoice:match`, `invoice:annotate`, `payment_run:*`, `employee:*`, `supplier_message:send` in the one global registry; a project declaring the same key (Garage Desk's `invoice:read`, AGENT.md §5) fails at import (`ValueError: capability key 'invoice:read' is declared twice`) in every test that loads the fixture. Proposed: namespace fixture keys (`example_*`) and guard it; the same for fixture piles, facts, case records, events. Money commit held. | high | CP4 |
| F24 | 2026-10-09 | **No project-router hook.** `server.py` lists every router (`include_router` at :327–338); `backend/CLAUDE.md`'s worked example tells projects to add theirs there. Sanctioned, but every Cradle upgrade touching `server.py` then needs a hand-merge. The pilot keeps it to two lines (an import and one `include_router` of `agent/routes/project.py`, which gathers all project routers). Same class as F14/F17/F20. 2026-10-10: `cradle-cb` is building the fix (the developer approved scanning `agent/routes/` and `agent/toolkits/`). On upgrade, the pilot drops its two `server.py` lines, the toolkit imports in `tools.py` and `routes/project.py`, because the scan would include `garage_routes` a second time and startup refuses a duplicate route. **Fixed** in Cradle `9681c17` (CRADLE-DECISIONS #67) and applied with F28's `c744472`: `server.py`/`tools.py` are Cradle's again, `routes/project.py` deleted. | low | CP4 |
| F25 | 2026-10-09 | **No built-in per-seat call or model-use counter for agent budgets.** A budget counts only what a capability declares in its `ledger` (INBOX.md §8); runtime counting of model use is a later Cradle step. AGENT.md §3's "200 calls a day per agent" has nothing to count. Interim (developer agreed): every delegable capability declares `ledger={"calls": 1}`. Raised with `cradle-cb`. | medium | CP4 |
| F26 | 2026-10-09 | **A project's org template turns `make test` red.** `tests/test_org_templates.py::test_every_shipped_template_is_valid` asserts the loaded templates equal exactly Cradle's ten (`SHIPPED`), while the plan template tells every project to add `org_templates/<project>.json`. Same class as F18/F19/F23. | medium | CP4 |
| F27 | 2026-10-10 | **An agent seat's job description cannot be set or changed after it exists.** The description (`positions.description`) is the seat's main instruction to the model, but `PATCH /api/org/positions/{id}` only renames or moves, the setup assistant has no proposal kind for it (`_proposals.py`), and `POST /api/org/agents` takes only title, supervisor and layer, so agents created at runtime (personal assistants included) have no job description at all. The only source is the org template, frozen at its one-time import. Seen in the CP5 run: Colombo Parts drafted PO a2d2d3d0 on `job.request_parts.succeeded` but never sent it, because its template description says only that it drafts. Developer decision: raise and wait for the Cradle fix; rerun the event-driven approval cleanly after it. CP5 held. **Fixed** in Cradle `6be37e5` (CRADLE-DECISIONS #66: `description` on agent seats, `PUT /api/org/agents/{id}/description` = `org_agent:set_description`, setup-assistant proposal kind `describe`), with `e13de8a` (a flaky-test fix). Applied 2026-10-10 per UPGRADING-CRADLE.md: all 25 files identical to `fbbd303` here beforehand and to `6be37e5` afterwards (ignoring CR); registry regenerated; impact-scoped backend tests (agent description, seat runtime, setup assistant, reference assistants, garage org/groups, frontend audit) and frontend `proposal-pin`/`setup` 20/20 pass; `tsc` clean; full `audit_hardening.py` passed. Granting it and setting the seats' descriptions is a §3/§10 change awaiting the developer. | high | CP5 |
| F28 | 2026-10-10 | **Cradle's discovery test assumes an empty project.** Applying F24 (`9681c17`, CRADLE-DECISIONS #67): `tests/test_discovery.py` fails 3 tests here. `test_cradles_own_modules_are_not_rediscovered` expects no project routes or toolkits. The other two write throwaway `garage_routes` / `toolkits/parts` modules, which the pilot's real modules of the same names shadow. Same class as F18/F19/F23/F26. Upgrade otherwise clean: server.py and tools.py taken verbatim, `routes/project.py` deleted, discovery finds `garage_routes` and the six toolkits; server, tools, garage access and toolkit tests pass. Raised with `cradle-cb`; F24 commit held for the fix (developer's standing preference). **Fixed** in Cradle `c744472` (test-only: baseline-relative checks, `example_` module names). Applied with F24: all files match `c744472`; discovery, server, tools, garage access and garage org tests 38 passed; full hardening audit passed. | medium | CP5 |
| F29 | 2026-10-10 | **An administrator's `*` grant is a snapshot.** `authz_grant --capabilities "*"` expands `*` against the live catalog when it runs (`_resolve`) and grants each key on its own, so capabilities added later (a Cradle upgrade, a project capability, a rename) are silently missing, and the administrator can't grant them on either. Hit twice: after the `sms:receive` rename, and after F27 (403 "cannot grant org_agent:set_description … capabilities you do not hold"); fixed each time by re-running `authz_grant … "*"`. Options given: store the pattern, warn on reconcile/audit, or document it as deliberate. Raised with `cradle-cb`; the developer asked to discuss the design first and chose option (a). **Fixed** in Cradle `bab4220` (CRADLE-DECISIONS #68): `*` and `res:*` are stored as live patterns on the group (migration 0017, view `group_grants`). Applied per UPGRADING-CRADLE.md: all 15 files identical to `c744472` beforehand and to `bab4220` afterwards; registry regenerated; impact-scoped tests (authz-grant, garage groups, authz routes, admin and capability routes, capability patterns, garage access and org) 76 passed; `tsc` clean; full hardening audit passed. | medium | CP5 |
| F30 | 2026-10-10 | **The sweep re-wakes a case already waiting on a person, and each run raises a fresh item.** `seats/sweep.py` `_visit` re-queues every case still in a pile after the 60-minute backoff. A run that ends by putting the case in front of a person (a confirmation, or an `inbox:ask` question) leaves the record unchanged, so an hour later the seat runs again and raises another item. Live: Customer Care raised 5 confirmations per customer (3 customers), and Customer Comms 17 questions over 6 estimates; 8 cases became 32 open items. (Customer Comms' part is also ours: no `estimate:read`, fixed separately.) Options given: skip cases with an open item from the seat, refuse an equivalent open item, or both. Raised with `cradle-cb`; the developer asked to discuss the design first and chose an explicit waiting flag on the claim, set by Cradle. **Fixed** in Cradle `9a58fe4` (CRADLE-DECISIONS #69): migration 0018 (`work_claims.waiting_on`), a run ending with an open item it raised waits on that item, the sweep skips waiting cases, and a new tool `wait_for_outside_reply` (`seat_work:wait`). Applied per UPGRADING-CRADLE.md: all 21 files identical to `bab4220` beforehand and to `9a58fe4` afterwards; registry regenerated; discovery, tools, garage org, schedule tools, waiting cases, seat runtime and seats tests 85 passed; `tsc` clean; full hardening audit passed. | medium | CP6 |
| F36 | 2026-10-12 | **Agent budgets count their periods in UTC.** `authz/ledger.py` `period_starts()` takes `datetime.now(UTC).date()`, so a seat's daily budget resets at 05:30 in Colombo and its week and month start on UTC dates. This doesn't follow the project's garage day (Decision 83). Raised after CP6 as an observation and confirmed by `cradle-cb`. **Fixed** in Cradle as CRADLE-DECISIONS #71: `BUSINESS_TIMEZONE`, one business time zone for the whole deployment; a time zone per tenant is left for a later team call. To take it: the Cradle upgrade, then `BUSINESS_TIMEZONE=Asia/Colombo` in `backend/.env`. Logged as F36 at the developer's request. | low | CP7 |

**`cradle-cb` answer on F6/F7 (2026-10-08, pre-CP2):**
- F6 confirmed as a Cradle defect, fix in progress: a tenants table; an operator command that creates
  a tenant and places its first administrator (`authz-grant` gains a tenant option, only for a
  principal not yet in a tenant); tenant administrators invite by email; registering with an invited
  email lands in that tenant; registering uninvited gives no tenant and no access; login never changes
  a tenant. DEFECT + hash to follow.
- F7 is project scope: no cross-tenant principal; isolation stays absolute. Supported pattern: each
  tenant's administrator grants a vendor support account a read-only group inside that tenant
  (one support account per tenant), audited like any access; to be documented in AUTHORIZATION.md.
- Developer decision: accept the per-garage support account (requirement changed accordingly);
  pause the interview until the F6 fix lands.

**F6 fix applied (2026-10-08):** `cradle-cb` DEFECT → Cradle `59af1a0` (CHANGELOG [Unreleased]
"Tenants can be populated", Decision #52). Per UPGRADING-CRADLE.md: all 18 modified files were
identical to `59af1a0^` here (nothing project-specific yet), 4 new files; diff applied and every file
verified byte-identical (ignoring CR) to `59af1a0`. Reviewed `tenancy.py`, `0013_tenants.sql`,
`auth_routes.py`, and the CLAUDE.md "From BRD to authorization" row change. Frontend: vitest 234/234,
`tsc --noEmit` clean, `eslint .` clean. Backend `make test`: 1557 passed, 1 skipped, 0 failed, coverage 96.52%, 1414 s (frontend run in parallel).

### Own process slips (not Cradle defects)

- 2026-10-07: while chasing the apparent test hang I ran a broad `taskkill /IM python.exe`
  with a weak filter instead of killing the specific PID — may have hit unrelated Python
  processes on the machine. Told the developer. Kill by PID from now on.
- 2026-10-10: stopped the `elasticsearch` container to free memory, assuming it was unrelated (the
  developer had agreed). It backs the developer's local HippoDb engine: new fabrics then failed with a
  bare HTTP 500, blocking registration and the CP5 run. The developer diagnosed it; Elasticsearch was
  restarted. Lesson saved: never stop containers this session didn't create without asking what
  depends on them.
- 2026-10-10: an impact-scoped run listed test files out of directory order (`tests/routes/…`,
  then `tests/test_garage_groups.py`, then `tests/routes/test_agent_description.py`). pytest then
  reported `fixture 'org' not found` for the last file, whose fixtures are in
  `tests/routes/conftest.py`. The same files in directory order: 16 passed, 0 errors. Each pair alone
  passes too. Not a Cradle defect; I list test files in directory order from now on.

---

## Checkpoints

### CP1 — Project created

- **Date:** 2026-10-07
- **Evidence:**
  - `git init -b main`; initial commit carries the Cradle v2.0.0 template unchanged plus this log.
  - `install.bat` (Windows equivalent of `make install`) exit 0: `uv sync --python 3.12 --extra dev`
    + `npm install` (398 packages).
  - Versions: Python 3.12.14 (uv-managed), `hippodb-agent-sdk` 1.3.0 importable and matching the
    `==1.3.0` pin in `backend/pyproject.toml`; `cradle_version: v2.0.0` in `AGENT.md` matches
    `CHANGELOG.md`'s top released heading `[2.0.0] - 2026-10-06`; Node 24.14.1, npm 11.11.0, uv 0.12.13.
  - `npm audit --omit=dev`: 0 vulnerabilities (7 in dev-only deps).
  - `python backend/scripts/audit_agent_md.py`: conformant; content identical to template;
    `brd_status: pristine`.
  - `pytest` (= `make test`): **1541 passed, 1 failed** (F3), coverage 96.49% (≥80% gate met), 890 s.
- **Verdict (1st report):** `DEFECT 1` from `cradle-cb` — F3 and F5 are Cradle defects (F5 raised
  to high: the Dockerfile's `uv sync --frozen` needs the ignored `uv.lock`, so the image could not
  build from a fresh clone); F1, F2 fixed as docs; F4 note only. Fixed in Cradle commit `996c762`
  (branch `readiness/phase-b-fixes`).
- **Upgrade applied** per `docs/guides/UPGRADING-CRADLE.md` (reconciliation, not overwrite):
  - Checked each touched file against `996c762^` — all identical to this project's copy (install.bat
    differs only by CRLF), so nothing project-specific to reconcile.
  - Applied the commit's diff (`git apply --ignore-whitespace`) to `.gitignore`, `CHANGELOG.md`
    (new [Unreleased] entry "Fixes from the pilot's first checkpoint"), `CLAUDE.md` (header pointer
    to "Without make"), `README.md`, `install.bat`, `backend/tests/test_hq_report.py`,
    `backend/tests/test_dev_scaffolding.py`; took `backend/uv.lock` from `996c762` and now track it.
  - `uv lock --check` consistent; `uv sync --locked --extra dev` re-synced the venv to the lock.
- **Re-report evidence:** `pytest` (= `make test`) **1542 passed, 1 skipped, 0 failed**, coverage
  96.49%, 819 s. `git ls-files backend/uv.lock` tracked (upgrade commit).
- **Developer note:** the developer chose to hold the BRD interview until CP1 is AGREED.
- **Verdict (2nd report):** `AGREED 1` from `cradle-cb` (verified read-only: `a8dd496` on `b7cdb2e`,
  `uv.lock` byte-identical to `996c762`, touched files match, tree clean).
- **Developer confirmed AGREED 1** on 2026-10-07. **CP1 closed.**
- **Defects:** F3 (fresh-project test failure); F1, F2, F4, F5 minor.
- **Reminders received:** none.

**Heads-up from `cradle-cb` (2026-10-08):** the developer changed the invitation design after `59af1a0`.
The invitation token goes; email verification becomes the application's job behind a seam
(`tenancy.install_email_verifier`), and an invited person joins at registration or login once their
email is verified. AGENT.md §10 gains a required line "Tenancy: single | multi"; `make audit` fails when
§10 says multi and no verifier is installed. New migration 0014 drops the token column. Follow-up
DEFECT pending — nothing in this project is to be built on the invitation token meanwhile.

**`cradle-cb` answer on F8/F9 (2026-10-08, pre-CP2):** both to be built in Cradle Core on a new
branch `scheduled-work` (off `readiness/phase-b-fixes`). F9: schedules wake agent seats (the person's
own agent, or an agent seat they manage) at a time or on a recurrence, set up in chat or by endpoints;
authority re-checked at run time through the gate. Batches: one inbox item per external/irreversible
call by default; batch approval is application scope via an override. F8: per-capability
`@requires(..., preauthorizable=False)`, refused by `set_preauthorized`. Hashes to follow; interview
continues meanwhile.

### CP2 — BRD locked

- **Date:** 2026-10-09
- **Evidence:**
  - First-session interview with the developer, 2026-10-07 → 2026-10-09 (paused twice for Cradle
    fixes at the developer's request). Product: **Garage Desk**, two tenants (Nissan, Mitsubishi).
  - `make init` equivalent (`python backend/scripts/init.py`, answers piped): `.env`, `role.py`,
    AGENT.md §1/§7/§10 retention, Decision #1.
  - AGENT.md: `brd_status: locked`; §1–§12 and all required subsections 🟢 except §4 🟡 (seed
    content drafted later for review, Q11); §14 open: Q11, Q12 (🟡, non-blocking for the lock).
  - `docs/decisions/DECISIONS.md` #57–#64 appended.
  - `python backend/scripts/audit_agent_md.py` → conformant; `audit_decisions.py` → unique.
  - Cradle upgrades applied before the lock: `4a6881b` (59af1a0), `196e4d2` (6ba419d..0d6dce1).
  - **Tests not run since `59af1a0`** — the developer deferred the suite until Cradle's
    `scheduled-work` branch is complete (Tasks 5–6 pending). Last green: `4a6881b`, 1557 passed.
  - `make audit` Task 11 currently fails (Tenancy: multi, no verifier yet) — expected; the SMTP
    verification link is Phase 1 plan work.
- **Verdict:** `AGREED 2` from `cradle-cb` (verified read-only: lock commit, upgrade file-by-file,
  registry identical; Task 11 failing is correct). F10–F13 confirmed as Cradle readiness defects, to be
  fixed in one commit on `scheduled-work` after Task 5; the two reminders count against Cradle.
  Requires the full suite green before the CP3 report.
- **Developer note:** asked `cradle-cb` to word the F10 fix as "tables are the primary source;
  business data in memory is a per-agent balance (AGENT.md §6)", not a hard split.
- **Developer confirmed AGREED 2** on 2026-10-09. **CP2 closed.**
- **Defects found during CP2:** F6 (fixed), F7 (project scope), F8, F9 (built), F10–F13.
- **Reminders received:** the developer had to catch two things I should have raised unprompted:
  (1) AGENT.md §1 asks for one "assistant's name" though v2.0 is multi-agent (became F11);
  (2) personal assistants — I only found that chat can't act without one after writing the BRD,
  before committing (became F13).

### CP3 — Development plan signed off

- **Date:** 2026-10-09
- **Evidence:** `DEVELOPMENT_PLAN.md` from the template: 7 major tasks (2 domain + the 5 mandatory),
  37 sub-tasks, a "Done when" per major; `hq_report.py --dry-run` parses it (`plan_error: null`).
  Read `docs/protocols/REPORTING.md` first. Developer signed off on order, decomposition and
  acceptance criteria as written (no split of Task 2).
- **Cradle `27de3d5` applied** (scheduling Task 5: `lib/schedules.ts`, `types/org.ts`, docs) per
  UPGRADING-CRADLE.md — all 17 files identical to `0d6dce1` here; AGENT.md untouched.
- **Full suite (first since `4a6881b`), overlapping `cradle-cb`'s run:** backend **1629 passed,
  4 failed**, coverage 96.61%, 1721 s; frontend vitest 237/237, `tsc` clean, `eslint` clean.
  All 4 failures are Cradle tests that assume the repo's AGENT.md is unlocked (F15, F16); none is
  project code. Not patched locally.
- **New rule (developer, 2026-10-09):** one full suite at a time on this machine, coordinated with
  `cradle-cb` by SUITE START / SUITE DONE.
- **Defects found:** F14 (migration numbering), F15, F16 (Cradle tests red on a locked project).
- **Reminders received:** none.
- **Verdict (1st report):** `DEFECT 3` — plan and sign-off right; `make test` must be green. F14–F16
  confirmed and fixed (Task 5c), F17 fixed by separate decision logs (Task 5d), F10–F13 (Task 5b).
- **Upgrade applied** (Cradle `84e0545`, `096c0da`, `87f77ec`, `816847f`) per UPGRADING-CRADLE.md: 114
  files; all but `AGENT.md` and `docs/decisions/DECISIONS.md` identical to `27de3d5` here, applied and
  verified against `816847f`. AGENT.md untouched (template additions optional; already covered).
  DECISIONS.md: header replaced with Cradle's new wording + a note that rows #2–#56 are Cradle's
  pre-split history (kept, append-only); no row changed; Cradle's #57 not added. `CRADLE-DECISIONS.md`
  copied whole. Both logs audit unique; AGENT.md conformant.
- **Developer decision:** AGENT.md citations of Cradle decisions become `CRADLE-DECISIONS.md #N` in
  Major Task 1's first commit (plan sub-task 1.8).
- **Re-run (SUITE START/DONE with `cradle-cb`):** backend **1646 passed, 0 failed**, coverage 96.61%,
  1071 s; frontend vitest 237/237, `tsc` clean, `eslint` clean.
- **Verdict (2nd report):** `AGREED 3` from `cradle-cb` (verified read-only: 112 Cradle files match
  `816847f`; both decision logs unique, our #57 intact, Cradle's #57 absent; AGENT.md conformant;
  1646 passed matches Cradle's own count). Keeping pre-split rows and sub-task 1.8 accepted.
- **Developer confirmed AGREED 3** on 2026-10-09. **CP3 closed.** Next: CP4 (authz + org chart).

### Major Task 1 — progress (between CP3 and CP4)

- 2026-10-09: workshop (customers, vehicles, bookings, jobs, estimates) and parts (stock, part
  requests, suppliers, purchase orders) built: `agent/migrations/project/0001_workshop.sql`,
  `agent/services/workshop/`, `agent/services/parts/`, 37 tools. AGENT.md §3/§5/§10 and Decisions
  #65–#66 updated with the developer's confirmation.
- First full run found 5 failures: 1 mine (Task 9b/9f — fixed), 4 Cradle (F18). F19 (seed tests)
  found before writing the seed. Developer chose to wait for Cradle's fix before committing.
- Cradle `2f88307` (F18) applied; full suite **1670 passed, 0 failed**, 96.88%; frontend 237/237.
- Seed (sub-task 1.5) held for Cradle's F19 fix.
- Cradle `ed30a16` (F19) applied; 54 seed/role/registry tests pass with the filled seed.
- Seed drafted (75 concepts, 37 bridges, 5 anchors, illustrative) and **approved by the developer**.
- **Developer decision (Decision #68):** test by impact. Claude Code runs the tests a change touches
  plus the fast gates before each commit; the full suite runs at the end of a major task, before a
  checkpoint report, after a Cradle upgrade, or when shared plumbing changes — **run by `cradle-cb`
  on request, on a named commit**. Overrides CLAUDE.md's "full suite before every commit" for this
  pilot; the developer takes the rule to Cradle Core separately. Seed committed on the impact run.
- **Full suite by `cradle-cb` at `cfaa54c` (first run under Decision #68):** backend **1673 passed,
  0 failed**, 96.88%; frontend 237/237; `tsc` and `eslint` clean. **Major Task 1 done.**
- F20 raised with `cradle-cb` (discussing with the developer before any fix).
- **F20 answer (developer, via `cradle-cb`): closed by design, not a gap.** Reactions to business
  events — notifications included — are agent work under seats: a seat subscribes to the event,
  sends through the project's own `external` capability (refusing an exact repeat per case), a
  `@pile` with `stuck_after_hours` makes it never lost, timed ones are the agent's schedules. No
  outbox, job or code subscriber. Recorded in Cradle `8335ea7` (CRADLE-DECISIONS.md #60,
  EVENT-DRIVEN-WORK.md §13), applied here. Pilot's BRD change proposed to the developer.
- **Design note D1 (developer, 2026-10-09):** three layers — platform mechanics in code; system agents
  under a System Administrator (about the system itself: stuck work, access review, data quality,
  inbox triage — possibly prebuilt by Cradle); business agents under business owners (anything that
  decides or speaks to customers/suppliers). A notification agent under a System Admin was rejected:
  approvals would reach someone without business context and it would need cross-garage contact data.
  Sent to `cradle-cb` as a discussion item for the developer, not a defect.
- D1 answer (developer, via `cradle-cb`): project scope only — Cradle ships no system agents and adds
  no interview question; the three layers are documented in Cradle `e399cab` (CRADLE-DECISIONS.md #61,
  EVENT-DRIVEN-WORK.md §13), applied here. Whether Garage Desk adds a system agent is a pilot BRD
  question for the developer.
- Developer approved a System Administrator seat (Nissan; Mitsubishi's Owner plays it) and one system
  agent per company, "Operations Watch" (read-only daily health check). Planned as sub-task 4.5a; the
  AGENT.md change ships with that task's code. F21 (agent-seat layer) sent to `cradle-cb`.
- Observation (not raised, developer's call 2026-10-09): Cradle and project tables share the `public`
  schema with no namespace; the developer judged that a project knows Cradle's table names and will
  avoid them. Residual risk — a future Cradle table name — is caught when reviewing an upgrade's
  migrations.
- F21 answered by the developer: an advisory `layer` ('business' | 'system') on agent seats, label
  only (Cradle migration 0016, `org_agent:set_layer`). Fix pending from `cradle-cb`.
- A persistent walkthrough database for the developer: Docker container `garagedesk-pg`
  (localhost:55433, db `garage_desk`), Cradle + project schema, demo data from a scratch script
  (not project code).
- F22 answered (developer, via `cradle-cb`): "reserve, act, record" for `risk="external"` capabilities —
  the gate reserves in a short transaction, the function runs with nothing held, the journal is written
  in a short transaction after; external capabilities must not be `@transactional` (new audit check).
  Fix pending. Follow-up sent: read capabilities that call a model (`classify_reply`,
  `supplier_bill:read_document`) have the same hold.
- Cradle F21 (`82ba314`), F22 (`3e33f18`), F23 (`3b5840c`) applied. F22 conformance: the three customer
  sends, the PO send and the two Receivables sends are no longer `@transactional`; their lookups and
  records are short `@transactional` helpers around the outside call; `classify_reply` is
  `outside=True`. Task 9 (incl. 9g) clean. Impact run 156 passed. Money (Major Task 2.3) committed with
  it; full suite requested from `cradle-cb`.

- Full suite by `cradle-cb` at `e38da18`: backend **1714 passed, 0 failed**, 96.96%; frontend 237/237;
  `tsc`, `eslint` clean.
- Major Task 2.4 (supplier bills) built. SDK note (not a Cradle finding): `hippodb-agent-sdk` 1.3.0's
  message conversion keeps Anthropic `image` blocks but has no handling for PDF `document` blocks, so a
  PDF sent to the model would be dropped; the pilot renders PDF pages to images (pypdfium2).
- Major Task 2 built (`e48b4a1` messaging, `e38da18` accounts, `9fb7833` payables, `48dc05b` documents).
  Correction: `48dc05b`'s message says the impact run was "117 passed"; it was **88 passed** (0 failed) —
  I wrote the count before the run finished. History not rewritten. Own process slip.
  Full suite requested from `cradle-cb` at `48dc05b`.
- **Full suite by `cradle-cb` at `48dc05b`:** backend **1728 passed, 0 failed**, 97.01%; frontend 237/237;
  `tsc`, `eslint` clean. **Major Task 2 done.**
- Full suite by `cradle-cb` at `b9e8ce0` (Major Task 3): backend **1735 passed, 0 failed**, 97.01%;
  frontend 237/237; `tsc`, `eslint` clean.
- **Live environment (walkthrough database):** backend on :8100 (`APP_DB_URL` → `garagedesk-pg`
  :55433; `HIPPODB_URL` → the developer's local engine :7700 — the `.env` default was a hosted URL with
  no key, so registration failed and rolled back as designed); Mailpit (`mailpit` container, SMTP :25,
  inbox http://localhost:8025) as the local mail catcher. Registered `ceo@nissan.example` and
  `owner@mitsubishi.example`; placed each with `authz_grant --tenant … --group tenant_admins
  --capabilities "*"` (125 capabilities); applied the ten groups per company through the admin API —
  344 grants and 6 column restrictions each, rerun changed nothing, 768 audited admin actions.
  **Major Task 3 done.**
- Cradle F26 (`ba0fc2d`) and F25 (`fbbd303`, built-in `calls` metric) applied as `0ee4675`; the pilot's
  62 interim `ledger={"calls": 1}` declarations removed.
- Major Task 4 built: org templates `garagedesk_nissan` / `garagedesk_mitsubishi`, `agent/garage_agents.py`
  + `scripts/garage_org.py`. Found while building, per Cradle's rules: a seat hears only events about
  records it can read (`sms:receive` → `customer_message:receive`; Parts + `supplier_bill:list`), only a
  seat above an agent manages it (the administrator is appointed to the root seat), a pile belongs to a
  subscription. Impact run 118 passed; Tasks 9 and 11 clean.
- **Live (walkthrough database, backend :8100):** both charts imported with `scripts.org_import`
  (Nissan 19 person seats + 7 agents, Mitsubishi 5 + 6; one `system` agent each); agent seats configured
  with `garage_agents.apply` as each administrator — 101 delegations, 3 PO-limit conditions, 2
  pre-authorizations, 22 subscriptions (11 with piles), 9 schedules, 13 `calls/day` budgets, 154 garage
  row restrictions; rerun changed nothing. The live groups predated the `customer_message:receive`
  rename, so `authz_grant --capabilities "*"` (tops up the administrators) and the groups script were
  re-run first — the same idempotent tools, in order. Elasticsearch (not the pilot's) stopped with the
  developer's agreement to free memory.

### CP4 — Authorization and the organization in place

- **Date:** 2026-10-10
- **Evidence (live, walkthrough database `garagedesk-pg`, backend :8100):**
  - First administrators: `ceo@nissan.example` (tenant Nissan) and `owner@mitsubishi.example`
    (Mitsubishi), registered and placed with `authz_grant --tenant … --group tenant_admins
    --capabilities "*"`; each holds the root seat of their chart.
  - Groups: the ten groups of AGENT.md §10 in each company (`agent/garage_groups.py`), applied through
    the admin API — 344 grants and 6 column restrictions each; idempotent; all audited.
  - Tenancy: staff join only by invitation plus an emailed verification link (Mailpit); Task 11 passes.
  - Starting charts imported (`org_templates/garagedesk_nissan.json`, `garagedesk_mitsubishi.json`),
    every position bound to its groups; 13 agent seats configured (`agent/garage_agents.py`) incl. one
    `system`-layer Operations Watch per company; 154 garage row restrictions.
  - Tests: `tests/routes/test_garage_access.py`, `test_garage_org.py`, `tests/test_garage_groups.py`.
  - Full suite by `cradle-cb` at `a6f2ca3`: backend **1746 passed, 0 failed**, 97.03%; frontend
    237/237; `tsc`, `eslint` clean.
  - Commits: Major Task 1 `3fe7b3c`, `cfaa54c`; Major Task 2 `e48b4a1`, `e38da18`, `9fb7833`, `48dc05b`;
    Major Task 3 `b9e8ce0`, `096c8ff`; Major Task 4 `52651a3`, `a6f2ca3`; Cradle upgrades `f8962a3`,
    `d911403`, `b514256`, `09d5c3d`, `d76ba1c`, `0ee4675`.
- **Findings since CP3:** F18, F19, F21, F22, F23, F25, F26 — fixed in Cradle and applied; F20 closed by
  design (#60); F24 (no project-router hook) open, low; design note D1 → #61.
- **Reminders received:** 1 — the developer raised the cost of running the full suite before every
  commit; I should have proposed impact-scoped testing myself (became Decision #68).
- **Own slips:** `48dc05b`'s message overstated the impact run (117 vs 88, corrected in the log); one
  BRD-only commit (`84bf80f`, Decision 69) ahead of its code.
- **Verdict (1st report):** `DEFECT 4` from `cradle-cb` — the full hardening audit (`make audit`) was red:
  Task 5 flagged the public `GET /api/verify-email` as not listed in `public_routes`. I had run only
  Tasks 9 and 11 — own slip (memory saved: run the whole audit before reporting). Advisory: a
  state-changing `GET` can be consumed by mail scanners prefetching links.
- **Fix:** verification is a public `POST /api/verify-email` `{token}` posted by the app's page; listed
  in `public_routes` (Decision 74, developer confirmed). Full audit: "Hardening audit passed — all
  platform mandates satisfied"; affected tests 88 passed.
- **Verdict (2nd report):** `AGREED 4` from `cradle-cb` (verified read-only at `c5d2027`: full hardening
  audit passes; only the reported files changed; advisory resolved). F24 stays open on Cradle's side.
- **Developer confirmed AGREED 4** on 2026-10-10. **CP4 closed.** Next: CP5 (agents working).


### Major Task 5 — the real-model run (towards CP5)

- **First run (2026-10-10, before F27):** the advisor's assistant (the chat model, Opus 5.5) found
  job CAB-4521 and called `job:request_parts`. The Colombo Parts agent (seat model, Sonnet 5.5)
  woke on `job.request_parts.succeeded`, found no stock and drafted PO `a2d2d3d0`, but never sent
  it: its template job description said only that it drafts. → F27.
- **After F27 (`60dc9e0`) and the job descriptions (`955d44b`, Decision 75), backend at
  `955d44b`:** the descriptions were set on the live seats through
  `PUT /api/org/agents/{id}/description`. First the administrators' `*` grant had to be re-run with
  `authz_grant`, because a `*` grant is expanded when given and doesn't pick up capabilities added
  later.
  1. The advisor's assistant (by chat) asked for BP-100 for the X-Trail job and `job:request_parts`
     succeeded.
  2. Colombo Parts woke on the event: `part_request:list`, `stock:read` (0 on hand), then
     `purchase_order:draft`, giving PO `0bbd615e` (LKR 6,500) to Colombo Auto Parts Ltd. It then
     called `purchase_order:send`.
  3. The gate stopped the send (`external`, `preauthorizable=False`) and raised confirmation
     `79428525` for the Storekeeper — Colombo, with what the agent did attached.
  4. The Storekeeper replied in the item "Yes, go ahead and send this order to the supplier." The
     approval classifier (Haiku 4.5) gave verdict `approve`, the gate executed version 1, and the PO is
     `sent` (09:44:32 UTC).
- **Observations (project side, not Cradle):** `purchase_order:send` only records the send; emailing the
  PO to the supplier is not built yet (`orders.py` says so), so Mailpit shows no supplier email.
  Two drafts from before the job descriptions remain unsent: `a2d2d3d0` (Colombo) and `7c121eed`
  (Mitsubishi). Cradle's sweep raised a `stuck` item for an older Colombo part request
  waiting over 4 hours, as designed.
- **Rerun at `f62e994`, after the PO email (Decision 76) and F29 were taken** (migration 0017 applied;
  `*` recorded as a pattern for both `tenant_admins`):
  1. The advisor's assistant asked for BP-100 again, and `job:request_parts` succeeded.
  2. Colombo Parts drafted PO `2e49737d` and called `purchase_order:send`; it was held as
     confirmation `acb1ec8e` for the Storekeeper.
  3. The Storekeeper replied "Approved, please send it.", the classifier gave `approve`, and the PO is
     `sent`.
  4. Mailpit received "Purchase order 2e49737d — Colombo" at `orders@colomboparts.example`, with the
     line, the total LKR 6,500.00 and the delivery garage.
- **A schedule fires (2026-10-10 17:00 Asia/Colombo, backend at `f62e994`):** all three Parts seats ran
  their daily 17:00 check with no person involved.
  - **Jaffna and Mitsubishi:** each drafted a PO for 4 BP-100 (LKR 26,000) and called
    `purchase_order:send`, which raised confirmations for Storekeeper — Jaffna and the Mitsubishi
    Owner.
  - **Colombo:** it tried to draft 8 (LKR 52,000). The `facts.po_value <= 50000` condition stopped it,
    and a `beyond_limits` item went to Storekeeper — Colombo. That is §3's limit working.
- **Vision reading of a supplier bill:** a generated tax invoice was used (the developer had no real
  one): ReportLab PDF "CAP-24117", Colombo Auto Parts Ltd, quoting PO 2e49737d.
  - **Upload route needed (`a1704fb`):** `supplier_bill:upload` was reachable only as an agent tool,
    so the developer confirmed adding `POST /api/supplier-bills`.
  - **First upload (`a1704fb`):** Parts — Colombo woke on `supplier_bill.upload.succeeded` and read the
    PDF correctly with the vision model (supplier, number, date, line, total). It then ended its turn
    without recording or telling anyone: the reading had no field for the PO number, the seat couldn't
    list POs, and it couldn't ask anyone.
  - **Fix (`39b28e7`, Decision 77):** the reading gained `purchase_order_ref`, and the seat gained
    `purchase_order:list` and `inbox:ask`, plus a job-description line to match the bill or ask.
    Re-applying it live needed no administrator re-grant, which is F29 working.
  - **Second upload:** `read_invoice_document` → `list_purchase_orders(status=sent)` → `record_bill`
    against `2e49737d`, recorded in about 10 s and reconciled. The agent deliberately passed over
    `0bbd615e` (same supplier and total) because the bill quoted `2e49737d`. The first upload's document
    stays `read`, unrecorded.

### CP5 — Agents working with the real models

- **Date:** 2026-10-10
- **Evidence (live, `garagedesk-pg`, backend :8100; models per AGENT.md §7: Opus 5.5 chat and setup,
  Sonnet 5.5 seats and vision, Haiku 4.5 classifiers).** The full chain is in the Major Task 5 section
  above.
  - **Chat calls a delegated capability:** the advisor's assistant called `job:request_parts`.
  - **An agent acts on a real event:** Parts — Colombo woke on `job.request_parts.succeeded`, drafted a
    PO and called `purchase_order:send`. The gate held it as a confirmation for the Storekeeper.
  - **Approval by message:** the Storekeeper's reply went through the approval classifier, which
    approved it; the send ran and the supplier email arrived in Mailpit (PO `2e49737d`).
  - **A schedule fires:** the 17:00 run of all three Parts seats. Two drafted and sent; Colombo's
    LKR 52,000 PO was stopped by its LKR 50,000 condition and became a `beyond_limits` item.
  - **Vision:** bill CAP-24117 (PDF) was read by the vision model and recorded against `2e49737d`,
    reconciled, with no person involved.
  - **Full suite by `cradle-cb` at `39b28e7`:** backend **1767 passed, 0 failed**, 97.01%; frontend
    238/238; `tsc`, `eslint` clean. The full `audit_hardening.py` passed with no agent-runtime notes.
  - **Commits since CP4:**
    - Cradle upgrades: `60dc9e0` (F27), `5583513` (F24 + F28), `f62e994` (F29).
    - Project: `955d44b` (job descriptions, Decision 75), `62a527f` (PO email, Decision 76),
      `a1704fb` (bill upload route), `39b28e7` (bill matching, Decision 77), and this commit
      (Major Task 5 🟢, `.env.example` lists Garage Desk's settings).
- **Findings since CP4:** F27, F28, F29 raised and fixed in Cradle and applied; F24 fixed and applied.
  None open.
- **Reminders received:** 1. The developer pointed out that the suite `cradle-cb` was already running
  made a second request unnecessary. I clarified that the CP suite has to run on the pilot's own commit.
- **Own slips:**
  - Listing test files out of directory order produced a false "fixture not found".
  - `git stash` with a deleted file in the pathspec stopped halfway. It saved the stash but didn't
    reset the tree; I verified the saved copy and reset the files by hand.
  - My bill watcher's stop word matched its own column header.
  - I first reported Major Task 5 as complete before rereading its "Done when", which also needed a
    schedule and vision; I caught it myself before reporting CP5.
- **Left open, live data (not blocking):**
  - Three PO confirmations from the 17:00 run.
  - Colombo's `beyond_limits` item.
  - Old unsent drafts `a2d2d3d0` and `7c121eed`.
  - A `stuck` item for an older Colombo part request.
  - The first bill upload, `read` and unrecorded.
  - Customer Comms questions and confirmations from piles swept after 4 hours.
- **Next:** Major Task 6 (screens) towards CP6.
- **Verdict:** `AGREED 5` from `cradle-cb`, checked read-only at `b58795d` with a read-only database
  connection.
  - It confirmed from audit_log and the inbox: the event chain, the gate's confirmation, the approval
    by message (the send ran with the person's authority), the 17:00 schedule runs, the
    `beyond_limits` item, and the vision read and record with no person in between.
  - Observations, not blocking:
    - The live inbox holds 17 questions, 17 confirmations and 8 stuck items. Clear or explain them
      before the CP6 walkthrough.
    - The recorded bill doesn't appear in its PO's case history: `supplier_bill:record` declares no
      `related` purchase order.
- **Developer confirmed AGREED 5** on 2026-10-10. **CP5 closed.** Next: Major Task 6 (screens) towards
  CP6.

### After CP5 — the observations, F30 and the inbox (2026-10-10)

- **Bill history** (`e03e473`): `cradle-cb`'s second observation was mistaken. The PO's case view
  already showed `supplier_bill:record` as a related entry. The check found a real gap, though: the
  uploaded document's own history stopped at "read", because the record is filed under the new bill's
  id. `supplier_bill:record` now also relates its entry to the document.
- **Why the inbox filled up:**
  - Ours: Customer Comms had no way to read an estimate by id, fixed by `estimate:read` (`a8e7ef2`,
    Decision 78).
  - Cradle's: the sweep re-woke parked cases hourly. Raised as F30 and fixed in Cradle `9a58fe4`
    (#69), taken in `c4c27cb`.
  - After `estimate:read` went live, Customer Comms' next runs raised real SMS confirmations instead of
    "can't locate" questions.
- **Inbox cleared** at `c4c27cb`, each item decided through the inbox API as the person covering its
  seat:
  - **Who decided:** the CEO for the vacant Service Manager and Storekeeper — Jaffna seats, the
    Mitsubishi Owner, and the Colombo Storekeeper.
  - **Closed, 39:**
    - 13 duplicate confirmations (older copies of a newer request for the same case and capability);
    - 17 "can't locate the estimate" questions (cause fixed);
    - 8 stuck items;
    - Colombo's 8-pad `beyond_limits` ("order 4 to cover the reorder level").
  - **Approved and executed, 9, all `succeeded`:**
    - Customer Care: 3 SMS and 2 email service reminders;
    - Customer Comms: 2 SMS asking customers to approve their estimates;
    - PO sends `46861739` (Jaffna) and `a3866e1b` (Mitsubishi), both emailed to their suppliers in
      Mailpit.
  - Open items afterwards: 0. Whether it stays quiet past the next hourly sweep is to be checked.

### 2026-10-11 — Major Task 6 screens (6.3, 6.4)

- 6.3 `17490bd` (shell, access screens, verify-email); 6.4 in four commits: inbox `1f4ac63`, chart
  editor `af6a765`, agents and setup `d5ca45e`, spend and process views (this commit). Backend kept
  off at the developer's request (memory pressure), so all of it is tested against a fake server only.
- **Observations, not raised (developer: "not this moment"):**
  - Audit Task 5 recognises only a literal `Depends(get_principal)` on each handler; a shared
    `Me = Depends(get_principal)` default, which works, flagged all 53 routes (seen in 6.1).
  - Audit Task 10 F11's `always` pattern matches any non-API string containing `process/cases/`,
    so registering the case view that `CaseRef` links to (`<Route path="/process/cases/:caseRef">`)
    fails F11. Opted out with a reasoned `conformance-ignore F11` in `App.tsx`; the guide says a
    repeated opt-out means the building block is missing something.
- Gaps designed around, not raised: the agent seat detail returns neither which outside actions are
  pre-authorized nor the item deadline, so the seat page offers setting them without showing them;
  the process map lays lanes out without a graph library (no drawn arrows; badges, path highlight
  and the full connection table instead).
- **Own slip (2026-10-11):** `033cdf5` (parts) was committed with 4 frontend tests failing. My
  check-and-commit chain tested that `grep` found the summary line, not that `vitest` passed. The
  failures were flakes in the full parallel run: Testing Library's 1 s wait and a list that emptied
  while a search settled (a real UX flicker, fixed with `keepPreviousData` on searches). Fixed in
  the next commit; since then the commit runs only on the test command's own exit status.

### 2026-10-11 — Major Task 6: live check and full suite

- **Live "Done when" check** at `a378462` (backend :8100, Vite :5180, through the frontend's
  proxy): 17 of 17 checks passed. CEO moved a position and back; a mechanic was invited,
  registered, verified by the emailed link (Mailpit), joined and appointed; the advisor checked a
  car in with a promise, set up an assistant by conversation and scheduled it; the Parts agent's
  PO send reached the storekeeper's inbox and was approved at version 1, and the PO email reached
  Mailpit; the mechanic saw no prices, and the customer record was refused (403).
- Observation (ours, not raised): the setup assistant re-proposes a delegation the person already
  accepted but has not applied yet, so "Agreed so far" can collect duplicates.
- **Full suite by `cradle-cb`** at `a378462`: 1787 passed, 1 failed, coverage 96.96% (39m29s).
  The failure is `tests/test_audit_frontend.py::test_cradles_own_frontend_conforms`. It pins zero
  conformance opt-outs, and our reasoned `conformance-ignore F11` on the case-view route is one.
  `cradle-cb` logs it as **F31** (a Cradle test that only holds for Cradle Core, like F28) and
  will send the hash with the fix. We wait for it rather than patching locally.
- The earlier held observation (audit Task 5 recognises only a literal per-handler
  `Depends(get_principal)`) stays unraised; it is not the F31 `cradle-cb` assigned.
- **F31 taken** from Cradle `879b0c2` (`backend/tests/test_audit_frontend.py`, unchanged here since
  the initial commit and identical to Cradle's file before the fix): the conformance test now
  asserts failures only, so a reasoned opt-out passes. The file's tests pass.
- **Setup assistant repeats (ours, fixed on the screen)** in `91a4a5c`: the person's next message
  tells the assistant which proposals they accepted (it receives only the text turns), and a
  proposal already agreed is not shown again. Tested against the fake server; not yet seen live
  (dev servers stopped by Claude Code under memory pressure).
- **Developer's decisions for CP6 (2026-10-11):**
  - F11 and the case-view route: keep the reasoned opt-out. Every project with a case view adds
    it; no change to the rule is asked for.
  - Setup assistant: fixed on the application side. Ask Cradle only whether its setup context
    should carry accepted-but-unapplied proposals.
  - Audit Task 5 (literal `Depends(get_principal)`): include in CP6 as a low-priority note.
- **Setup fix confirmed live** at `b6161f2` (backend restarted on :8100 once memory recovered,
  8.5 GB free): the conversation sent as the screen now sends it, against the real setup
  assistant: 3 distinct proposals accepted over 5 rounds, 0 repeats; the assistant closed with
  "Press Apply to put all three changes in." The test seat was retired (204).

### CP6 — Screens

- **Date:** 2026-10-11. Reported at `03796e6` (the report's evidence is in the two Major Task 6
  sections above).
- **Full suite by `cradle-cb` at `03796e6`:** 1788 passed, 0 failed, 8 warnings, coverage 96.96%
  (23m42s).
- **`cradle-cb`'s verdict: `DEFECT 6`**, with the defects on Cradle's side and nothing for the
  project to change. Verified read-only:
  - Cradle-owned backend and shared frontend files match Cradle `879b0c2` byte for byte; only
    `App.tsx`, `index.css` and theme-only changes to Login/Register differ.
  - The audit log bears out the walkthrough (position moves, the invitation, the mechanic's refused
    `customer:read`, the schedule, `purchase_order:send` stopped for the agent and run by a person).
  - F30 holds in live use.
- **Findings:**
  - **F32** (our Q1): F11 matches the case-view route registration. Cradle will make F11 ignore
    route paths; keep the opt-out until the fix arrives, then remove it. The developer had voted
    to leave the rule as it is.
  - **F33** (our Q2): Cradle will carry accepted-but-unapplied proposals to the setup assistant;
    our screen-side fix stays until then.
  - Q3 (Task 5 alias): no change; the documented style is what the check recognises.
- **Observation, no action:** the agents' 24 `inbox:follow` calls failed with NotFound, because
  they passed job or estimate ids as `item_id`. 23 of the 24 were before F30.
- **Awaiting** the developer's AGREED 6.
- **F32 and F33 taken** from Cradle `f5fe809` (Decision #70): 15 files, each identical here to
  Cradle `879b0c2` before the copy; `CHANGELOG.md` left as the project's; registry regenerated
  (135 capabilities, only `org_agent:converse`'s description changes). The F11 opt-out in
  `App.tsx` is removed and the full `audit_hardening.py` passes without it. Affected backend and
  frontend tests pass; `tsc` and `eslint` clean. The setup screen still uses its text note until
  the developer approves switching to `pending`.
- **Setup screen switched to `pending`** (developer approved): the "Agreed so far" list goes as
  `pending` with every message; the text note and the screen's own repeat check are removed (the
  server drops a repeated card); a card still cannot be added twice, and a dropped card leaves
  `pending`. Frontend 357/357, full `audit_hardening.py` clean. **Live** (backend restarted on the
  F33 code): 5 rounds against the real assistant, 4 distinct proposals, 0 repeats. One was a
  revised job description, a new card rather than a repeat. Test seat retired.
- **Suite at `e06002f`:** 1790 passed, 4 failed, 96.85%. A project defect, not Cradle's: the
  suite ran at 01:15 Monday in Colombo (19:45 Sunday UTC); "today" came from the machine while
  the database dated payments and jobs in UTC. Fixed with the developer's agreement as
  Decision 83 (the garage day is the Colombo date; AGENT.md §9): `agent/garage_day.py`, used by
  the cash-up (a Colombo time range, so the `recorded_at` index still serves), invoices,
  reminders and statements, the overdue and service-due piles, bookings and the weekly summary.
  New tests pin the after-midnight case. Affected backend tests pass; full audit clean.
- **Full suite by `cradle-cb` at `37c3830`:** 1798 passed, 0 failed, 8 warnings, coverage 96.99%
  (44m39s). It ran 01:31–02:15 SLST on Monday, with UTC still on Sunday, the window the four
  had failed in, so the Colombo-day fix held under the condition that broke it.
- **Verdict:** `AGREED 6` from `cradle-cb`: F32 and F33 fixed in Cradle `f5fe809` and taken, the
  F11 opt-out gone, the setup screen sends `pending`, walkthrough evidence verified read-only in
  the audit log, full suite green at `37c3830`. Awaiting the developer's confirmation.
- **Developer confirmed AGREED 6** on 2026-10-12. **CP6 closed.** Next: Major Task 7
  (post-implementation hardening) towards CP7. Raised with `cradle-cb` as an observation: agent
  budgets reset at UTC midnight (`authz/ledger.py` `period_starts`), 05:30 in Colombo, not on the
  garage day of Decision 83.
- **After CP6, the developer's walkthrough** found "Talk to it" opening a blank page. A project
  defect: `TalkToAgent.tsx` and `AssistantPanel.tsx` returned `scrollIntoView()`'s value from a
  `useEffect`. Current Chromium (Edge) returns a Promise there, and React crashed the page
  ("destroy is not a function"). jsdom has no `scrollIntoView`, so the unit tests could not see
  it. Fixed with braces; two regression tests stub a Promise-returning `scrollIntoView` (failing
  before the fix, passing after). Checked live in headless Edge: the page opens, and both the
  page and the assistant panel stream a real reply.

### CP7 — Post-implementation hardening

- **Date:** 2026-10-12. Major Task 7, all four sub-tasks done; the task stays 🟡 until AGREED 7.
- **7.1:** full `audit_hardening.py` passes (Tasks 1–3, 5–11), no agent-runtime notes.
- **7.3:** only two modules call `HippoClient`, `runtime/session.py` and `memory_anchor.py`, both
  Cradle's and identical to Core; both log through `hippodb.*` with `log_req`/`log_res`, and every
  `except` calls `log.exception`. The project adds no call site (its seed is data).
- **7.2, Task 4 (Docker), developer's option A:** the shipped compose project `cradle-agent-dev`
  and its container names and ports are exactly another stack's on this machine, so `up` as
  shipped would have recreated that stack's containers. `docker-compose.dev.yml` now has its own
  project `garagedesk-dev`, `garagedesk-*-dev` containers, host ports 8101/5181, its own
  `garage_desk` database, HippoDb and Mailpit reached through `host.docker.internal`
  (`extra_hosts` for a Linux host), `FABRIC_NAME=garagedesk_docker`, and `APP_BASE_URL` on 5181.
  No system packages needed (reportlab, pypdfium2 and pillow are wheels; zone data is `tzdata`).
  Built and run: a fresh Nissan company set up inside the container as on a new server
  (`authz_grant --tenant Nissan --group tenant_admins --capabilities "*"`, `garage_groups`,
  `org_import`, `garage_org`: 154 garage restrictions). Headless Edge: login page 6–17 s on the
  first, unbundled load over the Windows bind mount; the first chat answered with no refresh;
  navigating to the chart mid-stream left the UI usable and the reply complete. A host edit
  reloaded uvicorn (WatchFiles polling) and Vite HMR. The stack was then taken down; the other
  stack's containers were never touched.
- **7.4:** the same smoke test against the local stack (:8100/:5180) passes.
- **Found and fixed during the smoke test:** the assistant panel took a message before the agent
  list loaded. The message went to "My own notes", then the default switched to the first agent
  and the conversation vanished. The panel now waits for the agents; a regression test holds the
  agent list back. Frontend 360/360; frontend audit clean.
- **Observations, no action:** a new agent's first conversation takes ~20 s while HippoDb creates
  and seeds its fabric (the turn itself 2.6 s). The app has no favicon, so browsers log a 404.
- **Findings raised with `cradle-cb`:**
  - **F34**, confirmed as a Cradle defect: the template's compose project name and container names
    are fixed, so every project made from it shares them. Core will fix it, and the design is with
    the developer. Nothing to change here, because our own names already avoid it.
  - **F35**, not a Cradle defect: Core's frontend never calls `scrollIntoView`. It was the
    project's own defect, fixed at `ad3c9f7`.
  - **Budget periods counted in UTC** (`authz/ledger.py` `period_starts`), confirmed: the fix
    (one business time zone for the whole deployment) is designed and with the developer; a time
    zone per tenant is for a later team call. Nothing to change here.
- **Full suite by `cradle-cb` at `50404d5`:** 1798 passed, 0 failed, 8 warnings, coverage 96.99%
  (25m02s).
- **Verdict:** `AGREED 7` from `cradle-cb`, checked without changing anything: the full audit
  passes in this folder; `runtime/session.py` is byte-identical to Core, `memory_anchor.py`
  differs only in line endings, and the project adds no HippoDb call site; the 8 files changed
  since CP6 are the compose file, the two frontend fixes with their tests, and the plan and
  checkpoint notes. Awaiting the developer's confirmation.
- **Developer confirmed AGREED 7** on 2026-10-12. **CP7 closed.** The budget-period finding is
  logged as **F36** at the developer's request (findings table). **Phase 1 closed** (Decision 84):
  plan archived as `docs/plans/phase-1.md`, `AGENT.md` at `phase: 2`; Phase 2 waits for the
  developer to scope it. To take later: Cradle's F34 and #71 (F36) when they reach Core's main
  branch.


### After Phase 1 — the user manual and a time-handling review (2026-10-12)

- **User manual.** The Service Advisor chapter was written from a new, people-only deployment
  (practice copy: backend :8102, database `garage_desk_manual`). Writing it turned up three defects:
  - **Booking times were stored as UTC.** A 13:00 booking showed as 18:30. Fixed at `54d8d1a`:
    a time with no offset is the garage's local time, as for promises.
  - **Checking a booking in did not open its job.** The per-call `onSuccess` was dropped when the
    row unmounted. Fixed at `54d8d1a`.
  - **Nothing creates a new company's garages**, so a new deployment cannot add customers
    (`customers_tenant_id_garage_fkey`). Not fixed yet; waiting for the developer's decision.
- **Time-handling review assigned to `cradle-cb`** at the developer's request.
  - What: a read-only, deep review of every place that uses time, in the app (agents included)
    and in Cradle Core, looking for bugs caused by Decision 83 (`37c3830`) and `54d8d1a`.
  - Deliverable: each finding with file:line, the scenario that breaks it, severity, a proposed
    fix, and whether it is CORE or APP.
  - No code changes until the developer chooses which fixes go ahead.
- **`cradle-cb`'s time-handling findings (read-only, Core at `6ccc133`).** Verdict: `37c3830` and
  `54d8d1a` are correct in what they touch and broke nothing. They left gaps, mostly in output and
  in agents. Waiting for the developer to choose fixes.
  - **CORE:**
    - **C1 (high):** agents are never told today's date, the time or the time zone, so "tomorrow
      at 9" is a guess.
    - **C2:** schedules with no zone default to UTC (interim: `SCHEDULE_DEFAULT_TIMEZONE`).
    - **C3:** F36, fixed in `6ccc133`.
    - **C4:** a failed call releases its budget reservation into the wrong period across midnight.
    - **C5:** an RRULE `UNTIL=…Z` is refused.
    - **C6–C13** (low): next runs shown only in UTC; a stuck item prints "UTC" for a non-UTC
      time; the default zone is not validated; two sources of truth for the zone after the
      upgrade; zone-change semantics; test isolation; budget messages name no period; mixed
      `now` in tests.
  - **APP:**
    - **A1:** timestamps leave in the database session's zone (UTC). Invoice PDF "Issued" can be
      the previous day; CSV times are in UTC; agents see UTC times.
    - **A2:** the Invoices page marks an invoice "overdue" from 05:30 Colombo on its due day.
    - **A3:** `datetime-local` promise and booking times drift for a browser outside Colombo;
      each save moves the promise.
    - **A4:** day strings reach SQL `::date` unvalidated (DateStyle risk; a 500 where a 422 is
      due).
    - **A5–A9** (low): `today()` uses the viewer's calendar day; date-only values are shown a
      day early west of UTC; schedules default to the browser's zone; tool argument descriptions
      say only "ISO 8601"; pile "since" values are naive midnights.
    - **A10:** time-dependent tests.
    - **A11:** two Colombo zone constants.
  - **Not a time bug, raised for the developer:** `close_day` accepts today or a future day before
    the day ends.
- **Manual, mechanic chapter: usability notes (no fixes made).**
  - Clocking on shows no "on the clock" state; the total changes only at clock-off.
  - Mechanics can ask for parts but cannot see their requests (`part_request:list` is not in
    `mechanics`, which matches §10); the job's Parts tab says "Your seat does not see part requests".
  - Recording "a part fitted" does not change stock.
  - In a people-only deployment, every part request waits for a storekeeper to reserve it: the
    `request_parts` docstring assumes the Parts agent.
- **Manual, storekeeper chapter: gaps for a people-only deployment (no fixes made).**
  - **Supplier bills cannot be recorded without AI.** `supplier_bill:record` records only from the
    vision model's stored reading, and there is no manual entry. With no API key, "Read it" returns
    a bare 500 (litellm `AuthenticationError`) instead of a clear refusal. So bills, and paying
    suppliers, are unusable in a people-only deployment. Needs a developer decision: keep AI for
    reading documents, or add manual entry (a BRD change to §5).
  - Receiving a purchase order drafted in the UI does not reserve for waiting requests: the draft
    dialog never links lines to part requests.
  - The part-request status `issued` is never set, so the Issued tab is always empty.
  - Purchase orders are numbered by a UUID prefix, not a running number.
- **Time fixes, APP side** (at the developer's go-ahead, after Core's SUITE DONE at `38285d8`):
  - **A1:** timestamps leave in Colombo time (`garage_day.local` in `_scope._plain`), so the
    invoice PDF's "Issued" date, CSV times and what agents read are Colombo's.
  - **A2:** the Invoices page counts a due day as past only in Colombo.
  - **A3:** promise and booking fields are pre-filled and labelled in Colombo time.
  - **A4:** day strings are parsed strictly (`garage_day.parse_day`), never by SQL `::date`.
  - **A5:** `today()` is Colombo's date.
  - **A6:** date-only values are shown as written; times are shown in Colombo.
  - **A7:** schedules default to Asia/Colombo.
  - **A8:** agent tool descriptions name Colombo time.
  - **A9:** pile "since" values are Colombo midnights.
  - **A10:** the tests no longer depend on the machine's or the database's zone; a new frontend
    test passes under `TZ=Europe/London`.
  - **A11:** one Colombo zone (`garage_day.moment`).
  - Impact-scoped backend tests are green, the frontend has 365/365, and the full audit is clean.
  - Still to take from Core once it reaches main: `38285d8` (C1, C4–C9, C11), `ce0d2f9` and #71,
    then `BUSINESS_TIMEZONE=Asia/Colombo`; `garage_day` then reads its zone from
    `agent/business_time.py` (C9).
- **Entered supplier bills and the bill inbox (Decision 85; the developer chose option b).**
  - `supplier_bill:enter`, with the person-only rule, is built, along with the **Enter a bill**
    screen, the plain refusal from "Read it" without AI, migration 0008 (`document_id` becomes
    optional) and `scripts/bill_inbox.py` (a watched folder; each file is uploaded as a person
    would, which wakes the Parts agent).
  - **Found while trying it on the practice copy:** the order list silently preselected the
    first order, so a bill was recorded against the wrong purchase order, and recorded bills are
    immutable. Fixed before commit: no order is preselected unless the bill names it. The
    practice bill was removed by SQL with the immutability trigger off; that touched only this
    session's scratch database.
  - Backend tests related to the change are green, as is the frontend (366/366); the full audit
    and the decisions audit are clean. On the practice copy: a bill typed in and recorded, and
    one folder-watcher pass uploaded a dropped file.
- **Live demonstration of the bill inbox** at `322c190` on :8100 with the real model. The new
  action was granted to storekeepers, garage managers and finance through `scripts.garage_groups`
  as the CEO, and the watcher ran as `store.colombo@nissan.example`.
  - **CAP-24200** (2 × BP-100 = LKR 13,000, quoting order `bc7369d7`): uploaded at 16:37:05. By
    16:37:15 the Parts agent had read it (`read_invoice_document`), listed the orders, matched it
    to `bc7369d7` by the reference and the total, and recorded it (`record_bill`).
  - **CAP-24231** (LKR 8,500 against order `0bbd615e` for LKR 6,500): `record_bill` was refused
    by the 1% check. The agent then asked its owner (`ask_owner`) with the title "Bill CAP-24231
    exceeds PO 0bbd615e by LKR 2,000". The bill waits, read, for the storekeeper.
- **Missing garages fixed (Decision 86), at the developer's go-ahead.**
  - Added `garage:define` (`PUT /api/garages/{garage}`), held by administrators only and never
    an agent; `scripts/garage_org.py` now defines each company's garages first.
  - A record naming an undefined garage is refused with a 422 rather than a 500 from the foreign
    key.
  - A fresh-company test now goes: refused before setup, then `garage_org`, then a customer is
    added. Related backend tests are green, the frontend has 366/366, and the audits are clean.
  - The live database already has its garages, inserted by hand, and the setup is safe to re-run.
- **Core's time fixes:** at the developer's request, `cradle-cb` is discussing the merge to main
  with them.
- **Cradle v2.1.0** (from `cradle-cb`, on the developer's decision): `main` is left alone;
  `release/v2.0.0` is the main line of the 2.x series. v2.1.0 is cut locally at `4a743eb` and
  contains #42–#75, among them #71 (F36), `38285d8` (#72–#74) and `ce0d2f9` (#75). It is a minor
  release (it moves plan files and adds AGENT.md subsections and migrations), not yet pushed or
  tagged. When the developer says so, upgrade through `UPGRADING-CRADLE.md` following
  `release_note.md`'s steps from v2.0.0, then set `BUSINESS_TIMEZONE=Asia/Colombo` and point
  `garage_day` at `agent/business_time.py`.
- **The user manual now lives in the repository**, at `docs/manual/`, at the developer's request
  ("build this locally so we don't depend on external services"). Publishing to claude.ai failed
  three times: this machine cannot reach `*.frame.claudeusercontent.com`. Open
  `docs/manual/index.html` directly, or serve it with
  `python -m http.server 8090 --directory docs/manual`. It has the home page, Parts 1–2 and the
  advisor, mechanic, storekeeper and foreman chapters, with 85 screenshots (6 MB). All 92 links
  and images were checked locally.
- **Manual: foreman and garage manager chapters** (in `docs/manual`). Gaps found, none fixed:
  - Assigning a mechanic is free text, not checked against the garage's mechanics.
  - There is no sign-off step between the foreman and the advisor.
  - Some refusals show raw stage names ("open or in_progress").
  - Closing a cash-up asks for no confirmation though it is final, and the form does not show the
    expected cash.
  - A day can be closed before it ends (raised earlier).
  - The weekly report's "invoiced per clocked hour" divides by a near-zero time when little is
    clocked (1,907,078.09 with "Hours clocked 0.0").
  - Refusals use the garage key and ISO dates.
- **Cash-up and report fixes (Decision 87),** at the developer's request ("fix them and go with
  your recommendations"):
  - `cashup:preview` shows the takings and the expected cash before the count.
  - Closing asks for confirmation.
  - A day still to come cannot be closed.
  - Once a garage's day is closed, payments and refunds are refused there until tomorrow (the
    recommended rule).
  - A company-wide seat chooses the garage on the screen: the form had no garage choice, so a
    finance officer could not close a day.
  - The report shows invoiced per clocked hour only from one clocked hour.
  - The audit caught a public helper with no capability (`is_closed`), which is now private.
  - Money tests are green, the frontend has 367/367 and the audits are clean.
- **Defect: finance could not pay suppliers.** The `finance` group lacked `payable:pay`
  (`supplier_bill:*` does not cover the `payable` resource), although AGENT.md §3 and §10 give
  payables to the Finance Officer, so only the CEO could pay a supplier. `payable:pay` was added
  to `finance`, the §10 roles table corrected to match, and a test now pins down that finance
  pays suppliers but never refunds, credits or writes off. Applied to the live and practice
  copies. Found writing the finance chapter.
- **Defect: the weekly report failed for finance and the service manager.** `garage_summary`
  counted waiting parts and overdue invoices through `list_part_requests` and `list_invoices`,
  whose capabilities neither group holds, so the whole report showed "Not permitted: this needs
  part_request:list". It now counts both itself, within what the caller may see; a test reads the
  report with nothing but `report:garage_summary`. The CSV export buttons now show only the
  lists the seat may read, and the saved file name carries the date. Found writing the finance
  chapter.
- **Defects found writing the CEO chapter (all APP; Cradle Core ships none of these pages):**
  - **A paid invoice could not be credited, so an overcharge could never be refunded.** The
    invoice page showed **Credit note…** only while money was owed, although
    `issue_credit_note` allows crediting a paid invoice and a refund needs an overpayment. It now
    shows while anything can still be credited. **Refund…** shows only when something was
    overpaid, pre-filled with that amount, and the status reads "1,500.00 to refund". The totals
    list credit notes, write-offs and refunds, so the balance adds up on the page.
  - **Five date formatters missed the time fixes (Decision 83).** The inbox, invitations,
    schedules, the chart panel's "since" and bottlenecks formatted in the browser's zone. All now
    use Colombo's, with a test run from a London clock.
  - **Capability descriptions showed docstring marks** (```` ``sms`` ````) on My agents and the
    access screens. They are now stripped for display by one helper.
  - Money, time, gaps, inbox, chart, agents, access, process and schedules tests: 82/82.
- **Left as pilot limits in the chapter, not fixed:** inbox headings are the gate's own words;
  requests show the job and customer by id; pre-authorizing exists only through the setup
  conversation (no switch on the agent page); bottleneck piles show their keys; refusals print
  amounts without separators.
- **Practice data for the chapter** went through the real paths. The practice copy has the AI
  off, so a script made the Customer Care and Operations Watch tool calls through
  `AgentAdapter`, the same gate and inbox a live agent reaches. The CEO approved the follow-up
  email (sent to Mailpit), credited and refunded JAF-00001 by bank (the Jaffna drawer is
  unchanged), and invited and appointed dilani@nissan.example as Service Manager.

### 2026-10-13 — "Order it…" on part requests

- **An order for a job's part can now be linked to its request from the screen.**
  `draft_purchase_order` has always taken `part_request_id` on a line (the request goes
  *on order*, and receiving reserves the part), but only the Parts agent's tool could send it:
  the **Draft an order** dialog never did, so a storekeeper's order left the request *asked for*
  and the part had to be reserved by hand. Found writing Part 4 of the manual; the developer
  chose this fix.
- **APP only, frontend only.** The dialog moved to `pages/Parts/components/DraftOrderDialog.tsx`
  and takes an optional starting line. **Order it…** on an *asked for* request (for a seat holding
  `purchase_order:draft`) opens it with the part at the requested quantity, fixed, since
  receiving reserves the whole line. More for the shelf goes on its own line. No backend or
  AGENT.md change: §5 already lists the capability, and the route already accepted the field.
- **Noticed, not changed (backend, APP):** `draft_purchase_order` does not check that a linked
  request is still *requested*, is for the line's part, or asks for the line's quantity. On
  receipt, the whole line is reserved even when the request has already been dealt with. The new
  dialog cannot produce these cases, but the agent tool can. Worth a guard if the developer
  wants one.
- Parts, gaps and axe sweep tests: 29/29. tsc and eslint clean. Hardening audit passes.
- The storekeeper chapter now explains the button. Part 4 (still uncommitted) will use it on
  day 2's rerun.
- Full frontend suite at a9e9cf6, run by cradle-cb: 56 files, 372 tests, 0 failures.

### 2026-10-13 — Manual Part 4: the full story

- **`docs/manual/full-story.html`** follows one car, Chaminda Rathnayake's Navara CBK-5520,
  through every role over two days. It covers the walk-in, extra work found, a discount refused
  over 10%, a part nobody stocks, the order, receiving, the work recorded under the approved
  estimate, a split cash and card payment, the cash-up, paying the supplier and the vehicle's
  history. It also has a hand-off table (who tells whom, and how), what the agents would do,
  and a second car for readers to run. Screenshots 170–187.
- **Run on the practice copy through the real screens.** Day 1 ran on 12 Oct and day 2 on
  13 Oct. Figures checked against the run: invoice COL-00004 is LKR 56,200, paid 20,000 cash
  plus 36,200 card; Colombo's 13 Oct drawer expected 20,000 and counted 20,000, and the day is
  closed. Bill LAP-20662 (38,000) was entered against PO 27411d8c and paid by bank, with nothing
  outstanding. The job is closed and shows in CBK-5520's history.
- **Day 1's order predates "Order it…"** (a9e9cf6), so it is unlinked and Sunil reserves by hand
  on day 2. A sent order can't be cancelled, so the chapter keeps that run and tells the reader
  to order from the request instead. The readers' exercise now uses Order it… and its checkpoint
  expects *On order*, then *Reserved* on receipt. Three hand-offs remain in person: extra work to
  price, the discount request, and work finished.
- Docs only; no code changed.

### 2026-10-13 — Manual Part 5: administration

- **`docs/manual/administration.html`** covers who administers what (the chart follows the line;
  access belongs to the CEO and the System Administrator), bringing someone in (invite,
  register, confirm the email, join, appoint), and reading a position's access and groups.
  It then sets up a new post from start to finish: a *receptionists* group with 13 grants,
  the position, its groups, its garage restrictions, the person, and a check from the inside.
  It closes with moving, ending and retiring, agents (an agent's page, and a personal assistant
  set up by hand), vendor support, rules, words, six exercises and the pilot's limits.
  Screenshots 190–222.
- **Run on the practice copy through the real screens.** ruwan@nissan.example was invited,
  registered, confirmed through Mailpit and appointed System Administrator by the CEO.
  nadeesha@nissan.example now holds a new *Receptionist — Colombo* position beneath the Colombo
  Garage Manager (groups receptionists and assistant_owners, four `garage = colombo`
  restrictions). Ruwan's assistant has a job, `job:list` and `inbox:ask`, and a weekday 08:30
  schedule. Exercises 3, 5 and 6 were run to check their expected results.
- **Gaps found (APP, documented as pilot limits, not fixed):**
  - **A garage manager cannot appoint from the screen.** `garage_managers` holds
    `org_holder:appoint`, but the Appoint dialog also needs `authz_principal:list` to find
    the person, so the button is hidden. The System Administrator can search but is refused
    ("the position is not beneath your seat"). Only the CEO can appoint in a garage, although the
    change policy gives garage managers their own garage. Part 2's "for example appointing a new
    mechanic" was corrected.
  - **A position added on the chart has no garage.** Garage seats get their eleven
    `garage = <g>` restrictions only on template import (`garage_agents._garages`). A position
    added by hand sees every garage until an administrator adds them, one resource at a time.
  - **An agent created on My agents has no budget**, although §10's change policy says
    200 calls/day per seat at start.
  - Grants are one at a time; after retiring an agent, its page stays put instead of returning
    to My agents.
- **Behaving as specified:** the System Administrator cannot add positions or appoint outside
  their own subtree. This matches §10's change policy, though §3 describes the role as running
  "the chart".
- Docs only; no code changed.

### 2026-10-13 — Manual Part 6: reference (the manual is complete)

- **`docs/manual/reference.html`** has:
  - every menu page and where it is covered;
  - a who-may-do-what matrix, read from the practice copy's live groups, not written from
    AGENT.md;
  - who sees what;
  - the rules that always hold, and every refusal message the chapters recorded, grouped by area;
  - 19 common questions, the glossary merged from every chapter, and every pilot limit.
- **The manual's index** now links Parts 5 and 6 and adds them to the reading order. The
  practice-copy table lists dilani, ruwan and nadeesha.
- **Mismatches found between AGENT.md and the running app** (for the developer's decision; the
  manual describes the app):
  - **The System Administrator holds every capability.** `tenant_admins` holds `*`, and §10's
    roles table puts `nissan_system_admin` in it. So the System Administrator can issue credit
    notes, refunds and write-offs, pay suppliers and hold `org_agent:preauthorize`. §10's change
    policy says only the CEO/Owner hold preauthorize, and the hard gates say only the CEO/Owner
    approve money corrections; AGENT.md contradicts itself. The CEO chapter, Part 5 and Part 6
    now say the administrator holds these but by policy leaves them to the CEO.
  - **`company_managers` hides nothing**, although §10's table lists `part.cost_price`,
    `supplier.terms` and `*.margin` as hidden from it. In `garage_groups.py`, `company_managers`
    has no `hidden` entry, so the Service Manager sees part cost prices.
- **No password reset or change exists**; this is listed as a pilot limit.
- Docs only; no code changed.

### 2026-10-13 — Handover to a new session

- **`docs/pilot/HANDOVER.md`** has the state, the pilot rules, the open decisions and what is
  still to take from Cradle Core.
- **The practice copy's start and bootstrap scripts** were moved out of the session's temporary
  folder into `docs/manual/practice/`, with a README. They had lived only there, so a new session
  could not have restarted the copy. The scripts read the database URL from `backend/.env` and
  print no secrets.
- Docs and scripts only; no product code changed.

### 2026-10-13 — Developer course (docs/manual/course)

- **Development is paused at the developer's request.** Garage Desk is a concept application; the
  developer is learning it through the manual and then the agents. The nine decisions in
  `HANDOVER.md` and the Cradle v2.1.0 upgrade are parked.
- **The live Docker stack's database (1 user, 26 positions) is not a data loss.** It is the fresh
  company set up for CP7 Task 4. The pilot data is in `garagedesk-pg/garage_desk` (the local
  stack, :8100/:5180), and the practice copy's is in `garage_desk_manual`. Nothing was changed.
- **A guided developer course** was added at `docs/manual/course/`: 11 lessons, 63 steps and 254
  multiple-choice checks, each wrong answer explained.
  - A standard-library course server, `server/course_server.py` on :8091, keeps each learner's
    progress by name and email, so they can stop and resume in any browser.
  - It has a team progress page, and a CSV download of everyone's progress for the admin email
    and PIN in the git-ignored `server/data/admin.json`.
  - `check_course.js` checks the content's structure. A full headless-Edge play-through passed.
- **Differences found while writing it** (for the developer; the course describes the app as it is):
  - **The customer's yes is only partly enforced.** Work under an unapproved supplementary
    estimate is refused, but `assign_job` doesn't check the job's original estimate.
  - **The manual's administration chapter is wrong about chart imports.** It says a chart imported
    in the app gets its garage restrictions; `org_chart/templates.py` adds none, and only
    `garage_agents._garages` does.
  - **Agents created on My agents escalate undecided requests after 48 hours**, Cradle's
    `_DEFAULT_HOURS`. Seats from the template get 24 hours (`garage_agents.DEADLINE_HOURS`).
  - **Practice data:** Priya, not the CEO, sits above Colombo's vacant advisor seat.
- Docs only; no product code changed.

### 2026-10-14 — Cradle v2.1.0, #76, #77; findings F37–F39; Phase 2 starts

- **The Cradle Core contact is now the `cradle-6d` session** (confirmed by the developer).
- **Core changes are taken with git** (Decision 88): Core is a read-only `cradle` remote, and
  each named commit is cherry-picked with `-x` on an upgrade branch.
  - The v2.1.0 upgrade: 5edc03b, 6ccc133, 38285d8, ce0d2f9 and 4a743eb. cradle-6d's full suite
    had 1830 passed and 1 failure, a Redis test that fails under load and is fixed in 07759fa.
  - Then #76 (132c19b, migration 0019) and #77 (2b08af4).
  - `BUSINESS_TIMEZONE=Asia/Colombo` is set in the local `.env`.
- **F37:** no Core list could be paged, and `list_principals` stopped silently at 50, so People
  showed nothing until you searched. Fixed in Core 4eca8e7 (#78).
- **F38:** appointing needed the whole directory (`authz_principal:list`). Fixed in Core 4eca8e7
  (#79) with `org_holder:find`. HANDOVER item 3.
- **HANDOVER item 4** (restrictions on a position added on the chart) is confirmed by cradle-6d as
  a Core gap. It is waiting for the developer's design choice. No workaround here.
- **F39:** Core's `test_capabilities_and_events_page_and_search` assumes a whole list fits in one
  page of 200. Garage Desk has 278 events, so it fails here. Raised with cradle-6d.
- **The developer signed off `DEVELOPMENT_PLAN.md` (Phase 2):**
  - Major Tasks 1–3 adopt F37 and F38 on `upgrade/cradle-2.2-paging`;
  - Major Task 4 updates the manual and course;
  - Major Tasks 5–6 give each learner a practice company of their own.
- **Docs:** manual Parts 7 (How it works) and 8 (Architecture), and course Lessons 12–13 (07aef00).
- **F40:** Cradle's migration checksum (`migrate.py`, sha256 of the raw bytes) includes line
  endings. Our working copy of `project/0002_messaging.sql` is CRLF despite `.gitattributes`
  (eol=lf), and the practice database recorded that hash. A fresh LF checkout therefore can't
  start against it ("migration project:0002_messaging changed after it was applied"). Raised with
  cradle-6d. The databases were not touched.
- **F39 fixed in Core** (7eeeb1a, and e8dd840 for the `%` search). Both taken; Core's paged
  catalog tests pass here (23).
- **F38 adopted (Phase 2, Major Task 3, Decision 89).** The Appoint dialog lists the company's
  people through `org_holder:find`: emails and positions, never groups, everyone until you type.
  - No group changes: `org_holder:*` already covers it.
  - Priya, the Colombo garage manager, finds Nadeesha and appoints her in Colombo. She is refused
    for a Jaffna position and for the admin directory (`tests/routes/test_garage_org.py`).
  - Found: Core made the search company-wide, not per garage. Reach is checked on the
    appointment, which is enough here.
- **Major Task 3 merged.** cradle-6d's full suite on 59a27ff was green: 1860 passed, coverage
  97.09%, frontend 379. main was fast-forwarded and the practice copy restarted.
  - Found live: `garage_groups.apply` grants exact keys, so the practice copy's groups predated
    `org_holder:find`. Running the applier again granted it. Companies set up before the
    upgrade need the same re-run.
- **F41:** a garage manager can't appoint anyone in their own garage.
  - Cause: `org_chart/holders.py` `_require_seat_within_reach` judges each of the seat's groups
    on its own, without the seat's own principal-scope `garage = <g>` rows, so every Garage
    Desk garage seat looks "beyond reach".
  - cradle-6d AGREED it is a Core defect. The fix will compose group and seat restrictions as
    resolve does, for `appoint_holder` and for `add_member`.
  - GD holds `test_a_garage_manager_appoints_in_their_own_garage` as `xfail(strict)`.
- **F40 fixed in Core** (c92e467, Cradle #80): a migration checksum reads CRLF as LF. Taken. Both
  GD databases already held the LF checksum, so nothing was restamped.
- **F41 fixed in Core** (8beb8ed, Cradle #81): reach on appoint and add-member counts the seat's
  own restrictions. Taken; Priya appoints in Colombo in `test_garage_org.py`, the xfail removed.
- **H4** is built in Core as the developer chose and is being re-cut as #82. Held until the
  developer says to take it: outside the Phase 2 plan.
- **Major Task 3 done.** cradle-6d's full suite on 91dc569 was green: 1867 passed, coverage
  97.11%, frontend 379. main was fast-forwarded and the practice backend restarted.
  - Live: Priya appoints in Colombo; the appointment was ended again, so the practice data is
    unchanged. Jaffna is still refused.
- **H4 taken** on the developer's word (0af4516, Cradle #82; GD Decision 90). A seat Priya adds
  beneath hers starts filtered to Colombo, and she may appoint to it (`test_garage_org.py`).
  HANDOVER item 4 resolved.
- **H4 on main.** cradle-6d's full suite on f876005 was green: 1870 passed, coverage 97.11%,
  frontend 379. main was fast-forwarded and the practice backend restarted.
  - Live: a seat Priya added came filtered to Colombo on all 11 resources, and she appointed
    to it. The seat was then retired, so the practice chart is unchanged.
- **Major Task 4 done (2026-10-16):** the manual and course follow F37, F38, F41 and H4.
  - Part 5's "A new post" now has Priya appoint, and step 4 checks the garage the position
    copied instead of adding it by hand.
  - Part 6's limits are updated, and Part 8 / Lesson 13 tell each finding as found → fixed in
    Cradle → taken.
  - Course check: NO ERRORS, 305 questions.
- **Developer's answers for Major Task 5:** emails `kumari.<learner>@nissan.example`; a learner's
  company starts at Lesson 1's state; any learner may create or reset their own company.
- **Major Task 5 done (2026-10-16).** `invoice:set_due` added at the developer's request
  (Decision 92); a practice company per learner through `provision.py` (Decision 93).
  cradle-6d's full suite on ea0fe39 was green: 1873 passed, coverage 97.12%, frontend 381.
  - Live: "Nissan · demo" and "Nissan · demo2" built on the practice copy (197 s each);
    `check_isolation.py` passed all 15 checks. The original company's finance group needed
    `garage_groups.apply` again for the new capability.
- **The practice copy's AI is on** (2552ed4, the developer's request): chat and agents answer.
  An audit found the manual and course teach the agents' set-up but never show the AI working,
  and some Lesson 3–6 exercises now race the learner's own agents. Proposed as Major Task 6.
- **F42:** a seat's first memory seeding that outlasts `SDK_INIT_TIMEOUT_S` (45 s) is never
  recorded, so every retry seeds again (`agent/runtime/session.py` `_seed_once` inside
  `open_session`'s `wait_for`; the worker thread keeps running).
  - Seen when the AI came on with five companies' piles full: 8 "building its agent timed out"
    in three minutes; one seat seeded three times before it loaded.
  - Reported to cradle-6d; awaiting AGREED / DEFECT.
- **F42 fixed:** cradle-6d answered DEFECT, fixed in Cradle 1ebc0f8 (one in-flight seeding per
  fabric, Cradle Decision #83), taken as 9592fdb on the developer's go-ahead.
- **Customer Comms names the ready email** (48217c4, Decision 94); a customer with no email is
  told by text. Full suite on 48217c4 green: 1875 passed, 97.10%, frontend 381.
- **F43:** a person's own chat is never told it has no access to records
  (`runtime/prompts.py` `personal_prompt()`), so it advises as if it were outside the system
  ("run a report in your billing system") and offers reminders it cannot schedule.
  - Reported to cradle-6d on the developer's go-ahead: DEFECT agreed; the wording goes to its
    developer first. It also covers single-fabric mode, where there are no agents to point to.
- **Ready pile fixed** (b768128): after Decision 94 a customer told by text stayed in
  `job:customer_not_told`, so Customer Comms was woken on the job every hour. A text about the
  job after completion now counts as telling them.
- **Major Task 6 done (2026-10-16):** the manual and the course show the agents working
  (46ec5a7, 523b1c0, 2591353, 21be28f, d26e477 and the closing commit).
  - Check on a fresh company "Nissan · ai2", Lessons 3–9 by the course's own steps: Intake's
    draft in 15 s; Parts reserved in 10 s; the ready email in 10 s and "Tell them" refused;
    Receivables' reminder and Customer Care's follow-up waiting for a person; a no-email
    customer's ready text waiting for Dilani.
  - It changed three texts. For 50 oil filters Parts may ask a question **or** try to order the
    shortfall over its limit (Lesson 5). For a normal shortage Parts drafts the order within
    seconds, so Lesson 9's Sunil now sends the agent's order instead of making a second one
    (two orders for one bearing were seen). Lesson 9's "tell the customer" follows the agent.
  - cradle-6d's full suite on e76dec6: GREEN, 1876 passed, coverage 97.12%, frontend 381.
  - Seen, not fixed (for the developer):
    - Agents write Markdown, which the chat shows raw (tables as pipes).
    - Intake says it cannot reach the standard labour list its job names.
    - In "Nissan · ai1", Parts asked Sunil five times in 31 minutes about the same 50 oil
      filters. `ask_owner` opens a new question even when the seat has one open on the case.
      Not seen again on ai2.
- **Major Task 7 done (2026-10-17): the course gives each learner their company.**
  - The course server runs `provision.py` for a learner, one company at a time, from the
    sidebar's **Your practice company** (create, or start a new one). The slug comes from the
    learner's email and is unique among learners. A learner's first company is always new.
  - Once it is ready, every practice address in a step is shown as the learner's own
    (`kumari.<slug>@nissan.example`). Team progress shows each learner's company.
  - Check, two learners in two browsers: the second waited its turn (4 and 7 minutes). Lesson 3's
    check-in at the same time: each saw only their own customer, and got 404 on the other's job.
    A's reset ("Nissan · learner7a · 2", 5 minutes) started clean, and B's work was untouched.
    13/13 checks, plus the 2 queue checks in the first run.
- **Major Task 8 (2026-10-17): Garage Desk's lists are paged** (Decision 95). Asked for by the
  developer while going through the course: Customers & vehicles was empty until you searched.
  - Cradle Core is unchanged. Its rule F12 and decision #78 already ask for paged lists; the empty
    screen was Garage Desk's own choice.
  - Garage Desk's 12 list endpoints returned arrays cut off silently at 50, 200 or 500 rows,
    which hid records from the screens, the agents' tools and the CSV export. They now answer
    `{items, next_cursor}` through `agent/paging.py`.
  - The practice backend was restarted on the new code, because the screens there already ran it.
  - Seen, not fixed: a CEO opening **Cash-up** gets "say which garage this is for" until a garage
    is chosen. The day-closing preview is asked for before a garage is picked; this was not
    caused by Task 8.
  - The manual's Screen 3 still shows the old intro line ("Search by name, phone or a vehicle's
    plate."). It is the only screen of a search that finds nobody, and every practice company
    starts with Ruwan.
  - cradle-6d's full suite on 86f4276: backend green (1882 passed, 97.11%); frontend failed one
    test under the full run's load: in "Order it…", the added part's line was lost. The cause was
    a real regression: the stock picker, now a whole list, emptied its results while the next
    search loaded, so a click could land on a vanishing button. Fixed: a picker's search keeps the
    last results until the next arrive (`useGarageWhole(…, search)`), and the test waits for the
    added line before saving. Frontend: 383/383, twice in a row locally.
  - cradle-6d's suite on eae523c: GREEN. Frontend 383/383 in two full runs; backend unchanged since
    86f4276 (1882 passed, 97.11%).
- **Agents' Markdown shown formatted (2026-10-17, Decision 96).** First of the open items, taken
  one at a time. Agents' replies showed raw Markdown (`**`, tables as pipes) in Talk to it, the
  assistant panel, setup by conversation and the inbox. A small renderer of Garage Desk's own now
  shows them formatted; it builds elements, never HTML. Customer emails and texts are separate.
- **Major Task 9 (2026-10-17): the standard labour list, backend and Intake** (Decision 97). Second of
  the open items. Intake's job named a labour list nothing could read; the developer chose a real
  one (hours × garage rate). Major Tasks 10 (screens) and 11 (practice copy, manual, course) follow.
  - Live on the practice copy: Intake planned BRK-01 from the list in 15 s; pricing and what each
    role sees checked as Kumari, Nuwan and Priya. The check left a job (LAB-0097, "Labour Check
    Customer") with a priced estimate in "Nissan · darshana".
  - Only "Nissan · darshana" has the list so far, loaded by a scratch script; Task 11 adds it to
    `provision.py` and the other practice companies.
- **Major Task 10 (2026-10-17): the labour list on screen.** A Labour list screen, Planned labour on
  the job card, and pricing from the list; checked in a browser as Dilani, Priya and Kumari on
  "Nissan · darshana" (which now also has BRK-03 and two check jobs, LAB-0097 and LAB-2858).
- **Major Task 11 (2026-10-17): the labour list in the practice copy, manual and course.** Every
  practice company now has the illustrative list and rates (`practice/labour.py`); manual and
  course updated, Screens 15, 26, 42 retaken and C21 added. New data left behind: in the shared
  company a second open job for Ruwan's CBH-7712 with Kamal's finding (for Screens 15 and 26);
  a new practice company "Nissan · check11" with two jobs for warm air conditioning (CBA-9020,
  which Intake flagged as a possible duplicate of the open one, and CBH-7712 for Screen 42).
  - cradle-6d's full suite on 786c3d2 (Major Tasks 9–10): GREEN. Backend 1895 passed, coverage
    97.14%; frontend 399 tests in 59 files. It covers Major Task 11 too, which changed no product code.
- **F44 (2026-10-17): Parts asked the same question five times.** Third of the open items. In
  "Nissan · ai1" one 50-oil-filter request gave five open questions to Sunil in 31 minutes: new part
  requests on the same job woke Parts, it re-read the job and asked again, and it filed the question
  under the job three times and the request twice. Cradle's `ask_owner` opens a new item every time.
  - Reported to cradle-6d as F44; confirmed a Cradle defect. Its proposed fix: a `dedupe_key`
    `question:<seat>:<case_ref>` on `open_item`, so a repeat is added as a message (or a proposal's
    next version) to the open question and the agent is told it already asked. Waiting for its
    developer's commit; we take it when ours says.
  - Garage Desk (Decision 98): Parts' job says to file a question about a part request under
    `part_request:<id>` and to ask once. Applied to the shared company and every learner's (not
    the abandoned "Nissan · learner7a" generation 1).
- **Cash-up for a company-wide seat (2026-10-17).** Fourth open item. A CEO opening **Cash-up** got
  "say which garage this is for" before choosing anything: the screen asked for the day's takings at
  once, with no garage. Now a company-wide seat chooses the garage first (nothing is asked until then,
  and closing waits for it); a garage seat sees no choice and its own takings. The screen waits for
  both the entitlements and the company before deciding, after a first fix still asked once while the
  company was loading. Checked live as the CEO and Priya on "Nissan · darshana".
  - cradle-6d's gate for F43 and F44 on fix/chat-scope-and-repeat-questions: GREEN (1751 passed,
    96.76%; frontend 241), after the practice backend was paused for it (it was saturating HippoDb).
    DEFECT 43 = Cradle ee7415e (#84), DEFECT 44 = 01de62d (#85); not taken yet, waiting for the developer.
- **Manual Screen 3 retaken (2026-10-17).** Fifth open item. It showed the Customers screen's old intro
  line. Every practice company has Ruwan in its starting data, so a search for him finds him; the retake
  uses a new company with no starting data, "Nissan · manual" (founded, chart, people and labour list
  through `provision.py`'s own steps, `load()` skipped), cropped to the page so its name does not show.
- **Phase 2 complete (2026-10-17, Decision 99).** Sixth of the open items. The plan is archived as
  `docs/plans/phase-2.md`; `AGENT.md` reads `phase: 3`, unscoped. Still open: take DEFECT 43 and 44
  from Cradle when the developer says.
- **DEFECT 43 and 44 taken (2026-10-17), on the developer's word.** `git cherry-pick -x` of Cradle
  ee7415e (F43, #84: a person's own chat says it cannot see or change records and runs no schedules)
  and 01de62d (F44, #85: `ask_owner` adds a repeat on the same seat and case to the open question,
  and tells the agent it already asked), on branch upgrade/f43-f44, then main by fast-forward. Both
  applied without conflict; registry.json unchanged. Impact tests (runtime chat and seat handlers,
  inbox routes: 29) and the full hardening audit pass. Questions opened before the upgrade carry no
  dedupe key, so they do not merge with new asks.
  - cradle-6d's full suite on 2cae58b (after the take): GREEN. Backend 1896 passed, 1 skipped (the HQ
    report test skips while there is no DEVELOPMENT_PLAN.md, by design), coverage 97.14%; frontend 401 in
    59 files. Run with the practice backend paused, on the developer's OK.
- **Stage A taken and built (2026-10-18, Decision 100).** On branch `feature/agent-self-knowledge`: Cradle
  7814f74, 85e2b44, a05f919 (#86–#88, gate green on a05f919) by `cherry-pick -x`, registry regenerated;
  Garage Desk's share: job descriptions without permission wording, Receivables' 7-day wait, six gap
  topics, the inbox's Something is missing, the agent's briefing.
  - cradle-6d's full suite on ed9cf4f: GREEN. Backend 1931 passed, 1 skipped (the HQ report test, by
    design), coverage 97.14%; frontend 404 in 59 files, tsc and eslint clean. Practice backend stopped
    for it; the developer restarts it.
- **Stage B taken and built (2026-10-18, Decision 101).** On branch `feature/agent-attention`: Cradle
  f81001e, 08f5e14, dfbb1db, 8efc914, 3043601, 5d9bdac (#89–#93, gate green on 3043601) by
  `cherry-pick -x`, registry regenerated (154 capabilities); Garage Desk's share f972774: measure not
  cap, stop/resume and activity for managers and assistant owners, the agent page's status and
  Activity, "Stopped" on the list and chart, the practice away monitor (30 minutes).
  - cradle-6d's full suite on f972774: GREEN. Backend 1957 passed, 1 skipped (the HQ report test, by
    design), coverage 97.06%; frontend 411 in 59 files, tsc and eslint clean. Later commits are
    docs only (Feature 3 in the agents publication).

## Stage C, Garage Desk's share — full suite on 1d7dc3a (2026-10-19)

Run by cradle-6d from a scratch worktree, on `feature/agent-judgement` (Cradle #94–#97 and b4e04fb
picked with `-x`, then Garage Desk's Decision 102): backend 1995 passed, 1 skipped
(`test_hq_report`, no DEVELOPMENT_PLAN.md), 0 failed, coverage 97.02%; frontend vitest 425 passed
in 59 files; tsc and eslint clean. Before it: audit_hardening passed, the course checker passed,
and a live check on the practice copy.
