# Cradle Core Development Plan — Virtual employees, frontend guidance

**Source:** `docs/reference/VIRTUAL-EMPLOYEES.md`, `INBOX.md`, `EVENT-DRIVEN-WORK.md` §9, `AUTHORIZATION.md` §6a (the HTTP surface built in phase 1) and `frontend/CLAUDE.md` — **not** `AGENT.md`, which stays `brd_status: pristine` in the template repo. Branch `virtual_employees_frontend`, cut from `virtual_employees_phase1` (e736102). The previous plan is archived at `docs/plans/virtual-employees-phase-1.md`.
**Plan written:** 2026-10-05.
> **Archived — complete.** All major tasks green as of 2026-10-05, on branch
> `virtual_employees_frontend`. The template ships guidance, building blocks and
> conformance checks, not screens, for both the authorization and the virtual
> employee UIs (`DECISIONS.md` #35–#40).

**Status legend:** 🔴 todo · 🟡 in progress · 🟢 done · ⚪ deferred

This file is **not tracked in Cradle Core** (local `.git/info/exclude`) — it is a per-project working document, and this repo ships the template, not a plan.

Note for `hq_report.py`'s parser: every `Goal`, `Status` and `- N.N` sub-task line is a single physical line. Long lines are intentional.

---

## Overview

**Same pattern as the authz frontend (`DECISIONS.md` #10, #16), decided by the developer 2026-10-05:** Cradle ships **no** screens for seats, the chart, the inbox or the process views. Every project's chart, roles, domain and visual design differ, so a built UI would mostly be deleted. Cradle ships the backend gaps the screens reveal, a thin project-agnostic frontend layer as real code, throwaway clickable prototypes reviewed by the developer, and, from the approved prototypes, instructions a downstream coding agent builds real screens from.

Order: backend gaps first (1, plus 1c for the setup assistant seam, added after the prototype review), since the prototypes and any real UI need them; the thin layer next (2), because without seat handling every multi-seat user hits a 409 on their first request; prototypes and review (3). Then frontend conformance for both UIs (revised 2026-10-05): shared building blocks (4), the `make audit` Task 10 checks that hold projects to them (5), instructions written around both (6); hardening closes the phase (7).

**Invariants every screen and instruction keeps:** the server decides, and the client never re-implements the reach rule. Refusals (403, 409, 422) are shown verbatim. A 404 says only "not found", because not-found and not-permitted look the same on purpose. Steps on records the viewer cannot read show `<resource>:(not visible to you)` and are never hidden or guessed at. A condition or filter is always shown with its plain-language sentence. Approving by button or message binds to the proposal version the person saw.

---

## Major Task 1: Backend gaps the screens need

**Goal:** every form on the planned screens can be filled from the API, without UUIDs typed by hand or error text parsed by the client.
**Docs affected:** `docs/reference/AUTHORIZATION.md` §6a, `docs/reference/EVENT-DRIVEN-WORK.md` §3, `docs/reference/VIRTUAL-EMPLOYEES.md` (chart management), `docs/decisions/DECISIONS.md`, `backend/agent/authz/registry.json`, `CHANGELOG.md`.
**Status:** 🟢 done
**Estimated commits:** 1

Signed off by the developer 2026-10-05, with 1.3 (reuse the directory) and 1.4 (build the move history; items stay with the seat; chart kept in Cradle) as recommended.

### Sub-tasks
- 1.1 🟢 Seat choice is machine-readable: the 409 from `get_principal` (`routes/identity.py`) gains `"code": "seat_required"`, so the client tells it apart from a domain conflict without matching the English text (`SeatRequired` in `routes/identity.py`, mapped in `routes/errors.py`); `ApiError` reading `code` is 2.3's.
- 1.2 🟢 The subscribe form can be filled: `get_agent_seat` adds `subscribable`, the live event keys the seat could hear today (same `hears` check `subscribe` uses), next to `delegable`, plus the declared piles (`known_piles()`) with their descriptions; nothing new is enforced, `subscribe` still checks again.
- 1.3 🟢 Appointing a holder needs a people picker: chart managers are granted `authz_principal:list` and use the existing directory (developer, 2026-10-05); documented, no new endpoint.
- 1.4 🟢 Chart-management decisions deferred to this phase, recorded as Decisions: open inbox items stay with the seat when it moves (verify and test, since items are addressed to seats); dated `reports_to` history for audit as `position_reporting` (migration 0012), written by a trigger so create, move, agent move and template import are all covered; stored for audit, no endpoint or screen, like holder history; the chart is maintained in Cradle in phase 1, with HR sync a later project integration through the same services.
- 1.5 🟢 `make register-functions` if any capability changes; static-analysis loop, then tests: the `code` on the 409 only, `subscribable` matches what `subscribe` accepts and refuses, piles listed, item stays with a moved seat, move history rows.

Full suite: all green except three `test_cut_patch_release.py` / `test_patch_runtime.py` tests that fail identically on the base commit e736102 (Windows line endings in the patch tooling's fixtures — pre-existing, not this phase); coverage 96.5%.

### Done when
A client can tell "choose a seat" from any other 409 by `code`, the seat page response lists exactly the events `subscribe` would accept, a moved seat keeps its open items, `make test` is green at ≥80% and `make audit` Task 9 passes.

---

## Major Task 1c: The setup assistant seam

**Goal:** a project can plug in its own model so managers set up and change agent seats by conversation, while Cradle guarantees that the assistant only ever proposes — validated against what the seat could be given — and the person applies each change through the existing endpoints.
**Docs affected:** `docs/reference/VIRTUAL-EMPLOYEES.md` (agent seats: setting up by conversation), `docs/decisions/DECISIONS.md` (supersedes phase 1's "LLM-drafted conditions are out of scope"), `backend/CLAUDE.md`, `frontend/src/types/org.ts`, `backend/agent/authz/registry.json`, `CHANGELOG.md`.
**Status:** 🟢 done
**Estimated commits:** 1

Added 2026-10-05 after the developer approved the conversational setup in the prototype (Task 3, 3.5c) and chose option A: Cradle ships the seam, each project its model. Numbered 1c so later tasks keep their numbers.

### Sub-tasks
- 1c.1 🟢 `agent/setup_assistant.py`, shaped like `approval_classifier.py`: `install(assistant | None)`; the assistant is a callable taking a `SetupContext` (the seat's title and owner seat, its current settings, `delegable`, `subscribable`, the declared piles, the deadline) and the conversation so far (`[{from: person|assistant, text}]`), and returning a reply: `text`, optional suggested replies, and at most one `proposal`. The template installs none; no keyword fallback (multilingual rule).
- 1c.2 🟢 The proposal shape, one kind per existing capability: `delegate` / `revoke` (capability keys), `limit` (capability, CEL expression and its sentence, or none), `ask_first` (external capability, bool), `subscribe` (event, optional filter with sentence, pile, stuck hours) / `unsubscribe`, `budget` (metric, period, cap or none, warn share), `deadline` (hours).
- 1c.3 🟢 `services/agent_seats/setup.py`: `converse(principal, seat_id, turns)` under `@requires("org_agent:converse", risk="read")` — the same reach check as reading the seat; builds the context from `get_agent_seat`; calls the assistant; validates the proposal (keys within `delegable` or delegated, events in the catalogue, expressions through `validate_condition` / `validate_filter` with a sentence required, metrics snake_case, periods, hours in range) and replaces an invalid one with a plain message, so nothing unchecked reaches the client; a failing assistant answers with a plain message, never a proposal. Stateless: the client sends the turns each time; nothing is stored or applied server-side.
- 1c.4 🟢 Routes: `GET /api/org/setup-assistant` → `{installed}`; `POST /api/org/agents/{id}/conversation` → the reply, 409 with `code: "assistant_not_installed"` when none is installed. `make register-functions`; CHANGELOG notes re-running `make authz-grant`.
- 1c.5 🟢 Static-analysis loop, then tests with a scripted fixture assistant: a valid proposal passes; a capability the seat above lacks, an unknown event, a malformed or sentence-less condition, and an out-of-range deadline are each dropped with a message; reach (another manager's seat is 403/404); not installed is 409; a raising assistant yields a message; nothing changes in the database during a conversation. Frontend: `SetupReply` / `Proposal` types in `types/org.ts`.

Built 2026-10-05: 25 tests with a scripted assistant; events are also checked against the live catalogue (a fictitious event passed the could-hear test alone). Backend suite green except the three pre-existing patch-tooling tests; coverage 96.2%; `make audit` clean.

### Done when
With the fixture assistant installed, `POST /api/org/agents/{id}/conversation` returns a validated proposal that the existing endpoints apply unchanged; every invalid proposal is replaced by a message; with none installed, the endpoint says so with a code the client can branch on; `make test` green, `make audit` Task 9 passes.

---

## Major Task 2: The thin shared frontend layer — seats and response types

**Goal:** a downstream page works for a person holding several seats without each project reinventing seat choice, and every phase-1 response has one shared TypeScript shape.
**Docs affected:** `frontend/CLAUDE.md`, `docs/reference/AUTHORIZATION.md` §6a, `CHANGELOG.md`.
**Status:** 🟢 done
**Estimated commits:** 1

### Sub-tasks
- 2.1 🟢 `api.mySeats()` / `api.chooseSeat(seatId)` in `frontend/src/lib/api.ts`; choosing replaces the token in the auth store (`store/auth.ts`), which re-keys entitlements and every token-keyed query.
- 2.2 🟢 `frontend/src/lib/seats.ts`: `useSeats()` and `useChooseSeat()` (invalidates all queries on success, since everything visible may change with the seat).
- 2.3 🟢 `SeatGate` component (wired in `App.tsx` inside `RequireAuth`) with a plain `SeatChooser`: when the user holds several seats and none is chosen, the chooser renders in place of the page, never a redirect; a request failing `seat_required` mid-session re-reads the seats; one seat or none passes straight through, as do single-fabric deployments. `ApiError` reads `code`.
- 2.4 🟢 `frontend/src/types/org.ts`, `inbox.ts`, `process.ts`: response shapes for the phase-1 endpoints, typed from a scripted run of every endpoint on the fixture AP flow plus the services for empty arrays, not guessed. No page-level API wrappers beyond seats; the guide shows the pattern.
- 2.4b 🟢 Backend fixes found while typing: `GET /api/inbox/{id}` returned `raised_by_seat` as an id while the list gave the title — both now give the title plus `raised_by_seat_id`; `GET /api/inbox` could not list every state over HTTP — `?state=all`.
- 2.5 🟢 `tsc` → eslint, then tests: chooser shown on `seat_required`, choosing swaps the token and refetches, single seat passes through, other 409s still surface verbatim.

Frontend 188 tests green; backend suite green except the three pre-existing patch-tooling tests (see Task 1), coverage 96.4%.

### Done when
A user holding two seats signs in, sees the chooser instead of a 409, picks one and the page loads as that seat; switching seats refetches entitlements; `npm test` green.

---

## Major Task 3: Prototypes (throwaway, for review)

**Goal:** the developer can click through reference designs for every virtual-employee screen and approve or change them.
**Docs affected:** none — prototypes are private artifacts, not repo files, until approved.
**Status:** 🟢 done — approved 2026-10-05 (v5): https://claude.ai/artifact/3brShHRqGQc9JhA65pUW6W
**Estimated commits:** 0

### Sub-tasks
- 3.1 🟢 Seat selector and seat switcher; the org chart with positions, holders (human and agent seats), retired toggle, and template import (preview, then import under a chosen position).
- 3.2 🟢 Agent seat page: delegations from `delegable`, condition with its sentence, pre-authorization, budgets, item deadline, subscriptions with filters and piles, move with the preview (agent seats narrow, human seats keep their groups), retire; refusals shown verbatim.
- 3.3 🟢 Inbox list (open, decided, escalated, by kind) and an item as a conversation: proposal versions, approve, correct, reject, and the "you are approving version N" binding when the agent revises.
- 3.4 🟢 Spend view: per seat and period against budgets.
- 3.5 🟢 Process map (seats, event edges, delegation edges labelled with the condition sentence), case view (journal, related cases, items, refusals, steps not visible to you), bottlenecks (piles and stuck cases).
- 3.5b 🟢 Review changes (developer, 2026-10-05): the org chart redrawn as a real top-down chart (d3-org-chart: cards, vacancies, expand/collapse, search, zoom) with a side panel and a list view; the process map redrawn as swimlanes per accountable person, left to right (dagre), with path highlighting; a robot icon marks agents everywhere.
- 3.5c 🟢 Set up and change agents by conversation (developer, 2026-10-05): after naming a new agent, and from "Change with the assistant" on an existing one, a setup chat turns plain words into proposed settings (capabilities, ask-first, limits, what wakes it, budget, deadline), each confirmed as a card; a final list (new: summary; change: before → after) is applied only on the person's click, through the same capabilities. **Option A chosen:** Cradle ships the setup-assistant seam (proposals limited to delegable / subscribable / piles / limit-as-sentence-plus-expression, always confirmed) and the guide; each project plugs in its own model; a scripted stand-in keeps it testable. Supersedes the phase-1 "LLM-drafted conditions are out of scope" line — record as a Decision in Task 4, and decide whether the seam's backend contract is a Task 1c.
- 3.6 🟢 Developer review; any backend gap found becomes Task 1b/1c, numbered so later tasks keep theirs.

### Done when
The developer has approved each prototype screen.

---

## Frontend conformance — how Cradle makes sure projects build the screens right

Added 2026-10-05 at the developer's request, for **both** the authorization screens and the virtual employee screens, which follow the same pattern: Cradle ships no screens, each project builds its own from its BRD. Four layers, each catching what the one before cannot:

| Layer | What it guarantees | Where |
|---|---|---|
| 1. Server | Safety: nothing unauthorised runs or leaks, whatever the UI does | Built: `@requires`, reach, the gate, version binding, row filters, proposal checks; `make audit` Task 9 |
| 2. Building blocks | The right way is the easy way: the rules live in shared, tested code a screen uses instead of rewriting | Major Task 4 |
| 3. Conformance audit | A screen that bypasses the building blocks fails the build | Major Task 5: `make audit` Task 10 |
| 4. Checklist | What code cannot check (a vacancy is visibly marked, a dialog stays open on refusal, a11y) is ticked off per screen in the PR | Major Task 6 |

Every rule gets one ID (`F1`…) used in the guides, the audit's failure messages and the checklist, so a failure names the rule and the guide paragraph that explains it.

---

## Major Task 4: Shared building blocks for both UIs

**Goal:** every rule a screen must keep — refusals verbatim, 404 says only "not found", access writes refresh entitlements, approve the version on screen, proposals applied through the endpoints, rules shown as their sentence, hidden records shown as hidden — lives in one tested component or hook that both the authorization and the virtual employee screens use.
**Docs affected:** `frontend/CLAUDE.md`, `docs/guides/AUTHZ-FRONTEND.md` §1 and §5, `frontend/.claude/workflows/05-authz-admin.md` (Step 4 becomes "use `Refusal`"), `CHANGELOG.md`.
**Status:** 🟢 done
**Estimated commits:** 2 (requests and errors; the virtual employee hooks)

### Sub-tasks
- 4.1 🟢 `apiRequest<T>(path, init, token)` exported from `lib/api.ts` — the one request function page `api.ts` files call, so every failure is an `ApiError` (today `request` is private and the `frontend/CLAUDE.md` example uses raw `fetch` and a generic `Error`, which loses `detail` and `code`). Fix the example.
- 4.2 🟢 `components/Refusal.tsx` — renders any request error: 403/409/422 `detail` verbatim; a plain "not permitted" names the missing capability; 404 only "Not found."; a non-`ApiError` a fixed "could not reach the server"; never `seat_required` (the gate owns it). Replaces each project writing its own (authz workflow Step 4).
- 4.3 🟢 `lib/access.ts` — `useAccessMutation(fn, { invalidate })`: a mutation that always invalidates `ENTITLEMENTS_KEY` too, for every write that can change someone's access (groups, grants, members, restrictions, holders, delegations).
- 4.4 🟢 `lib/inbox.ts` — `useInbox(state)` (polls), `useDecideItem()` whose approve and correct cannot be called without the version on screen, `useSendMessage()` that always sends `version_seen`; inbox keys invalidated after each.
- 4.5 🟢 `lib/setup.ts` — `useSetupAssistant()` (installed?), `useConverse(seatId)`, and `applyProposals(seatId, proposals)` mapping each proposal kind to its endpoint in a safe order (delegate before subscribe, unsubscribe before revoke), stopping at the first refusal and reporting what was applied.
- 4.6 🟢 `components/RuleText.tsx` (a limit or filter: the approved sentence, the expression only behind a disclosure) and `components/CaseRef.tsx` (a case link, or for `<resource>:(not visible to you)` plain muted text, never a link).
- 4.7 🟢 `tsc` → eslint, then tests for each, `jest-axe` on the two components.

### Done when
A screen can be written using only these for requests, errors, access writes, inbox decisions, setup proposals, rules and case references; each rule they carry has a test; `npm test` green.

---

## Major Task 5: `make audit` Task 10 — frontend conformance

**Goal:** a project whose screens bypass the building blocks fails `make audit`, with a message naming the rule, the file and line, and the guide paragraph.
**Docs affected:** `docs/protocols/HARDENING-TASKS.md` (Task 10), `backend/scripts/audit_frontend.py` (new; `audit_hardening.py` calls it), `docs/decisions/DECISIONS.md`, `CHANGELOG.md`.
**Status:** 🟢 done
**Estimated commits:** 1

Static checks over `frontend/src`, comments ignored. They catch mistakes, not malice — the server already handles malice. A line can opt out with `// conformance-ignore F<n>: <reason>`; every opt-out is listed in the audit's output, so it is visible in review rather than silent.

### Sub-tasks
- 5.1 🟢 Always on: **F1** no `fetch(` to `/api/` outside `lib/` (use `apiRequest`); **F2** no branching on error wording — `.detail`/`.message` compared with `===`, `includes`, `startsWith`, `match` (use `status` and `code`); **F3** an error's `.detail` rendered only inside `Refusal`.
- 5.2 🟢 When any screen uses `/api/admin` or `types/authz`: **F4** entitlements read only through `useCan`/`RequireCapability` — no `.capabilities.includes/some/every` elsewhere (no client reach rule, no role checks); **F5** routes under the guarded prefixes are wrapped in `RequireCapability`; **F6** access writes go through `useAccessMutation`.
- 5.3 🟢 When any screen uses `/api/org`, `/api/inbox`, `/api/process` or their types: **F7** signed-in routes sit inside `SeatGate`; **F8** inbox `/decision` and `/messages` only through `lib/inbox.ts`; **F9** setup proposals applied only through `applyProposals` (no switch on proposal kinds elsewhere); **F10** a `condition` or `filter` rendered only through `RuleText`; **F11** case links only through `CaseRef`.
- 5.4 🟢 Guarded route prefixes default to `/admin`, `/org`, `/agents`, `/inbox`, `/process`; a project changes them in `frontend/conformance.json` (read by the audit, documented).
- 5.5 🟢 Tests with good and bad fixture snippets for every rule, the opt-out, and the activation (a project with neither UI runs only F1–F3); Cradle's own `frontend/src` passes.

Built 2026-10-05: 27 tests; a false positive found by them (F10 flagged `expression={limit.condition}` passed into `RuleText`) fixed by ignoring prop values. Cradle's own frontend passes.

### Done when
Each rule fails on its bad fixture and passes on its good one, with the rule ID and guide paragraph in the message; `make audit` passes on Cradle; an opt-out appears in the output.

---

## Major Task 6: Instructions for coding agents — both UIs

**Goal:** a coding agent in a downstream project can build either UI from its BRD using the building blocks, knows which rules are checked where, and ticks off the rest in its PR.
**Docs affected:** `docs/guides/FRONTEND-CONFORMANCE.md` (new, shared), `docs/guides/VIRTUAL-EMPLOYEES-FRONTEND.md` (new), `docs/guides/virtual-employees-frontend/reference-prototype.html` (the approved v5), `docs/guides/AUTHZ-FRONTEND.md`, `frontend/.claude/workflows/05-authz-admin.md`, `frontend/.claude/workflows/06-virtual-employees.md` (new), `frontend/.claude/workflows/03-pr-prep.md`, `frontend/CLAUDE.md`, `docs/reference/VIRTUAL-EMPLOYEES.md`, `docs/decisions/DECISIONS.md`.
**Status:** 🟢 done
**Estimated commits:** 2 (the shared conformance guide and the authz updates; the virtual employee guide and workflow)

### Sub-tasks
- 6.1 🟢 `FRONTEND-CONFORMANCE.md`: every rule F1–F11 and the checklist items, each with where it is enforced (server, building block, audit, checklist), why, and how to fix a failure. Both guides link to it instead of repeating it.
- 6.2 🟢 `AUTHZ-FRONTEND.md` and workflow 05 updated to the building blocks (`apiRequest`, `Refusal`, `useAccessMutation`) and the rule IDs; the existing rules keep their meaning.
- 6.3 🟢 `VIRTUAL-EMPLOYEES-FRONTEND.md`: BRD → screens, each screen's endpoints and capabilities, the approved prototype as reference (chart as a top-down org chart, process as swimlanes, setup and change by conversation with a fallback to the seat page when no assistant is installed, the robot marking agents), and the phase-1 lessons (row filters OR across groups, message approval only from the person's own message, and so on).
- 6.4 🟢 Workflow 06, mirroring 05; `03-pr-prep.md` requires the conformance checklist for any PR touching these screens; pointers from `frontend/CLAUDE.md`.
- 6.5 🟢 Decision recording the four-layer approach; the template ships guidance, building blocks and checks, not screens (both UIs).
- 6.6 🟢 Validation: a fresh agent plans each UI for a sample BRD from `frontend/CLAUDE.md` alone; findings fixed.
- 6.7 🟢 Validation findings fixed (two fresh agents, a property-management BRD for virtual employees and a law-firm BRD for authorization, 2026-10-05; DECISIONS.md #39): backend gaps the guides led to a dead end on — `vacant`/`items_go_to` on the chart, `addressed_to` on inbox items, `event_descriptions` on the seat page, positions in the directory by title and as group members; access changes kept in full in the audit (restriction create/lift, group delete); `make authz-grant` warns when the person holds a seat; `usePinnedProposal`, `<ProposalCard>`, `CaseRef linked`; type fixes; audit rules — F9 narrowed (it failed correct map and inbox code), F4 always on, F5–F7 for either UI and per guarded route with layout and wrapper guards; guides corrected (seats and admin groups, per-resource restrictions, the administrator holding what they grant, "Close", "Apply", stale CLAUDE.md entries); prototype corrected (vacancy routing, labels) and republished as v6.

### Done when
A fresh agent reading only `frontend/CLAUDE.md` can plan both UIs for a sample BRD without asking how, and names which rules the audit will check.

---

## Major Task 7: Post-implementation hardening

**Goal:** the phase passes every gate, and the conformance audit is shown to work on real screens.
**Docs affected:** `CHANGELOG.md`, `docs/decisions/DECISIONS.md`.
**Status:** 🟢 done
**Estimated commits:** 1

### Sub-tasks
- 7.1 🟢 `make audit` clean; Docker dev reconciliation per `docs/protocols/HARDENING-TASKS.md`; HippoDb logging pass, N/A unless something here touches `HippoClient`.
- 7.2 🟢 Acceptance on real code: in a throwaway branch, build one inbox screen and one admin screen by following the guides; `make audit` Task 10 passes; then break one rule at a time and see each fail. Nothing from this is committed.
- 7.3 🟢 Smoke test on the dev stack in per-user mode: a two-seat user gets the chooser, picks a seat, entitlements change; chat streams on the first attempt and navigating mid-stream does not freeze the UI.

- 7.4 🟢 Results (2026-10-05). `make audit` passes, Task 10 included, on Cradle's own frontend; backend suite green except the three pre-existing patch-tooling tests (Windows line endings in their fixtures, failing identically on e736102), coverage 96.3%; frontend 228 tests, tsc and eslint clean. Docker reconciliation needed no change: no new package, service, port or variable since phase 1; migration 0012 applied itself on the running dev stack. Smoke on the dev stack (per-user, `EVENT_BUS=redis`), API: authz-grant in the container, a person appointed to two seats gets 409 `seat_required`, chooses, gets a token for that seat; vacancy routing, positions in the directory, setup assistant status and its 409 `assistant_not_installed`, the inbox as the seat, chat streaming on the first request (0.01 s). Browser (headless Edge through the DevTools protocol, the real Vite app): the chooser replaces the page, choosing re-issues the token and shows the page, chat answers on the first attempt. Mid-stream navigation is not meaningful with the instant echo handler, as in the authz phase.

- 7.5 🟢 Acceptance (7.2), 2026-10-05: a fresh agent built an inbox (list and item, pinned proposal, decisions, conversation) and admin groups (list and detail, grants, members) in a throwaway worktree from the guides alone — tsc, eslint and 230 tests green, Task 10 clean — then broke each rule F1–F11 one at a time: every one caught with its own ID and no other. Its findings fixed: `useHeldCapabilities` (the authz guide asked to mark what an administrator does not hold, which F4 forbade), `useActingSeatId`, `<AgentIcon>`; false positives on a project's own words removed (`{patient.condition}`, `/legal/cases/`, `/api/chat/messages`, `{order.detail}`, `toast.message`) and false negatives caught (`{error.message}`, `${base}/api`, `switch (err.detail)`, chained `.toLowerCase().includes`, `navigate('/process/cases/…')`); what a line-by-line audit still cannot see listed in FRONTEND-CONFORMANCE.md §5. Worktree and branch removed.

### Done when
`make audit` and `make test` are clean, the acceptance build passes and fails as expected, and the smoke test passes.

---

## Out of scope

- Shipping virtual-employee screens in the template — guidance and a reference prototype only.
- Agent-to-agent work, the judgment layer, scorecards, budgets flowing down the chart, LLM-drafted conditions, special agents — as in the phase-1 plan.
- HR-system sync of the chart — a later project integration through the same services.
- Dotted-line and matrix reporting.
- Live push for the inbox (SSE/websocket) — polling with TanStack Query's `refetchInterval` until a project needs more.
