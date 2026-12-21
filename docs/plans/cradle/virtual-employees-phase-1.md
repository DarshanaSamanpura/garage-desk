# Cradle Core Development Plan — Virtual employees (phase 1: seats, delegation, inbox, event-driven work)

**Source:** `docs/reference/VIRTUAL-EMPLOYEES.md` §9 and `DECISIONS.md` #17–#25, settled across the 2026-10-01/02 design sessions — **not** `AGENT.md`, which stays `brd_status: pristine` in the template repo. Branch `virtual_employees_phase1`, cut from `virtual_employees`. The previous plan is archived at `docs/plans/authz-frontend-guidance.md`.
**Plan written:** 2026-10-02.
**Status legend:** 🔴 todo · 🟡 in progress · 🟢 done · ⚪ deferred

This file is **not tracked in Cradle Core** (local `.git/info/exclude`) — it is a per-project working document, and this repo ships the template, not a plan. `make hq-sync` reads it from the working tree regardless.

Note for `hq_report.py`'s parser: every `Goal`, `Status` and `- N.N` sub-task line is a single physical line. Wrapping one breaks the line-based parser. Long lines are intentional.

---

## Overview

Six build tasks (plus 2b, chart templates, added 2026-10-03) and hardening, in the order `VIRTUAL-EMPLOYEES.md` §9 suggests, **backend only**: positions as principals and seats (1); agent seats with live delegation and the tool adapter (2); limits as declarative conditions with the transactional ledger (3); the inbox with the risk-class gate and budgets (4); declared subscriptions, the case journal and the seat runtime that makes agents do event-driven work (5); the process map and case view as data (6); hardening (7). The screens — seat selector, chart, seat page, inbox, process map, case view — are a **separate frontend phase** consuming the HTTP surface built here, as authorization was (see Notes / risks; to confirm).

Each task is useful alone, which is why the order holds: positions alone already give human-only projects "authority survives staff changes"; delegation needs seats to delegate from; limits need delegations to attach to; the inbox needs both limits and the risk gate to have something to receive; event-driven work needs agents that can act and somewhere for their exceptions to go; the views need the journal to draw.

**Cradle ships no business domain**, so the model is exercised by a fixture domain under `backend/tests/fixtures/` — a minimal PrimeCare AP (§8: invoice ingest, match, payment-run prepare and release, supplier message) with a scripted agent handler and no real LLM. The template ships the mechanism and the instructions for configuring it, not AP.

**Two stack-wide locks are overturned** by the first commit that builds any of this (`DECISIONS.md` #17): `CLAUDE.md`'s "No agent-network module in Cradle" and the agent-md template's `networked: false`. That text changes in Major Task 1.

---

## Major Task 1: Positions as principals, seats and acting in one seat

**Goal:** an organization's chart can be modelled as positions held by people, groups bind to positions, a caller acts in one named seat at a time, and deployments without a chart behave exactly as today.
**Docs affected:** `docs/reference/AUTHORIZATION.md` §2, §3, §6a; `docs/reference/VIRTUAL-EMPLOYEES.md` §2–§3 status (designed → built); `CLAUDE.md` and `docs/templates/agent-md-template.md` (the two locks, #17); `backend/CLAUDE.md`; `docs/decisions/DECISIONS.md`; `CHANGELOG.md`.
**Status:** 🟢 done
**Estimated commits:** 2 (the migration mechanism alone, then positions on top of it)

### Sub-tasks
- 1.1 🟢 Adopt a migration mechanism (decided 2026-10-03: a minimal in-house runner, not Alembic): numbered `agent/migrations/NNNN_<slug>.sql` files applied in order at startup after the baseline `CREATE TABLE IF NOT EXISTS` DDL, recorded with a checksum in `schema_migrations`, under an advisory lock so concurrent replica startups are safe, refusing to start on an edited applied migration. Ships alone; widening `principals.kind` to admit `'position'` is migration 0001 in the positions commit.
- 1.2 🟢 Add `positions (id = principals.id, title, reports_to, tenant_id, created_by, retired_at)` and `position_holders (position_id, holder_id, since, until)` to `agent/authz/schema.py`; a position principal never has credentials, and `reports_to` cycles are rejected at write.
- 1.3 🟢 Extend `Principal` in `agent/authz/principal.py`: `kind` gains `"position"` for storage only — `__post_init__` refuses to build a *caller* of kind `position` — and the caller gains `seat_id`; `acts_for` becomes the seat when one is set; permission resolution in `agent/authz/decisions.py` reads the seat's groups instead of the holder's.
- 1.4 🟢 Seat selection at the HTTP boundary: a `seat` claim in the JWT, an endpoint to switch seat (`POST /api/me/seat`, with `GET /api/me/seats`) that verifies current holdership, and `get_principal` re-checking holdership per request so a removed holder loses the seat on the next call; a person holding one seat gets it automatically, a person holding none keeps today's own-groups behaviour.
- 1.5 ⚪ Moved to Major Task 2 (2026-10-03, `DECISIONS.md` #27) — it only matters for owning agents. Implicit seat per user for deployments that model no chart (`DECISIONS.md` #19), created lazily alongside `ensure_principal`, so existing projects keep working unchanged and every later agent has a seat to be owned by.
- 1.6 🟢 Service package `agent/services/org_chart/`: create, retire and move a position; appoint and end a holder; bind groups to a position — each `@requires` with a risk class, the reach rule from §6a applied to every one, retire-not-delete. Routes in `agent/routes/org_chart_routes.py`; `make register-functions`.
- 1.7 🟢 Change the two locks' text (`CLAUDE.md` "No agent-network module", agent-md template `networked: false`) with the `DECISIONS.md` entry #17 requires.
- 1.8 🟢 Static-analysis loop, then tests: migration idempotency and replica race; a position cannot call; seat switch to a seat not held is 403; the separation-of-duties case — a person holding preparer and approver seats cannot do both as one identity; groups on a position follow a new holder with no regrant; implicit seat; reach rule on every chart write; a multi-tenant case.

### Done when
A fresh and an existing database both migrate on startup; a person appointed to a position gets that position's groups with no regrant and loses them when their holding ends; a person in two seats acts in exactly one per request; a project with no chart behaves exactly as before (the full existing suite passes untouched); `make test` ≥80% and `make audit` Task 9 pass.

---

## Major Task 2: Agent seats, live delegation and the tool adapter

**Goal:** a person can create an agent seat beneath their own, delegate capabilities to it from their own authority, and the agent's tools call services as an agent principal whose authority is resolved live as `effective(parent seat) ∩ delegated`.
**Docs affected:** `docs/reference/AUTHORIZATION.md` §2 (Buddy system → built), §10; `docs/reference/VIRTUAL-EMPLOYEES.md` §3–§4; `backend/CLAUDE.md` (writing a tool against the adapter); `docs/decisions/DECISIONS.md`; `CHANGELOG.md`.
**Status:** 🟢 done
**Estimated commits:** 1

### Sub-tasks
- 2.0 🟢 The implicit seat per user, moved from 1.5 (agreed 2026-10-03): its authority is its person's own groups; it is created the first time a person holding no seat creates an agent, is never held or acted in, never appears in `/api/me/seats` or on the chart, and owns that person's agent seats — so a deployment without a chart behaves as one Buddy per user.
- 2.0b 🟢 Agreed 2026-10-03: an agent seat is a position (`seat_type = 'agent'`, fixed at creation) held by an agent principal, so the agent can be replaced while the seat, its delegations, memory pointer and record stay; agent seats are leaves under a human seat this phase (resolution written to allow chains later); delegation is by whoever manages the seat — the person acting in its parent seat or above it, or for an implicit seat its person — and only of capabilities in the parent seat's effective set; further narrowing reuses principal-scope restrictions on the agent seat; the fabric is only named here and created on the agent's first run (Task 5).
- 2.1 🟢 Schema: `delegations (seat_id, capability_key, granted_by, created_at, revoked_at)` and the seat's fabric pointer (`positions.fabric_id`, nullable, set for agent seats); agent principals created with `owner_id` = the owning seat — the schema's "owner is a human" assumption documented in `principal.py` is rewritten to "owner is a seat".
- 2.2 🟢 Services in `agent/services/agent_seats/`: create an agent seat (caller must be a human acting in the parent seat — agents cannot create agents, `DECISIONS.md` #19), delegate and revoke a capability (only from the caller's own effective set), retire a seat (holds nothing, receives nothing, record kept).
- 2.3 🟢 Live resolution in `agent/authz/decisions.py`: an agent's permissions are its parent seat's effective permissions intersected with its delegations, recursively up the chain, column and row restrictions carried through; resolved per call, so a parent losing a capability removes it from every agent beneath on the next call — including through the permission cache, whose invalidation trigger cascades from a seat to the agent seats beneath it.
- 2.4 🟢 Reassignment: moving an agent seat returns a preview of exactly which delegations the new parent cannot cover; confirming removes them (not left as dead entries) and records the change of authority.
- 2.5 🟢 The tool adapter: `agent/toolkits/adapter.py` builds an agent `Principal` from the seat's identity — never from model output — and calls the capability behind a tool, translating domain exceptions into tool-error shapes; the tools offered to an agent are those whose capability it holds plus the memory tools and `discover_more_tools` (`DECISIONS.md` #12–#14).
- 2.6 🟢 Static-analysis loop, then tests against the fixture AP domain: delegation narrows only; an agent cannot be given what its parent lacks; parent revocation cascades on the next call; a three-deep chain is the intersection all the way up; an agent cannot create a seat; reassignment preview and pruning; discovery never surfaces an undelegated tool.

### Done when
The fixture AP Accountant seat creates the four §8 agent seats, delegates each its row of the §8 table, and a scripted AP Matching agent can call `invoice:match` through the adapter but is refused `payment_run:prepare`; revoking `invoice:read` from the AP Accountant's group refuses it to every agent seat on the next call.


---

## Major Task 2b: Organization chart templates

**Goal:** a manager starts from a ready-made chart for their domain instead of a blank page: importing a template copies its positions, reporting lines, job descriptions and typical agent seats beneath a position they manage, as ordinary rows they then edit freely.
**Docs affected:** `docs/reference/VIRTUAL-EMPLOYEES.md` (templates); `backend/CLAUDE.md` (adding a template); `docs/decisions/DECISIONS.md`; `CHANGELOG.md`.
**Status:** 🟢 done
**Estimated commits:** 2 (the format, the import service and the PrimeCare template for review; then the other nine)

Added 2026-10-03 at the developer's request, after Major Task 1: "keep templates of org hierarchy from several business domains, at least ten, to let users configure things easily".

### Sub-tasks
- 2b.1 🟢 Template format: one JSON file per domain in `agent/org_templates/` — key, name, version, description, and positions with a local key, title, job description, `reports_to` by local key, `seat_type`, responsibilities in plain language, for human seats suggested group names, for agent seats the work pattern (intake and triage, match and reconcile, chase and coordinate, watch and alert, answering and acting hands-free). No capability keys: Cradle ships no business domain. Validated on load: file name matches key, unique keys, exactly one root, every `reports_to` known, agent seats are leaves under human seats, patterns from the five.
- 2b.2 🟢 Migration 0003: `positions.description` and `positions.template_ref` (`<template>@<version>:<key>`), so an imported position carries its job description and where it came from. Import service in `agent/services/org_chart/templates.py`: `org_template:list`, `org_template:read`, `org_template:import` — the whole template or one branch of it (`branch`), beneath a human seat the caller manages (chart reach) or as the root for a caller outside the chart; all or nothing; a copy, never a live link. Agent seats are opened exactly as `create_agent_seat` opens them (shared helper), and need `org_agent:create` too. Suggested groups come back in the result, not created empty. Routes under `/api/org/templates`.
- 2b.3 🟢 The PrimeCare adult-care template first, for the developer's review of the format and level of detail.
- 2b.4 🟢 After review, the other nine: catering and events, accounting firm, hospital, airport ground operations, warehouse and distribution, retail chain, hotel, manufacturing plant, property management.
- 2b.5 🟢 Static-analysis loop, then tests: every shipped template validates; import creates exactly the template's positions beneath the chosen seat; import outside the caller's reach is refused; a failed import leaves nothing behind; agent seats are created empty of delegations.

### Done when
All ten templates validate in the test suite; importing the PrimeCare template beneath an AP-capable seat produces §8's chart with its four agent seats, ready for delegation; a manager can import only beneath their own seat.

---

## Major Task 3: Limits — conditions on a delegation, and the ledger

**Goal:** a delegation can carry a declarative condition over the call's arguments and the seat's running totals, evaluated by `@requires` before the service runs, failing to a distinct "beyond limits" outcome rather than a refusal.
**Docs affected:** `docs/reference/VIRTUAL-EMPLOYEES.md` §4; `docs/reference/AUTHORIZATION.md` §6; `backend/CLAUDE.md` (declaring a capability's ledger contributions); `docs/decisions/DECISIONS.md` (the expression language chosen); `CHANGELOG.md`.
**Status:** 🟢 done
**Estimated commits:** 1

### Sub-tasks
- 3.1 🟢 Evaluate `cel-python` against the requirements in §4 — sandboxed, side-effect-free, always terminates, validates at write, maintained, licence — with JSON Logic as the fallback; record the choice and why in `DECISIONS.md` before writing the evaluator.
- 3.2 🟢 `agent/authz/conditions.py`: parse and validate on write, evaluate against `args` and the seat's totals, fail closed (unparseable or erroring → beyond limits, never allow); the plain-language sentence a person approved it as, stored with it, for the seat page (rendering CEL into prose automatically was dropped — the owner's own words are clearer and are what they approved).
- 3.3 🟢 The ledger: `seat_ledger (seat_id, metric, period, amount)` written inside the same `@transactional` as the action that adds to it; a capability declares what it contributes (e.g. `ledger={"prepared_total": "total"}` on `@requires`), recorded in `registry.json`.
- 3.4 🟢 Wire evaluation into `@requires` after the permission check and before the service: a `BeyondLimits` domain exception in `agent/services/errors.py`, distinct from `Forbidden`, carrying which condition failed and the proposed call — the inbox (Task 4) turns it into an item.
- 3.5 🟢 Attach and change a condition on a delegation as a recorded change of authority (`delegation:condition` capability); the LLM-drafting path is out of scope for the template beyond accepting a human-approved expression.
- 3.6 🟢 Static-analysis loop, then tests: `args.total <= 25000 && week.prepared_total + args.total <= 50000` allows and denies at the boundaries; concurrent calls cannot both pass a weekly total that only one fits (ledger row locking); a rolled-back action leaves the total unchanged; a malformed condition denies.

### Done when
The fixture AP Payment Preparation seat prepares a 20,000 run and is stopped with `BeyondLimits` at 40,000; two concurrent 30,000 runs against a 50,000 weekly limit let exactly one through; no condition string ever reaches `eval` or generated code.

---

## Major Task 4: The inbox, the risk-class gate and budgets

**Goal:** what an agent may not settle alone — a call beyond its limits, an `irreversible` or `external` call not pre-authorized, a question for its owner, a budget threshold — becomes an inbox item addressed to the owner seat, which a person approves by button or message, bound to the proposal version they saw and executed with their own authority, with unanswered items escalating up the chart.
**Docs affected:** `docs/reference/INBOX.md` (the design, decided 2026-10-04, `DECISIONS.md` #31); `docs/reference/VIRTUAL-EMPLOYEES.md` §4, §6; `docs/reference/AUTHORIZATION.md` §5 (hard deny superseded → built as confirm), §6a; `docs/decisions/DECISIONS.md`; `CHANGELOG.md`.
**Status:** 🟢 done
**Estimated commits:** 4 (INBOX.md §10)

Restructured 2026-10-04 to follow `INBOX.md`, after the developer agreed the design.

### Sub-tasks
- 4.1 🟢 Items and the risk gate: migration (`inbox_items`, `inbox_proposals`, `inbox_messages`, `inbox_executions`, `delegations.preauthorized`, the seat's item deadline); `ConfirmationRequired` for agents on `irreversible`, unclassified and non-pre-authorized `external` capabilities; `org_agent:preauthorize`; the adapter raising items from refusals, deduplicated; `inbox:ask` for agents; list, read and the four decisions by button, executing as the person; HTTP routes.
- 4.2 🟢 Conversations and approval by message: messages with `version_seen`, the classifier seam (off without a model), agent replies and revised proposals (`inbox:reply`), and the adversarial test set — approval text in documents, tool results and model output; a revision racing an approval.
- 4.3 🟢 Deadlines, escalation and vacancies: the job runner (shared with Task 5's sweeps), escalation to the next occupied seat with `SKIP LOCKED`, vacancy resolution when read, and the vacancy announcement item.
- 4.4 🟢 Budgets and facts: `seat_budgets`, `org_agent:set_budget`, the warning and `BudgetExhausted` items, constant ledger amounts, spend roll-up, and `@fact` functions readable as `facts.<name>` in conditions.
- 4.5 🟢 Static-analysis loop and tests in every commit; then the docs: `INBOX.md` and `VIRTUAL-EMPLOYEES.md` marked built, `AUTHORIZATION.md` §5 updated.

### Done when
In the fixture AP domain, a 40,000 run and a payment release both arrive in the AP Accountant's inbox with the exact proposal; approving releases exactly the version they saw, as them; with a scripted classifier, "ok, pay it" typed by the accountant does the same while the same words inside a supplier email or the agent's own output do nothing; an item left past its deadline appears in the Finance Manager's inbox; AP Chasing stops at its budget and says so; a pre-authorized supplier message to a supplier on record goes straight through, and to anyone else becomes an item.

---

## Major Task 5: Event-driven work — declared subscriptions, the case journal and the seat runtime

**Goal:** agent seats do work without being asked: a manager declares which business events a seat works on (optionally filtered), the event wakes the seat, a worker claims the case and runs the agent, which reads the record by id and acts through the gate; sweeps catch what events miss, stuck cases raise inbox items, and every action on a case — and on the cases it relates to — is journalled in the same transaction.
**Docs affected:** `docs/reference/EVENT-DRIVEN-WORK.md` (decided 2026-10-04, `DECISIONS.md` #32); `docs/reference/VIRTUAL-EMPLOYEES.md` §5a, §7; `docs/reference/AUTHORIZATION.md` §7 (the subscription rule); `backend/CLAUDE.md`; `CHANGELOG.md`.
**Status:** 🟢 done
**Estimated commits:** 3 (EVENT-DRIVEN-WORK.md §10)

Restructured 2026-10-04 to follow `EVENT-DRIVEN-WORK.md` after the developer agreed it.

### Sub-tasks
- 5.1 🟢 The journal and who may hear what: `case_journal` (migration), written by `@requires` in the action's transaction for successful non-read calls on a declared entity, with `related={type: param}` declared on the capability and recorded in the registry; the bus's subscription rule widened to read-class capabilities on the same resource, `succeeded` only; tests and `AUTHORIZATION.md` §7.
- 5.2 🟢 Subscriptions and the runtime: `seat_subscriptions` with filters (`org_agent:subscribe` / `unsubscribe`), registration on the bus at startup and on change, the bounded wake-up queue, `SEAT_WORKERS` workers, `work_claims` with leases, the `SeatHandler` seam and a scripted handler, the self-event guard. Done when `VIRTUAL-EMPLOYEES.md` §8's invoice runs through the four fixture seats on events alone.
- 5.3 🟢 Piles, sweeps and stuck states: `@pile`, the sweep job, `stuck` items; the same flow completing when every other event is dropped or delivered twice.
- 5.4 🟢 Static-analysis loop and tests in every commit; docs marked built as each lands.

### Done when
The §8 invoice is filed by AP Intake, matched by AP Matching, chased by AP Chasing when its PO is missing (after the accountant's "yes, chase them"), prepared by AP Payment Preparation and released by the accountant — no seat asking another anything, every step in the case journal (the invoice's history following it into its payment run), large invoices routed by a filter, and the same result when the bus drops or duplicates every other event.

---

## Major Task 6: The process map and case view, as data

**Goal:** the designed flow and one case's history are generated from the system — the process map from declared subscriptions and the events each capability emits, the case view from the journal laid over it — and served authorized per seat.
**Docs affected:** `docs/reference/VIRTUAL-EMPLOYEES.md` §5a; `docs/reference/AUTHORIZATION.md` §6a (endpoint table); `docs/decisions/DECISIONS.md`; `CHANGELOG.md`.
**Status:** 🟢 done
**Estimated commits:** 1

### Sub-tasks
- 6.1 🟢 `agent/services/process/`: build the graph — seats as nodes, `event key` edges from each capability's emitted events to the seats subscribed to them, escalation edges to owner seats — from `seat_subscriptions` and the event catalog; nothing drawn, nothing stored.
- 6.2 🟢 Case view: the map with one case's journal overlaid — steps done, by whom and when, where it is now and for how long, open inbox items and their deadlines, overdue states, refusals and failures — each step linking its journal entry and approval.
- 6.3 🟢 Bottleneck view: cases per step now, per seat.
- 6.4 🟢 Authorization: journal entries returned only as far as the caller's seat may see (levels 1–4 over the journal, like any other data); routes in `agent/routes/process_routes.py`; `make register-functions`.
- 6.5 🟢 Static-analysis loop, then tests: the map for the fixture AP chart matches §5a's diagram; a care-home-scoped seat sees its own invoices' cases and not the rest of AP; a changed subscription changes the map with no other edit.

### Done when
`GET` on the process map for the fixture AP chart returns §5a's flow; the case view for one invoice shows every step from the journal, the open item and its deadline; a row-restricted seat sees only its own cases.

---

## Major Task 7: Post-implementation hardening

**Goal:** the phase passes every automated and manual hardening gate before it is called done.
**Docs affected:** whatever the gates find; `docs/plans/` (archive); `docs/decisions/DECISIONS.md` (phase completion).
**Status:** 🟢 done
**Estimated commits:** 1

### Sub-tasks
- 7.1 🟢 `make audit` (Tasks 1–3 and 9, including 9d's risk floors and 9f's tool coverage over the new adapter) to clean, then the Task 4 Docker dev reconciliation checklist in `docs/protocols/HARDENING-TASKS.md` — the job runner is a new long-lived process to account for in the compose topology.
- 7.2 🟢 Verify HippoDb logging across every module that touches `HippoClient` (seat fabric pointers, correction writes) per `docs/protocols/LOGGING.md`.
- 7.3 🟢 Smoke-test the full stack: `make dev`, chat responds on first attempt, navigate away mid-stream; plus the fixture AP flow driven over HTTP end to end.
- 7.3b 🟢 Audit retention (raised 2026-10-04): `audit_log` gains a row for every capability call, reads included, and grows until rows are deleted — the one store in the phase that grows without a bound. Make the retention period a setting (e.g. `AUDIT_RETENTION_DAYS`), run the deletion as a job on the job runner in bounded batches, and document that the period is each project's decision from its BRD (`AGENT.md` §10). `case_journal` is kept by design.
- 7.4 🟢 Docs pass: every section of `VIRTUAL-EMPLOYEES.md` marked built or still designed, honestly; `AUTHORIZATION.md` §10's "not built" list updated; archive this plan to `docs/plans/virtual-employees-phase-1.md`; phase-completion entry in `DECISIONS.md`.

### As done (2026-10-05)
Audit clean (Task 3 was a docstring false positive; the check now ignores comments and docstrings). Docker dev stack rebuilt and run in per-user mode with the Redis bus: all 11 migrations on a fresh PostgreSQL 17, a 20-step HTTP smoke test, the browser chat answering on the first message, a second replica seeing a grant through the first at once, and three replicas starting together on an empty database (5 rounds) after `db.py` gained its schema lock. Found and fixed: `authz_grant` gave the first administrator no `inbox:*` capability, so no person could ever be granted the inbox. Retention built and seen deleting in the container. Navigating away mid-stream is only lightly exercised: the echo handler answers instantly, so it needs repeating once a project wires a real model. The fixture AP flow runs over HTTP in the route tests (real PostgreSQL), not in the container — it is test-only and the template wires no model.

### Done when
`make audit` exits clean, `make test` is green at ≥80%, the chat stream works on first `make dev`, the fixture AP flow runs over HTTP, and the design doc says exactly what is built.

---

## Notes / risks

- **The migration mechanism (1.1) is the first real decision of the phase**, not a formality. Every task after it adds columns or tables, so whatever is chosen is used six times in this phase. A minimal in-house runner fits the "nothing installed but Python" stance; Alembic is the standard answer but brings SQLAlchemy metadata the codebase does not otherwise use. Needs the developer's call before Task 1 starts.
- **No agent can run headlessly today.** `_make_sdk_handler` in `agent/chat.py` is a stub, and the seat runtime (5.3) needs a handler that runs without a person in a chat. The plan builds the seam and a scripted handler; wiring a real `BaseAgent` per seat (fabric per seat, `manifest_fn` so the conversation log is written, the timeouts in `SDK-LINKAGE.md`) is either a sub-task of 5.3 or each project's job. Recommend: the template ships the seam plus documented reference wiring, not a live LLM in CI.
- **Positions widen every permission query.** Resolution now goes holder → seat → groups, and for agents up a delegation chain. Per-request resolution was a deliberate choice (`AUTHORIZATION.md` §2); measure it in Task 2 against the per-delivery cost work in `DECISIONS.md` #5 before assuming it is fine at event frequency.
- **The ledger is a hot row.** Weekly totals per seat serialize concurrent calls on that seat by design (3.6); acceptable for AP volumes, worth stating in the doc.
- **Message approval (4.4) is the most security-sensitive code in the phase.** It should get its own adversarial test set (approval text in documents, emails, tool results, the model's own output, a revised proposal racing the approval) and a review before Task 4 is marked 🟢.
- **The fixture AP domain will be larger than the authz fixture domain.** Keep it under `backend/tests/fixtures/`, clearly marked as not shipped, so it does not read as Cradle shipping an AP product.

- **Chart management, discussed 2026-10-03, mostly for the frontend phase:** the backend in 1.6 keeps the tree invariants (one root per tenant, no cycles, retire-not-delete, no retiring a position with live positions beneath it) and the reach rule; open points to settle with the FE design — a move preview (agent seats narrow, human seats keep their groups), whether open inbox items stay with the seat they were raised to (recommended), dated `reports_to` history for audit, and whether the chart is maintained in Cradle or synced from a client's HR system (recommended: Cradle in phase 1, HR sync a later project integration through the same services). Dotted-line and matrix reporting are not modelled.

## Out of scope for this phase

- **The frontend** — seat selector, chart, seat page, delegation and limits editor, inbox, item conversation, process map, case view. Proposed as the next phase, consuming this phase's HTTP surface; whether it ships screens or guidance like authz did (`DECISIONS.md` #10) is decided then.
- **Agent-to-agent work** — work items between seats, the seat directory, declared routes and route acceptance, hop and loop limits, per-case budgets (`VIRTUAL-EMPLOYEES.md` §5, `DECISIONS.md` #24).
- **The judgment layer and the CEP engine evaluation** (§4, `DECISIONS.md` #21).
- **Scorecards, trust levels, rewards and penalties** — record now, score later (§7, `DECISIONS.md` #25).
- **Budgets flowing down the chart** (`DECISIONS.md` #25).
- **LLM-drafted conditions** — the template accepts a human-approved expression; the drafting assistant is later.
- **Special agents** and their gating (`AUTHORIZATION.md` §2).
