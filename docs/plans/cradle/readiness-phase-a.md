# Cradle Core Development Plan — Readiness, Phase A (Cradle compatibility)

**Source:** the readiness review "Cradle Readiness and Test Plan" (https://claude.ai/code/artifact/fcc7dcc4-1cff-40c5-97e3-c05ba9b2d6ee, rev 16, 2026-10-06), work packages A2–A8 — **not** `AGENT.md`, which stays `brd_status: pristine` in the template repo. Branch `readiness/phase-a`, cut from `release/v2.0.0` (64ce1ae). The previous plan is archived at `docs/plans/virtual-employees-frontend.md`. A1 (the release) is done locally and waits on the team call (doc "Cradle Git Plan").
**Plan written:** 2026-10-06.
> **Archived — complete.** All major tasks green as of 2026-10-07 on branch
> `readiness/phase-a` (from `release/v2.0.0`). Deferred: 6.4's first Bitbucket run (nothing pushed
> before the team call) and 7.6's real-model smoke (Phase B's first checkpoint). Decisions #42–#51.
**Status legend:** 🔴 todo · 🟡 in progress · 🟢 done · ⚪ deferred

This file is **not tracked in Cradle Core** (local `.git/info/exclude`) — it is a per-project working document, and this repo ships the template, not a plan.

Note for `hq_report.py`'s parser: every `Goal`, `Status` and `- N.N` sub-task line is a single physical line. Long lines are intentional.

---

## Overview

**The aim:** a new project made from Cradle inherits the authorization framework and virtual employees without anyone having to remind the coding agent. Today it does not: the interview never asks about the org chart or agents, `make init` defaults to single-fabric mode where neither exists, the plan template has no task for them, every agent plug-in point is a stub, nothing runs the gates automatically, and the production image does not start.

**Decisions taken by the developer, 2026-10-06:** Cradle ships a **reference agent runtime** (all four plug-in points working on the SDK, tested on a fake model), not only plug-in points; CI is **Bitbucket Pipelines**; production is **Docker Compose on a Linux server**; new projects start from `main` at a release tag (v2.0.0 once the release PR merges).

**Order:** the BRD side first (1, 2), because the runtime reads its models and the plan template points at its sections; the runtime next (3, 4), because the plan template must describe something that exists; the plan template (5) then ties BRD, runtime and screens into tasks a project follows; gates (6) and deployment (7) close the phase, and 7 ends with the full gate across everything. A8's stale text is fixed inside the task that touches each file, not as a task of its own.

**What Phase B will test:** a fresh project built from this branch, with a pilot BRD (a few roles, an org chart, two agents, one over-limit approval), passes seven checkpoints; every time someone has to remind the agent of something counts as a readiness defect.

---

## Major Task 1: AGENT.md template and the interview know about organizations and agents

**Goal:** a first-session interview ends with an AGENT.md that holds the starting org chart, the agents, the change policy, the models and the role → group → capability mapping, ready for the plan to turn into code.
**AGENT.md sections affected:** template only — §7 (architecture), §10 (access, authorization), a new organization-and-agents section, front-matter
**Status:** 🟢 done
**Estimated commits:** 2 (template + audit script; interview + BA questions)

### Sub-tasks
- 1.1 🟢 `docs/templates/agent-md-template.md`: new subsection §3 → Organization and agents (placement decided 2026-10-06: required subsections in §3, §7, §10, not a new §16 — Decision #42) — starting chart (positions, reporting lines, seat type), one block per agent seat (job, triggers, what to delegate, limits, budget, who supervises), the change policy (who may change the chart and agents, ceilings on limits and budgets, what always asks a person), and the models behind the chat handler, seat handler, setup assistant and approval classifier; states that the database, not AGENT.md, is the live chart.
- 1.2 🟢 Template §10: a role → group → capability table slot (CLAUDE.md already tells the plan to record it there), audit retention as a required answer; §7: remove the "Networking: disabled" lock and front-matter `networked: false` (Decision #17 overturned it), state that per-user mode is required for authorization and agents.
- 1.3 🟢 Mirror 1.1–1.2 in the repo's own pristine `AGENT.md`; `backend/scripts/audit_agent_md.py` and its tests accept the new section and the removed key; upgrading note for projects whose AGENT.md predates it (the Step 0 reconciliation stubs it as 🔴).
- 1.4 🟢 `CLAUDE.md` interview: new dimension "Organization and agents" that **proposes** a starting chart and agents from §3, §5 and §10 for the developer to approve or change (never a blank form); dimension 6 drops "networking (default no)"; the lock summary and "Reflect back" template name the chart and agents; "From BRD to authorization" gains the chart → project org template row.
- 1.5 🟢 `docs/guides/BRD-AUTHORIZATION-QUESTIONS.md`: fix Q6 (agent actions are confirm-by-default, Decision #22, not "never"); add a question set for agents (jobs, limits, budgets, approvals, supervision, triggers) and for audit retention.
- 1.6 🟢 Stale text touched here (A8): CLAUDE.md "screens follow", the prompt cookbook's compliance recipe.
- 1.7 🟢 Tests for the audit script; `make audit-agent-md` clean on the repo and on a fixture with the old skeleton (reports the gap).

### Done when
`make audit-agent-md` passes on the new template, names each missing subsection on an AGENT.md from the v2.0.0 template once its sections are filled in, and a read-through of CLAUDE.md's interview shows the agent proposing a chart and agents, then writing them, the change policy and the models into AGENT.md before locking.

---

## Major Task 2: `make init` sets a project up for authorization and agents

**Goal:** `make init` produces a per-user project with a real JWT secret and audit retention set, and ends by telling the developer how to appoint the first administrator.
**AGENT.md sections affected:** template front-matter (fabric strategy), §10 (audit retention)
**Status:** 🟢 done
**Estimated commits:** 1

### Sub-tasks
- 2.1 🟢 `backend/scripts/init.py`: default fabric strategy becomes `per-user` (L430), with a one-paragraph explanation of why and what single-fabric gives up (no authorization, no agents); single-fabric stays possible on an explicit choice.
- 2.2 🟢 `init.py`: generate a random `JWT_SECRET` into `.env`; ask for audit retention and write `AUDIT_RETENTION_DAYS` and the AGENT.md §10 line.
- 2.3 🟢 `init.py`: closing message points at `make authz-grant EMAIL=...` and the role groups in AGENT.md §10.
- 2.4 🟢 `backend/.env.example`: keeps `single` (CLAUDE.md promises a bare clone runs with only Python; the wizard carries the per-user default — Decision #44) with the reason in its comment, current header text, model ids checked against the current model list (read the `claude-api` skill before touching them).
- 2.5 🟢 Tests for each new prompt and default in `backend/tests/test_init*.py`.

### Done when
Running `make init` with defaults yields `.env` with `FABRIC_STRATEGY=per-user` and a 64-character random `JWT_SECRET`, `AUDIT_RETENTION_DAYS` set when answered (open otherwise), and the closing message naming `make authz-grant`; tests cover each.

---

## Major Task 3: Reference agent runtime — chat handler and seat handler

**Goal:** in a fresh per-user project, a person can chat with their agent and an agent seat subscribed to an event actually does its job, both on the real SDK, with no project code written.
**AGENT.md sections affected:** template "Organization and agents" (models); none in the repo's AGENT.md
**Status:** 🟢 done
**Estimated commits:** 2 (chat handler; seat handler) — shipped as 1: both share `agent/runtime/session.py`

### Sub-tasks
- 3.1 🟢 `backend/agent/chat.py:_make_sdk_handler` → `agent/runtime/chat_handler.py`: chat is with one of the person's agent seats (`agent_seat_id`, new `org_agent:chat`; decided 2026-10-06, Decision #45), real handler on `BaseAgent`, read from the installed SDK source (1.3.0), per `docs/protocols/SDK-LINKAGE.md` — routing if/else (`ModelRouter` vs `model=`), `asyncio.wait_for` timeouts around initialisation and `chat()`, `discovery.index_tools()` once per turn when skipping `AgentRunner`, `manifest_fn` passed so `conversation_log` is written; memory tools and `discover_more_tools` only; tools run through the authorization adapter as the caller.
- 3.2 🟢 Reference `SeatHandler` (`backend/agent/runtime/seat_handler.py`), installed at startup in per-user mode: on wake, build the seat's agent with the seat's delegated tools only (`toolkits/adapter.py`), give it the event and the case, let it act within its limits; refusals and beyond-limit calls go to the inbox as today.
- 3.3 🟢 Startup wiring in `server.py` lifespan: install both handlers when a model is configured; a clear log line when none is.
- 3.4 🟢 Static analysis loop on every touched file (ruff → mypy → bandit).
- 3.5 🟢 Tests with a fake LLM client (no network): chat round trip, timeout path, routing branch, tool call authorized as the caller; seat handler acting on an event, refused call raising an inbox item, budget stop.
- 3.6 🟢 HippoDb logging (`log_req`/`log_res`, `log.exception`) on every new call site per `docs/protocols/LOGGING.md`.

### Done when
With a fake model installed, a test posts a chat message and gets the agent's reply with `conversation_log` written, and a test publishes a subscribed business event and sees the seat's agent call a delegated capability (and an inbox item when the call is beyond its limits); `make test` green at ≥80%.

---

## Major Task 4: Reference agent runtime — setup assistant, approval classifier, and the wiring chapter

**Goal:** a manager can set up an agent seat by conversation and approve inbox items by message out of the box, and a project knows exactly how to replace any of the four pieces.
**AGENT.md sections affected:** none in the repo's AGENT.md
**Status:** 🟢 done
**Estimated commits:** 2 (assistant + classifier; docs + audit warning) — shipped as 1

### Sub-tasks
- 4.1 🟢 Reference setup assistant behind `agent/setup_assistant.py:install`: LLM-backed, returns at most one proposal per reply, checked by the existing proposal validation; nothing applied server-side (Decision #36 unchanged).
- 4.2 🟢 Reference approval classifier behind `agent/approval_classifier.py:install`: LLM-based (multilingual rule), binds to the proposal version the person saw, returns no verdict when unsure.
- 4.3 🟢 Install both at startup with the 3.3 wiring; tests on a fake model (approve, reject, unclear, other language; proposal shapes the validator rejects).
- 4.4 🟢 `make audit` notes (printed, not failures — the audit has no warning level, so they follow the Task 10 opt-out pattern): per-user with no provider key, and each plug-in point the project replaced (`scripts/audit_runtime.py`); tests.
- 4.5 🟢 New chapter "Agent runtime wiring" — its own file, `docs/reference/AGENT-RUNTIME.md` (started in Task 3): the four plug-in points, what the reference does, how to replace each, which model setting drives each.
- 4.6 🟢 Stale text touched here (A8): `VIRTUAL-EMPLOYEES.md` ("Not built: the frontend"), `AUTHORIZATION.md` (Buddy tools "not built"); `CLAUDE.md` "Linking the SDK" points at the reference instead of a stub.
- 4.7 🟢 Static analysis and HippoDb logging on every touched file.

### Done when
`GET /api/org/setup-assistant` reports installed and the conversation endpoint returns a checked proposal in a test on a fake model; "ok, pay it" approves the right version in a test; `make audit` warns on a per-user project with a handler uninstalled; the wiring chapter exists and CLAUDE.md links it.

---

## Major Task 5: The plan template builds organizations, agents and their screens

**Goal:** a project's Phase 1 development plan, written from the template, includes every task needed for authorization and agents to work, in an order that unblocks itself.
**AGENT.md sections affected:** none (template docs)
**Status:** 🟢 done
**Estimated commits:** 1

### Sub-tasks
- 5.1 🟢 `docs/templates/development-plan-template.md`: mandatory tasks — role groups from §10 (script or admin endpoints, after `make authz-grant`); the project org template generated from the approved chart (`backend/agent/org_templates/<project>.json`) and imported once at first run; agent seats with delegations, limits and budgets set through the setup conversation; runtime wiring (models from AGENT.md, or the reference kept); screens through workflows 05/06 behind the design gate, including the chart editor and the agent setup and editing conversation; hardening naming Tasks 1–10, including 9 and 10.
- 5.2 🟢 First-run import: `make org-import EMAIL=… TEMPLATE=…` (`scripts/org_import.py`, chosen over startup: it needs the appointed administrator, so it runs as them through the capabilities and is audited), binding positions to groups, with tests (the template import exists; nothing generates or imports the project's own one yet).
- 5.3 🟢 `CLAUDE.md` Development phase → "Mandatory final major task" and "From BRD to authorization" match the template.
- 5.4 🟢 A worked example plan section for a small pilot domain, so the template is not only placeholders.

### Done when
_Checked 2026-10-07: tests hold the template to the five mandatory majors, in order and parseable by `hq_report`, naming each tool; following Step 1 on a real BRD is Phase B's first checkpoint. Also added: `streamChat` agentSeatId and the "Talking to an agent" screen in the VE guide and workflow 06._

Following CLAUDE.md's Step 1 on a locked fixture AGENT.md with a chart and two agents produces a plan whose tasks include groups, the org template and its import, agent seats, runtime wiring, workflows 05/06 with the chart editor and agent conversation, and Tasks 1–10 hardening; the first-run import is tested.

---

## Major Task 6: Gates run everywhere, on every push

**Goal:** one command runs every gate, CI runs it on every push, and the gates give the same answer on Windows and Linux.
**AGENT.md sections affected:** none
**Status:** 🟢 done — Bitbucket run pending the first push (6.4)
**Estimated commits:** 2 (local gates and Windows fixes; CI)

### Sub-tasks
- 6.1 🟢 `.gitattributes` fixing line endings; the 3 Windows patch-tooling failures (`test_cut_patch_release.py` ×2, `test_patch_runtime.py`) pass.
- 6.2 🟢 `make check` (and `check.bat`): backend tests, ruff, mypy, bandit, `make audit`, audit-agent-md, audit-decisions, frontend `tsc`, eslint, vitest.
- 6.3 🟢 `audit_hardening.py`: resolve `npm.cmd` on Windows (L545) so the npm scan runs instead of passing silently; UTF-8 output without `PYTHONUTF8=1`; a network-scan timeout reports "not run", not a pass; Task 5 reads the environment as well as `.env`.
- 6.4 🟡 `bitbucket-pipelines.yml`: a gate step on every push and PR (Docker service for the testcontainers PostgreSQL suite, Node for the frontend), before the existing HQ sync; the template keeps working in provisioned projects (respect the `cradle-core-only` markers). Coordinate with Kasun, who owns the HQ steps.
- 6.5 🟢 Stale text touched here (A8): `HARDENING-TASKS.md` header names Task 10; `STATIC-ANALYSIS.md` gives Windows `.venv/Scripts` paths.

### Done when
_Checked 2026-10-07: check.bat green on Windows end to end (1528 tests, 0 failures); the npm scan now runs and found 16 findings (5 fixed in range, vitest 5, Tailwind v3 chain accepted to 2026-12-31 — Decision #49); the pipeline is validated by tests but has not run on Bitbucket — nothing is pushed until the team call._

`make check` is green on Windows and Linux with no failures and no silently skipped scans, and a pushed branch shows the gate step green in Bitbucket Pipelines before the HQ sync step.

---

## Major Task 7: Deployment on Docker Compose, and the closing gate

**Goal:** a project can deploy to a Linux server with one compose file and appoint its first administrator inside the running stack.
**AGENT.md sections affected:** none
**Status:** 🟢 done — 7.6 deferred to Phase B
**Estimated commits:** 2 (image and compose; docs and closing gate)

### Sub-tasks
- 7.1 🟢 `backend/Dockerfile`: install from `pyproject.toml` (SDK 1.3.0, psycopg, redis, CEL), copy `agent/` and `scripts/`, fix `.dockerignore`; the image starts and `make authz-grant` runs inside it.
- 7.2 🟢 `docker-compose.yml` for production: external PostgreSQL, Redis for several replicas, HippoDb service or a documented external URL (fix the 503 from L64), a TLS reverse proxy, restart policies, secrets from env files, backend port not exposed directly.
- 7.3 🟢 Startup refuses the default JWT secret in non-dev environments; readiness health check covers the database.
- 7.3b 🟢 `APP_DB_POOL_SIZE` setting (default 10) with sizing guidance — concurrent requests + `SEAT_WORKERS` + jobs — instead of separate pools (Decision #47).
- 7.4 🟢 README: creating a project from Cradle (start from `main` at a release tag), Docker as a prerequisite, deploying, appointing the first administrator; `k8s/README.md` says Kubernetes is not supported yet.
- 7.5 🟢 Tests for the JWT refusal and health check; a smoke build of the image in CI.
- 7.6 ⚪ (deferred to Phase B's first checkpoint, developer decision 2026-10-07: the real-model run happens once, on the pilot with its real models and HippoDb; make check, the Docker stack and the fake-model end-to-end tests are green) Closing gate for the phase: `make check` green, Docker dev reconciliation (`HARDENING-TASKS.md` Task 4) on the stack, a chat round trip and an agent seat acting on an event with a real model.

### Done when
`docker compose up` on a clean Linux host with the documented env files brings the stack up healthy, `docker compose exec backend make authz-grant EMAIL=...` appoints an administrator, the default JWT secret is refused, and the closing gate in 7.6 passes.

---

## Notes / risks

- The SDK API evolves: read the installed `hippodb_agent` source before 3.1, and the known SDK bugs in `SDK-LINKAGE.md`.
- Model ids in `.env.example` (`anthropic/claude-sonnet-5`) may be stale; check against the current list before 2.4 and 3.x.
- Changing the CI file touches Kasun's HQ steps (6.4) and `init.py`/`hq_report.py` neighbours; agree on it at the team call.
- A project upgrading from v2.0.0 gets these through `UPGRADING-CRADLE.md`; each task adds its upgrading note to `CHANGELOG.md` `[Unreleased]`.
- Decision entries in `docs/decisions/DECISIONS.md`: one per task where a rule changes (per-user default, reference runtime, CI gates, production compose).

## Out of scope for this phase

- Phase B (building a real pilot app from Cradle) — starts after this phase, from `main` at the next tag.
- Kubernetes manifests (Compose only, decided 2026-10-06).
- Screens in the template — projects still build their own through workflows 05/06 (Decisions #10, #35).
