# Cradle Core Development Plan — Authorization framework, frontend guidance

**Source:** `docs/reference/AUTHORIZATION.md` §6a (the HTTP surface, as shipped in Cradle v1.10.0) and `frontend/CLAUDE.md` — **not** `AGENT.md`, which stays `brd_status: pristine` in the template repo. Branch `authz_frontend`, cut from `auth_framework`. The previous plan is archived at `docs/plans/authorization-framework.md`.
**Plan written:** 2026-09-30.
> **Archived — complete.** All major tasks green as of 2026-10-01, on branch
> `authz_frontend`. The template ships guidance, not an authorization UI
> (`DECISIONS.md` #10–#15).

**Status legend:** 🔴 todo · 🟡 in progress · 🟢 done · ⚪ deferred

Note for `hq_report.py`'s parser: every `Goal`, `Status` and `- N.N` sub-task line is a single physical line. Long lines are intentional.

---

## Overview

**Revised 2026-09-30, before any code:** the developer decided the template should **not** ship an authorization admin UI — every project's roles, resources and design differ, so a built UI would mostly be deleted. Instead: fix the backend gap, ship only the thin project-agnostic frontend layer, prototype the admin screens as throwaway clickable HTML artifacts for review, and once approved turn them into instructions for coding agents.

Order: the backend gap first (1, plus 1b for capability detail, added during prototype review), since any UI — prototype or real — needs to name people rather than UUIDs; the thin shared layer next (2); prototypes (3) and the developer's review; instructions last (4), written from the approved prototypes; hardening closes the phase (5).

**The server is the enforcement point; the UI only mirrors it.** Hiding what a user cannot do is a courtesy; refusals (403 with a `detail`, 409, 422, 404) are shown verbatim; the UI never re-implements the reach rule.

---

## Major Task 1: Backend gap — a principal directory and readable members

**Goal:** an administrator can find a person by email, see who is in a group, and see a principal's groups and principal-scope restrictions, without handling raw UUIDs.
**Docs affected:** `docs/reference/AUTHORIZATION.md` §6a (endpoint table), `docs/decisions/DECISIONS.md`, `backend/agent/authz/registry.json`, `CHANGELOG.md`.
**Status:** 🟢 done
**Estimated commits:** 1

### Sub-tasks
- 1.1 🟢 Add `backend/agent/services/authz_admin/principals.py` — `list_principals(principal, query=None)` under `@requires("authz_principal:list", risk="read")`: the caller's tenant's principals with `id`, `kind`, `email`, `owner_id` and group names, optional case-insensitive email prefix filter (LIKE wildcards escaped), capped at 50.
- 1.2 🟢 In the same module, `get_principal_detail(principal, principal_id)` under `@requires("authz_principal:read", risk="read")`: groups and principal-scope restrictions (creatable and deletable today, but never listable); another tenant's principal or a malformed id is 404.
- 1.3 🟢 Add `email` to `_group_members` in `queries.py`; add `GET /api/admin/principals` and `GET /api/admin/principals/{principal_id}` to `routes/authz_routes.py`.
- 1.4 🟢 `make register-functions` and commit `registry.json`; existing administrators need `make authz-grant` re-run to receive the two new `authz_*` capabilities (it grants every live one) — say so in the CHANGELOG.
- 1.5 🟢 Static-analysis loop (ruff → mypy → bandit), then tests: listing and email filter, wildcard escaping, tenancy (404 / not listed), 403 without the capability, agent principals shown with their owner, members carry email; docs.

### Done when
`GET /api/admin/principals?q=ali` returns the tenant's matching principals with emails, `GET /api/admin/principals/{id}` shows groups and principal restrictions, group members carry `email`, `make test` is green at ≥80% and `make audit` Task 9 passes.

---

## Major Task 1b: Capability detail — the full picture of one capability

**Goal:** an administrator can open one capability and see everything the system knows about it: its declaration, its registry entry, its events, the groups that grant it, and the other capabilities on the same resource.
**Docs affected:** `docs/reference/AUTHORIZATION.md` §4 (registry fields) and §6a (endpoint table), `backend/CLAUDE.md` ("Registering a capability"), `docs/decisions/DECISIONS.md`, `backend/agent/authz/registry.json`, `CHANGELOG.md`.
**Status:** 🟢 done
**Estimated commits:** 1

Inserted 2026-10-01 after Task 1 shipped, when the developer asked for a capability detail page during the prototype review. Numbered 1b so Tasks 2–5 keep their numbers.

### Sub-tasks
- 1b.1 🟢 `scripts/register_functions.py`: also write `entity`, `entity_from_result` and `audit_fields` from each `@requires` into `registry.json`, since `audit_fields` decides what the audit log keeps and should show up in review diffs; fix `_describe` to take the docstring's first paragraph rather than its first line, which today cuts descriptions mid-sentence (e.g. `authz_grant:add`).
- 1b.2 🟢 Keep the database schema unchanged: `system_functions` cannot gain columns without the migration mechanism §3 defers, so the new metadata is read from the `registry.json` the backend already loads at startup; a retired capability, absent from the file, reports it as unknown.
- 1b.3 🟢 Add `get_capability(principal, key)` to `services/authz_admin/queries.py` under `@requires("authz_capability:read", risk="read")`: the `system_functions` row (retired date included), the decorator metadata, its events, the caller's-tenant groups granting it with member counts and their restrictions on its resource, and sibling capabilities on the same resource; an unknown key is 404.
- 1b.4 🟢 `GET /api/admin/capabilities/{key}` in `routes/authz_routes.py`; `make register-functions`; CHANGELOG note that existing administrators re-run `make authz-grant` for `authz_capability:read`.
- 1b.5 🟢 Static-analysis loop, then tests: full shape, retired capability, unknown key 404, groups limited to the caller's tenant, 403 without the capability, registry round-trip of the new fields, first-paragraph descriptions.

### Done when
`GET /api/admin/capabilities/authz_group:create` returns its declaration (`entity_from_result: "id"`, `audit_fields: ["name"]`), both events and the `authz-admins` group; a retired capability reports its retired date; `make test` and `make audit` Task 9 pass.

---

## Major Task 1c: Tool catalog and event detail

**Goal:** an administrator can see every tool the agent has — the HippoDb memory tools and the tools the project wrote — and open one event type to see where it comes from, what its body carries, what the audit log keeps, and who may subscribe to it.
**Docs affected:** root `CLAUDE.md` (Tool loading), `agent/tools.py` docstring, `docs/protocols/SDK-LINKAGE.md`, `docs/reference/AUTHORIZATION.md` §6a and §11, `docs/decisions/DECISIONS.md`, `backend/agent/authz/registry.json`, `CHANGELOG.md`.
**Status:** 🟢 done
**Estimated commits:** 1

Inserted 2026-10-01 during prototype review; revised the same day after the developer set the tool model:
- **From the SDK, Cradle uses only the memory tools and `discover_more_tools`.** `get_builtin_tools()` at the pinned 1.3.0 returns ten `memory_*` tools, plus `discover_more_tools` when discovery is on — kept, because it is how the model asks for more when the tools surfaced through HippoDb's concept→tool links do not fit the task. Its `os_*` and `calc_*` tools are a wrong design for Cradle and are not registered; the docs that list `os_*` as always-on are corrected.
- **Every other tool is Cradle's to write** and link to a particular agent, in `agent/tools.py` / `agent/toolkits/`. `memory_anchor` is one already.
- **Tools are agent scope, not human.** Humans see the catalog only; nothing here grants or enforces a tool, and tools are not registered in the database yet — the catalog is read live from the code.
- **A Buddy is a virtual employee** (developer, 2026-10-01). Its owner gives it capabilities from their own: a Buddy's entitlements are the owner's, narrowed to the capabilities the owner delegates, managed from the owner's My access page. This reverses Decision #7's "no owner-chosen attenuation": its objection was that groups are bundles you cannot take a subset of, which does not hold when the subset is taken over *capabilities*. Special agents (data science, reconciliation) stay outside the framework as §2 already says. Recorded now, built with agent principals.
- **Events** are rows in `system_events`; subscriptions are declared in code and live in-process (today only the audit sink), so an event page shows who *may* subscribe, not who *does*.

### Sub-tasks
- 1c.1 🟢 `list_tools(principal)` in `services/authz_admin/tools.py` under `@requires("authz_tool:list", risk="read")`, read live from code: the SDK's memory tools (`get_builtin_tools()`, filtered to `memory_*`) and the project's tools (`agent/tools.py` `TOOLS`, plus `memory_anchor`). Plus `discover_more_tools`. Per tool: name, the description the model sees, input parameters, source (`hippodb-agent-sdk <version>` or `project`), always-on or discovery-gated, its capability key where its handler carries `@requires`, and the concepts that surface it from the declared seed (`agent/seed/bridges.py`; bridges the agent learns at runtime live in each fabric and are not read).
- 1c.2 🟢 `get_event(principal, key)` under `@requires("authz_event:read", risk="read")`: key split into resource, action and outcome; description and retired flag; the source capability; what the body carries and the audit log keeps (the source's `entity` / `entity_from_result` / `audit_fields`); the caller's-tenant groups holding the source capability with their restrictions on its resource; the paired event. Unknown key is 404.
- 1c.3 🟢 `GET /api/admin/tools` and `GET /api/admin/events/{key}` in `routes/authz_routes.py`; `make register-functions`; CHANGELOG note to re-run `make authz-grant`.
- 1c.4 🟢 Docs: root `CLAUDE.md` Tool loading and `agent/tools.py` drop `os_*` and say the SDK contributes memory tools only; `SDK-LINKAGE.md` likewise; `AUTHORIZATION.md` §2 (The Buddy system) and §10 record the Buddy as a virtual employee holding a delegated subset of its owner's capabilities, chosen by the owner from My access, superseding "exactly equal to its owner", to be built with agent principals; Decision #12 (tool catalog: memory tools and `discover_more_tools` only from the SDK, tools are agent scope) and Decision #13 (Buddy delegation, superseding part of #7).
- 1c.5 🟢 Static-analysis loop, then tests: memory tools listed with no `os_`/`calc_` tool, a project tool listed with its capability, full event shape, retired event, unknown key 404, tenant-limited groups, 403s.

### Done when
`GET /api/admin/tools` lists the ten SDK memory tools, `discover_more_tools` and `memory_anchor`, and no `os_*`/`calc_*` tool; `GET /api/admin/events/authz_group.create.succeeded` returns its source capability, `audit_fields: ["name"]`, the `authz-admins` group and its paired `.failed` event; `make test` and `make audit` Task 9 pass.

---

## Major Task 2: The thin shared frontend layer

**Goal:** the project-agnostic pieces every downstream authz UI needs ship as tested code, so no agent reinvents them differently.
**Docs affected:** `frontend/CLAUDE.md`, `docs/reference/AUTHORIZATION.md` §6a, `CHANGELOG.md`.
**Status:** 🟢 done
**Estimated commits:** 1

### Sub-tasks
- 2.1 🟢 `ApiError { status, detail, capability? }` + `isApiError` guard in `frontend/src/lib/api.ts`, keeping `message` so `Login`/`Register` keep working.
- 2.2 🟢 `frontend/src/types/authz.ts` — `Entitlements`, `RowFilter`, `Predicate`.
- 2.3 🟢 `frontend/src/lib/entitlements.ts` — `useEntitlements()`, `useCan(capability)`; a 401 clears the auth store (token without a principal row — signing in again creates it).
- 2.4 🟢 `RequireCapability` route guard (redirects, never a 403 page), per-user mode only.
- 2.5 🟢 `tsc` → eslint, then tests.

### Done when
A downstream page can write `useCan("payroll:run")` and wrap a route in `RequireCapability`, and every failed request exposes `status` and the server's `detail`; `npm test` green.

---

## Major Task 3: Admin UI prototypes (throwaway, for review)

**Goal:** the developer can click through reference designs for the admin screens and approve or change them.
**Docs affected:** none — prototypes are private artifacts, not repo files.
**Status:** 🟢 done — v1 published for review: https://claude.ai/artifact/Lk33nb26zdAWBpsk3zzuGB
**Estimated commits:** 0

### Sub-tasks
- 3.1 🟢 Groups list + group detail (grants, members by email, restrictions).
- 3.2 🟢 Capability picker showing risk class, and a 403 reach refusal shown verbatim.
- 3.3 🟢 Member picker (email search) and the restriction form with a structured row-predicate editor.
- 3.4 🟢 "My access" — a signed-in user's own capabilities, hidden columns and row filters in plain language.
- 3.5 🟢 Capability detail page (full picture), backed by Major Task 1b's endpoint; source-code block removed at the developer's request.
- 3.6 🟢 Tools merged into the Capabilities page (developer, 2026-10-01): one list with a Kind column — Service, Special tool, Memory tool — and Used by; a capability a tool wraps shows its assistant tool. Joins `/api/admin/capabilities` with `/api/admin/tools` on the client; no separate Tools page.
- 3.7 🟢 Events page: catalog grouped by source capability + event detail backed by Major Task 1c.
- 3.8 🟢 Developer review: all screens approved 2026-10-01 (tools merged into Capabilities; v7 isolates the prototype's script after a load failure).

### Done when
The developer has approved each prototype screen.

---

## Major Task 4: Instructions for coding agents

**Goal:** a coding agent in a downstream project can build its own authz UI from the BRD, consistently and safely.
**Docs affected:** `docs/guides/AUTHZ-FRONTEND.md` (new), `frontend/CLAUDE.md` (pointer), `frontend/.claude/workflows/05-authz-admin.md` (new), `docs/reference/AUTHORIZATION.md` §6a.
**Status:** 🟢 done
**Estimated commits:** 1

### Sub-tasks
- 4.0 🟢 `make audit` Task 9f — every tool except the memory tools is backed by a capability (Decision #14), so the one-catalog admin page is complete by construction.
- 4.1 🟢 The guide: BRD → screens mapping, the invariants (server decides, refusals verbatim, no client reach rule, 404 says only "not found"), the approved prototypes as references.
- 4.2 🟢 The step-by-step workflow playbook, using the Major Task 2 layer.
- 4.3 🟢 Pointers from `frontend/CLAUDE.md` and `AUTHORIZATION.md` §6a.

- 4.4 🟢 Validated by a fresh agent planning a sample BRD (clinic scheduling) from `frontend/CLAUDE.md` alone; its 15 findings fixed in the guide, the reference prototype, `ApiError` (FastAPI 422 lists) and the response types — framework-level ones raised with the developer.

### Done when
A fresh agent reading only `frontend/CLAUDE.md` and following its pointer can plan an authz UI for a sample BRD without asking how.

---

## Major Task 4b: `make authz-grant` can give the first administrator domain capabilities

**Goal:** on day one an operator can make the first administrator hold the project's own capabilities, so they can build the domain groups from the admin UI within the reach rule.
**Docs affected:** `docs/reference/AUTHORIZATION.md` §6a (Bootstrapping), `docs/guides/AUTHZ-FRONTEND.md` §3, `Makefile` help, `docs/decisions/DECISIONS.md`, `CHANGELOG.md`.
**Status:** 🟢 done
**Estimated commits:** 1

Found by the Task 4 validation: `make authz-grant` grants only `authz_*`, and the reach rule lets nobody grant what they do not hold, so no domain capability can reach any group through the UI. The developer chose to fix this at the bootstrap step and to treat the other gaps found (administrators holding what they administer, per-user predicate values, no deny, unchecked resource names) as project scope: projects comply with the framework and extend it.

**Design.** `make authz-grant EMAIL=you@x.com CAPABILITIES="employee:*,payroll:read"` (CLI `--capabilities`, comma-separated or repeated):
- Adds the matching capabilities to the **same administrator group**, on top of every live `authz_*` capability as today. The administrator then holds them unrestricted, so the reach rule lets them grant them — and nothing else changes: no new privilege path, no bypass of the rule for anyone using the UI.
- Patterns: an exact key (`payroll:read`), a resource wildcard (`employee:*`), or `*` for every live capability. Matching is against live (non-retired) keys in `system_functions`, after the registry sync the script already runs.
- **Fails closed, all or nothing.** A pattern that matches nothing, or only retired keys, is an error naming it, and the whole run rolls back — a typo never half-applies.
- **Says what it handed out.** The summary lists the capabilities added, and prints `irreversible` and `external` ones on their own line, since granting `*` hands the administrator every money-moving and outbound action.
- Idempotent like today; the audit record's details gain `capabilities` (the keys added) and `patterns` (what the operator typed).
- Revocation stays where it is: the admin UI (revoke from the group) — the script only adds.

### Sub-tasks
- 4b.1 🟢 `scripts/authz_grant.py`: `grant(conn, email, group_name, patterns=())` resolving patterns to live keys (`_resolve`), raising `GrantError` before any write on an empty or retired-only match; summary and audit details as above.
- 4b.2 🟢 `Makefile`: optional `CAPABILITIES=` passed through; help text updated.
- 4b.3 🟢 Static-analysis loop, then tests: exact key, resource wildcard, `*`, unknown pattern rolls back with nothing granted, retired-only pattern refused, idempotent second run, irreversible/external listed, audit details.
- 4b.4 🟢 Docs: §6a Bootstrapping, guide §3 (the groups row: bootstrap with `CAPABILITIES`, then build groups in the UI; the other gaps as "project scope — extend, don't bypass"), Decision #15, CHANGELOG.

### Done when
`make authz-grant EMAIL=… CAPABILITIES="employee:*"` lets that administrator grant `employee:read` to a new group through `PUT /api/admin/groups/{id}/capabilities/employee:read`, a mistyped pattern changes nothing, and `make test` passes.

---

## Major Task 5: Post-implementation hardening

**Goal:** the phase passes every gate.
**Docs affected:** `CHANGELOG.md`, `docs/decisions/DECISIONS.md`.
**Status:** 🟢 done
**Estimated commits:** 1

### Sub-tasks
- 5.1 🟢 `make audit` clean; Docker dev reconciliation per `docs/protocols/HARDENING-TASKS.md`. HippoDb logging pass N/A — nothing here touches `HippoClient`.
- 5.2 🟢 Smoke test on `make dev` in per-user mode: new endpoints reachable for an admin and 403 otherwise; chat streams on first attempt and navigating mid-stream does not freeze the UI.

- 5.3 🟢 Results: `make audit` passes every task this work touches (9a–9f); its one failure, Task 3 (eager conversation titles), predates this branch — the template's chat handler is a stub. Docker reconciliation needed no change (no new service, port, package or variable). Smoke on the dev stack in per-user mode with `EVENT_BUS=redis`, isolated project and volumes, HippoDb unreachable on purpose: every new endpoint 200 for an admin and 403 for staff; 12 tools, no `os_`/`calc_`; a write, a 409 and a nested-predicate 422 with the server's words; audit rows through Redis Streams; chat streams on the first request, direct and through Vite; uvicorn reloads on a file change. Stack, volumes and images removed afterwards.
- 5.4 🟢 Browser checks. The developer's first try found two real bugs, both fixed: a fast reply rendered as an empty bubble (`Chat.tsx` read a ref inside a deferred state updater — `7c2865a`), and host-side edits reloaded neither backend nor frontend in the Docker dev stack (no inotify across a Windows bind mount — polling + `--reload-dir agent`, `e86d220`). Verified in headless Edge: the reply renders; a host edit reloads the backend in 0.8 s and Vite logs an HMR update. Confirmed by the developer in the browser 2026-10-01; mid-stream navigation is not meaningful with the instant echo handler.

### Done when
`make audit` and `make test` are clean and the smoke test passes.

---

## Out of scope

- An audit-log viewer — no read endpoint exists for `audit_log`; a later phase with its own capability.
- Event subscription management — subscriptions are declared in code (`bus.subscribe`), not administered.
- Shipping an admin UI in the template — superseded by prototypes + instructions (2026-09-30).
- Appointing the first administrator from the UI — deliberately `make authz-grant` only (§6a, 2026-09-29).
- Agent principals and anything multi-agent — later phase, as in the backend plan.
