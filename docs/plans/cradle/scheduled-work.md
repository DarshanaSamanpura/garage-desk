# Cradle Core Development Plan — Scheduled work (and capabilities that always ask)

**Source:** the Phase B pilot's findings F9 (scheduled work) and F8 (pre-authorization per capability), 2026-10-08, and the developer's decisions of that day — **not** `AGENT.md`, which stays `brd_status: pristine` in the template repo. Branch `scheduled-work`, cut from `readiness/phase-b-fixes` (6ba419d).
**Plan written:** 2026-10-08.
> **Archived — complete.** All major tasks green as of 2026-10-09 on branch
> `scheduled-work` (from `readiness/phase-b-fixes` at 6ba419d), ending at 816847f; nothing pushed.
> Task 4 was first deferred as application scope, then rebuilt as core platform tools by the
> developer's decision. Tasks 5b–5d were added for the pilot's CP2/CP3 findings (F10–F17).
> Decisions #54–#59 (`docs/decisions/CRADLE-DECISIONS.md`).
**Status legend:** 🔴 todo · 🟡 in progress · 🟢 done · ⚪ deferred

This file is **not tracked in Cradle Core** (local `.git/info/exclude`) — it is a per-project working document, and this repo ships the template, not a plan.

Note for `hq_report.py`'s parser: every `Goal`, `Status` and `- N.N` sub-task line is a single physical line. Long lines are intentional.

---

## Overview

**The aim:** a person can ask for work to happen at a time or on a recurrence ("every Monday 08:00, email me how Colombo did last week"; "on the 1st, send statements to every customer with an open balance"; "remind me at 16:00 to call about job 2231"), and an agent seat does it then, with the authority it has at that moment. And a capability can declare that it must always ask a person, whatever a manager pre-authorizes.

**Decisions taken by the developer, 2026-10-08:** scheduled work is a Cradle Core feature, and **scheduling is an ability every agent inherits** — no delegation needed; Cradle sends **one inbox item per external or irreversible call** a scheduled run makes — batch approval is application scope, and the project overrides it in its own code if it wants one item per run; pre-authorization gains a per-capability `preauthorizable=False` declaration.

**The model (for sign-off):**
- A **schedule** belongs to an **agent seat**: the person's own agent or an agent seat they manage. Only agents run; a person's own seat never runs anything. "Remind me" is the agent posting an inbox item to its person when it fires.
- A schedule is a recurrence (RFC 5545 `RRULE`, e.g. `FREQ=WEEKLY;BYDAY=MO;BYHOUR=8;BYMINUTE=0`) or a one-off time, in an IANA time zone (`Asia/Colombo`), plus an **instruction** in the person's words. RRULE is a standard that models write reliably; parsed with `python-dateutil`, already installed and pinned directly by this plan.
- **Firing is a wake-up, not an event.** A job on the existing job runner takes due schedules (`FOR UPDATE SKIP LOCKED`, so replicas never fire one twice), advances `next_run_at`, and queues a `Wake` on the seat runtime — the same queue, claims, workers and handler as event-driven work (#24, #32). The case is `org_schedule:<id>`, so a run still going blocks the next occurrence of the same schedule instead of overlapping it. Runs missed while the system was down fire **once**, not once per missed occurrence.
- **Authority at run time.** The run acts as the seat's agent, through the gate, with the delegations, conditions, budget and pre-authorizations the seat has *then* — a schedule grants nothing. A retired seat or a seat with no holder does not fire; its schedules stop.
- **Who may schedule:** `org_schedule:create` / `list` / `update` / `delete` (`risk="write"`/`"read"`, tenant-scoped like everything). A person schedules their own agents and agent seats beneath them (the existing "managed seat" rule), through their groups. **Schedule management is agents' work: every agent holds all four implicitly for its own seat** — added to `AGENT_ALWAYS` beside `inbox:ask` (developer, 2026-10-08) — so "ask your assistant" works for any agent with nothing delegated. Guards, since nobody approves an agent's schedule up front: its own seat only; a minimum interval (`SCHEDULE_MIN_INTERVAL_MINUTES`, default 15); at most `SCHEDULE_MAX_PER_SEAT` live schedules per seat (default 25); every run under the seat's budget and run-time authority; and every schedule visible to, changeable and deletable by the agent's person or manager. Deleting stops it for good; the row is kept, marked deleted, so the journal and audit trail still explain past runs.
- **Agents schedule in chat out of the box** (developer, 2026-10-08): platform tools like `ask_owner`, the seat always the agent's own, with an off switch (`AGENT_SCHEDULING`). A `schedule` kind in a project's setup assistant, and batch approval, stay application scope.

**Order:** F8 first (small, independent, and the scheduled runs of Task 3 meet pre-authorization); schedules as data and capabilities (2) before firing them (3); the chat tools (4) once both exist; building blocks and docs (5); the full gate and handover to the pilot (6).

---

## Major Task 1: Capabilities that always ask a person (F8)

**Goal:** a capability can declare `preauthorizable=False`, and no manager can pre-authorize it for an agent, so it always reaches the inbox when an agent calls it.
**AGENT.md sections affected:** template only — none (a declaration; `AUTHORIZATION.md` §5 and `INBOX.md` document it)
**Status:** 🟢 done
**Estimated commits:** 1

### Sub-tasks
- 1.1 🟢 `agent/authz/capabilities.py`: `@requires(..., preauthorizable: bool = True)`, allowed only where pre-authorization could apply (`risk="external"`), recorded on the declaration.
- 1.2 🟢 `scripts/register_functions.py` + `registry.json`: the flag is read from the source as a literal and stored; `GET /api/admin/capabilities/{key}` shows it.
- 1.3 🟢 `services/agent_seats/limits.py:set_preauthorized` refuses a non-pre-authorizable capability with the reason; the setup assistant's proposal check drops a `preauthorize` proposal for one.
- 1.4 🟢 Tests (declaration, registry, refusal by endpoint and by proposal); docs (`AUTHORIZATION.md` §5, `INBOX.md`, `backend/CLAUDE.md` registering a capability).

### Done when
Pre-authorizing a capability declared `preauthorizable=False` is refused with its reason by the endpoint and never offered by the setup assistant, and the admin capability detail shows the flag.

---

## Major Task 2: Schedules as data and capabilities

**Goal:** people, for the agent seats they manage, and every agent, for its own seat, can create, list, update and delete schedules, validated and tenant-scoped, through endpoints.
**AGENT.md sections affected:** template only — §3 → Organization and agents gains "schedules" in each agent seat's block; §10 → Change policy asks who may schedule
**Status:** 🟢 done
**Estimated commits:** 1

### Sub-tasks
- 2.1 🟢 Migration `0015_schedules.sql`: `schedules` (seat, tenant, instruction, `rrule` or one-off `at`, time zone, `next_run_at`, `last_run_at`, created by, deleted at/by) with an index on due schedules.
- 2.2 🟢 `agent/seats/recurrence.py`: parse and validate an RRULE or a one-off time in a time zone; the next occurrence after a moment; the minimum interval; a plain-language sentence for the person ("every Monday at 08:00, Asia/Colombo").
- 2.3 🟢 `services/org_schedules/` (package): `create_schedule`, `list_schedules`, `update_schedule`, `delete_schedule` — `@requires("org_schedule:…", risk="write"/"read")`, `@transactional`; a person for agent seats they manage, an agent for its own seat only; the four keys join `AGENT_ALWAYS` (`agent/authz/decisions.py`), so every agent holds them; registry regenerated; `authz-grant` gives people `org_schedule:*` with `org_*`.
- 2.4 🟢 `routes/schedule_routes.py`: `POST/GET /api/org/agents/{seat_id}/schedules`, `PATCH` / `DELETE /api/org/agents/{seat_id}/schedules/{id}`; `SCHEDULE_MIN_INTERVAL_MINUTES`, `SCHEDULE_MAX_PER_SEAT` and `SCHEDULE_DEFAULT_TIMEZONE` in `settings.py` and `.env.example`; `python-dateutil` pinned in `pyproject.toml`.
- 2.5 🟢 Tests: create/list/update/delete by a person; by any agent for itself with nothing delegated; an agent refused for another seat; another tenant (404); a bad rule, too frequent, a past one-off time, over the per-seat cap; a person changes and deletes what their agent scheduled; a deleted schedule never fires and stays in the history.

### Done when
A person creates "every Monday 08:00 Asia/Colombo" for their agent and sees it listed with its next run in their time zone; the same request for a seat they do not manage, or in another tenant, is refused; any agent schedules for itself with nothing delegated, and for no other seat.

---

## Major Task 3: Firing schedules — a scheduled run is an agent's work

**Goal:** a due schedule wakes its seat's agent once, at the right time, through the seat runtime, and the reference seat handler gives the agent the instruction.
**AGENT.md sections affected:** template only — §7 → Models notes that scheduled runs use `SEAT_MODEL`
**Status:** 🟢 done
**Estimated commits:** 1

### Sub-tasks
- 3.1 🟢 `agent/seats/schedules.py`: `fire_due(runtime)` on the job runner — due, live schedules of seats with a current holder, `FOR UPDATE SKIP LOCKED`, `next_run_at` advanced (missed occurrences collapse to one run), one-off schedules finished after firing, a `Wake` queued with case `org_schedule:<id>` and its own correlation id; registered in `server.py`'s jobs.
- 3.2 🟢 Reference seat handler (`agent/runtime/seat_handler.py`, `prompts.py`): a schedule wake-up's turn carries the schedule's instruction and when it was due (read by the runtime, like the seat profile — not by the model), and tells the agent that every external or irreversible action still asks.
- 3.3 🟢 A scheduled run is recorded where people look: `last_run_at` (when the run was due), its own correlation id on every call it makes and so in the audit trail; the case journal for `org_schedule:<id>` holds the schedule's creation and changes (firing is not a capability call, so it writes no journal entry of its own).
- 3.4 🟢 Tests: fires once across two runners racing; a run in progress blocks the next occurrence; a missed week fires once; a deleted schedule or a retired seat never fires; an updated rule moves the next run; an external call from a scheduled run becomes one inbox item per call; the run acts with today's delegations, not those at creation.

### Done when
In the test suite a weekly schedule fires exactly once per occurrence across two runners, its agent receives the instruction, and an external call it makes lands in its person's inbox as one item per call.

---

## Major Task 4: Agents schedule their own work in chat — platform tools, with an off switch

**Goal:** every agent can schedule, list, change and delete its own schedules in chat out of the box, the way it can ask its owner — and a product that does not want that turns it off.
**AGENT.md sections affected:** template only — §7 → Models (or Architecture) records `AGENT_SCHEDULING`
**Status:** 🟢 done
**Estimated commits:** 1

### Sub-tasks
- 4.1 🟢 Tools may present the model simpler parameters than their capability takes: `CustomTool` gains `parameters` (the JSON schema the model sees) and `arguments` (model arguments + the agent's principal → the capability's arguments); the adapter applies it before the gate, `GatedTool` sends `parameters` when given. The handler stays the `@requires` service function, so audit Task 9f still holds.
- 4.2 🟢 `agent/toolkits/schedules.py`: platform tools `schedule_my_work`, `list_my_schedules`, `change_my_schedule`, `delete_my_schedule` over the `org_schedule:*` services; the seat is always the agent's own (from its principal), never a parameter; unknown arguments refused; offered with `ask_owner` to every agent that holds the capabilities.
- 4.3 🟢 The switch: `AGENT_SCHEDULING` (default true). Off removes the four keys from what every agent inherits (`agent/authz/decisions.py`), so the tools are not offered; a manager can still delegate scheduling to a particular agent. People's endpoints are unaffected.
- 4.4 🟢 Reference prompts: an agent with the tools restates a schedule in plain words with its time zone and the next runs the tool reports, schedules only its own work, and lists before changing or deleting.
- 4.5 🟢 Tests: the tools' schemas carry no seat; a chat agent (fake model) creates, lists, changes and deletes its own schedule; a model naming a seat or an unknown field is refused; with the switch off the tools are not offered and the services refuse the agent; still offered when delegated explicitly; audit Task 9f passes on the platform tools.
- 4.6 🟢 Still application scope (decided 2026-10-08), documented in Task 5: batch approval of a scheduled run's calls, and a `schedule` kind in a project's own setup assistant.

### Done when
With the fake model, "remind me at 16:00 to call about job 2231" in chat creates a one-off schedule for the agent's own seat and the reply repeats its time; with `AGENT_SCHEDULING=false` no agent is offered the tools unless delegated.

---

## Major Task 5: Building blocks and documentation

**Goal:** a project can show and manage schedules on its screens and knows how scheduled work behaves.
**AGENT.md sections affected:** template only — §3 → Organization and agents, §10 → Change policy (from Task 2), recorded in the template
**Status:** 🟢 done
**Estimated commits:** 1

### Sub-tasks
- 5.1 🟢 Frontend: `types/org.ts` schedule types and `lib/schedules.ts` (list/create/update/delete through `apiRequest`); tests.
- 5.2 🟢 `docs/reference/EVENT-DRIVEN-WORK.md` new section "Scheduled work", including the agents' scheduling tools and their switch, and what is application scope: a `schedule` kind in the project's own setup assistant, and batching a scheduled run's approvals into one inbox item; `VIRTUAL-EMPLOYEES.md`, `AGENT-RUNTIME.md`, `VIRTUAL-EMPLOYEES-FRONTEND.md` (where schedules show: the agent's page); `BRD-AUTHORIZATION-QUESTIONS.md` asks which work is time-triggered and who may schedule it; the interview's agent-seat block names schedules.
- 5.3 🟢 Plan template: Organization and agents task sets up each agent's schedules from §3.
- 5.4 🟢 Decision entries (#54 F8, #55 scheduled work); CHANGELOG `[Unreleased]` with upgrading notes.

### Done when
A project developer reading the docs can say who may schedule what, when a run happens, with what authority, how its external actions are approved and how to batch them; the frontend building blocks list, create, update and delete schedules.

---

## Major Task 5b: The pilot's CP2 findings (F10–F13)

**Goal:** the next project's interview and template need no reminder for what the pilot met at CP2.
**AGENT.md sections affected:** template only — §1 Identity, §3 → Organization and agents
**Status:** 🟢 done
**Estimated commits:** 1

### Sub-tasks
- 5b.1 🟢 F10 (developer, 2026-10-09): `CLAUDE.md`, `AUTHORIZATION.md` §11 and `VIRTUAL-EMPLOYEES.md` state both halves — the project's tables, through services, are the **primary** source of business records; business data **may** also go into an agent's fabric where it helps that agent, a per-agent balance recorded in AGENT.md §6, not a hard gate. §11 keeps the caveat as guidance: what is remembered is not filtered or revoked by the authorization framework, so §6 says what each agent may remember and who can talk to it. Template §6 asks for that balance.
- 5b.2 🟢 F11: template §1 Identity is the product's (its name is `AGENT_NAME`, the fabric prefix); each agent's identity is its seat (§3); interview wording to match.
- 5b.3 🟢 F12: `AGENT_NAME` validated in `settings.py` and `init.py` (no spaces, or slugged), and slugged where it builds fabric names; tests.
- 5b.4 🟢 F13: the interview and §3 → Organization and agents propose a personal assistant for each person who chats, in a charted organisation too (chat without a seat cannot act; only agents run schedules).

### Done when
`make check` green; a read-through of the interview shows it proposing personal assistants and a product-level §1; an `AGENT_NAME` with a space can no longer reach a fabric name.

---

## Major Task 5c: The pilot's CP3 findings (F14–F16)

**Goal:** a project with a locked BRD runs `make test` green, and its schema changes never collide with Cradle's.
**AGENT.md sections affected:** none
**Status:** 🟢 done
**Estimated commits:** 1

### Sub-tasks
- 5c.1 🟢 F15: `tests/test_audit_tenancy.py` reads only the template, never the repo's AGENT.md.
- 5c.2 🟢 F16: the init wizard tests copy `docs/templates/agent-md-template.md` (always pristine) and point `AGENT_MD` at the copy; none reads or writes the repo's AGENT.md.
- 5c.3 🟢 F14: `agent/migrate.py` applies a second sequence, `agent/migrations/project/NNNN_<slug>.sql`, after Cradle's, recorded in `schema_migrations` as `project:NNNN` with the same refusals; README and `backend/CLAUDE.md` say Cradle's folder is Cradle's, a project's changes go in `project/`; tests.
- 5c.4 🟢 Guard: a test that fails if any test under `backend/tests/` reads the repo's AGENT.md without pointing it elsewhere — or, simpler, the suite runs green with a locked AGENT.md (a fixture copy) in a temp checkout.

### Done when
`check.bat` green; the suite passes with the repo's AGENT.md replaced by a locked one; a project migration `project/0001_x.sql` and a Cradle `0016_x.sql` both apply, in that order of folders, on a fresh and an existing database.

---

## Major Task 5d: Cradle's decisions in their own file (F17)

**Goal:** a Cradle upgrade never collides with a project's decision numbers.
**AGENT.md sections affected:** template §13 pointer
**Status:** 🟢 done
**Estimated commits:** 1

### Sub-tasks
- 5d.1 🟢 `docs/decisions/CRADLE-DECISIONS.md` holds Cradle's decisions (#2–#57, renumbering none); `docs/decisions/DECISIONS.md` becomes the project's log, pristine in Cradle Core (header + the wizard's row 1).
- 5d.2 🟢 Every reference to a Cradle decision becomes `CRADLE-DECISIONS.md #N`; references to the project's log (CLAUDE.md's BRD workflow, §13, the wizard, hq_report, audits) stay `DECISIONS.md`.
- 5d.3 🟢 `audit_decisions` checks both files; `fix_decisions` takes the file to repair (project's by default); `cut_patch_release` treats `CRADLE-DECISIONS.md` as Cradle's.
- 5d.4 🟢 CLAUDE.md, the template's §13 and `UPGRADING-CRADLE.md` say which log is whose; CHANGELOG upgrading note (copy the Cradle file; old Cradle rows in a project's log stay as history or go — never renumber).
- 5d.5 🟢 Tests: both files audited; a project row #57 and Cradle's #57 coexist.

### Done when
`check.bat` green; Cradle Core's `DECISIONS.md` is pristine; no Cradle decision is cited as `DECISIONS.md #N`.

---

## Major Task 6: Close — the full gate and the pilot

**Goal:** everything green on Windows, the plan archived, and the pilot told how to apply it.
**AGENT.md sections affected:** none
**Status:** 🟢 done
**Estimated commits:** 1

### Sub-tasks
- 6.1 🟢 `check.bat` green (lint, types, security, AGENT.md, decisions, frontend, backend suite ≥ 80%, audit).
- 6.2 🟢 Plan archived as `docs/plans/scheduled-work.md`; memory handover updated.
- 6.3 🟢 Message to the pilot: commits, the CHANGELOG entry, the upgrade path.

### Done when
`check.bat` passes every gate on `scheduled-work`, and the pilot has the commit hashes and upgrade steps.

---

## Out of scope

- Batch approval of a scheduled run's calls (application scope, decided 2026-10-08) — documented in 4.3, not built.
- Sending email or any other outside channel: a project's own `external` capability (the pilot's SMTP).
- Schedules for human seats: only agents run.
- A calendar screen: the building blocks list a seat's schedules; a project builds its own screen.
