# Garage Desk Development Plan — Phase 1

**Source:** AGENT.md, locked at commit `5898697` (2026-10-09).
**Plan written:** 2026-10-09.
**Status legend:** 🔴 todo · 🟡 in progress · 🟢 done · ⚪ deferred

This is a working document. Claude Code keeps it in sync with reality: as
sub-tasks complete, status markers update; as a major task ships, it
flips to 🟢. If scope drifts, the plan is edited explicitly (not
silently bypassed) and the AGENT.md decision log gets a row.

**Commit hashes don't live in this file** — they live in `git log` and
the compact major-task-done status report Claude Code emits per commit
(see CLAUDE.md → Development phase → Status reporting). The plan
tracks *what's left*; the rendered status tracks *what happened*.
Different artifacts, different audiences.

---

## Overview

Two domain majors come first because everything else binds to their capabilities:
**(1) the workshop** (customers, vehicles, bookings, jobs, estimates, parts, stock and
POs, the seed) and **(2) messaging, money and documents** (SMTP email, the SMS stub and
YES replies, invoices to write-offs, supplier bills via the vision tool, payables,
cash-up, statements, PDFs, reports). Then the mandatory chain: **(3) roles and groups**
with tenancy and the email verifier → **(4) the two org charts and the agent seats**,
schedules included → **(5) the agent runtime** on the §7 models → **(6) screens** →
**(7) hardening**. Each step needs the one before: groups grant (1)–(2)'s capabilities,
the chart binds the groups, agents need the chart, screens need all of it.

---

## Major Task 1: The workshop — customers, jobs, estimates, parts

**Goal:** an advisor books a car, checks it in, the job runs through the workshop with a supplementary estimate and its customer approval, and parts come from garage stock or a PO.
**AGENT.md sections affected:** §4, §5, §9
**Status:** 🟢 done
**Estimated commits:** 2 (workshop and parts services; the seed — held for Cradle's F19 fix)

### Sub-tasks
- 1.1 🟢 Tables in the project's own migration sequence, `agent/migrations/project/0001_workshop.sql` (Cradle's F14 fix, `CRADLE-DECISIONS.md` #58), every row carrying `tenant_id` and `garage`: garages, customers, vehicles, bookings, jobs, job lines, estimates (incl. supplementary, approval source), stock items, reservations, purchase orders, suppliers.
- 1.2 🟢 Services in `agent/services/workshop/` and `agent/services/parts/`, each `@requires(..., risk=...)` per AGENT.md §5: `customer:*`, `vehicle:*`, `booking:*`, `job:check_in/draft/assign/record_work/request_parts/complete/close`, `estimate:create/create_supplementary/record_customer_approval/apply_discount`, `stock:read/reserve/receive`, `purchase_order:draft/send` — `send` is `external, preauthorizable=False`; `entity=` on single-record calls; `ledger={"po_value": "amount"}` on `purchase_order:draft` for the LKR 50,000 limit; a business rule refusing extra work without a recorded approval.
- 1.3 🟢 Tools in `agent/toolkits/workshop.py` and `agent/toolkits/parts.py`, one per capability, described in the words staff use; `service_interval` tool.
- 1.4 🟢 `@case_record("job")`, `@case_record("purchase_order")`, `@case_record("vehicle")` for row-filtered resources; `@pile("vehicle:service_due")`.
- 1.5 🟢 Seed (§4, Q11): draft 60–100 illustrative concepts in `agent/seed/` (models, service types, labour operations, part categories, job states, symptoms, documents) and bridges to the tools; **developer reviews before it is loaded**; `agent/seed/anchors.py` for vehicle/customer/job instances.
- 1.6 🟢 `make register-functions`; commit `registry.json` with the code.
- 1.7 🟢 Tests: the lifecycle end to end in one tenant; a garage-scoped principal never sees the other garage's job (404); a second tenant never sees the first; `purchase_order:send` refuses `set_preauthorized`; work cannot start on extra work without an approval.
- 1.8 🟢 AGENT.md citations of Cradle decisions (`DECISIONS.md` #17, #22, #54, #55, #56 in §3, §5, §7, §10) become `CRADLE-DECISIONS.md` #N — citation-only, approved by the developer 2026-10-09; in the first Task 1 commit.

### Done when
A test books a Nissan Colombo car, checks it in, records a supplementary estimate and its approval, reserves stock and drafts a PO, and closes the job; the same calls from a Jaffna seat and from a Mitsubishi principal get 404; pre-authorizing `purchase_order:send` is refused; the seed has been approved by the developer.

---

## Major Task 2: Messaging, money and documents

**Goal:** customers get email through local SMTP and SMS into the stub outbox and can reply YES; invoices, payments, corrections, supplier bills, payables and cash-ups work; PDFs, CSVs and the garage summary exist.
**AGENT.md sections affected:** §5, §9, §11
**Status:** 🟢 done
**Estimated commits:** 3 (messaging; money; documents and reports)

### Sub-tasks
- 2.1 🟢 Outbox tables and services in `agent/services/messaging/`: `customer:email`, `customer:sms`, `customer:notify_ready`, `invoice:send_reminder`, `customer:send_statement` (all `external`); SMTP delivery adapter (`SMTP_HOST`, `SMTP_PORT`=25, `SMTP_FROM` in `.env.example`) sending only after the gate passes; SMS rows stay in the outbox.
- 2.2 🟢 Inbound SMS: `POST /api/sms/inbound` (stub) → `sms:receive`; `classify_customer_reply` tool on `CUSTOMER_REPLY_MODEL` returning yes / no / unclear; a YES is recorded only through `estimate:record_customer_approval` for that customer's open estimate. Tests use the fake LLM client; an injection-style reply is never "yes".
- 2.3 🟢 Money in `agent/services/accounts/`: `invoice:issue` (`irreversible`, immutable once issued), `payment:take`, `credit_note:issue`, `refund:issue`, `debt:write_off`, `payable:pay` (all `irreversible`), `cashup:close`; `@pile("invoice:overdue")`; `@case_record("invoice")`.
- 2.4 🟢 Supplier bills: upload; `read_invoice_document` tool on `INVOICE_VISION_MODEL` (PDF or image → JSON); `supplier_bill:read_document` and `supplier_bill:record` with the reconciliation rule (totals add up, supplier exists, PO matches) else refuse with a reason.
- 2.5 🟢 Documents and reports: `document:render_pdf` (estimate, invoice, statement), `report:export_csv`, `report:garage_summary`; tools `render_pdf`, `export_csv`.
- 2.6 🟢 `make register-functions`; tests: an email reaches a local SMTP stub in tests (aiosmtpd or a fake transport); an SMS never leaves the outbox; an issued invoice cannot be edited; the vision tool's mismatched totals are refused; every hidden column absent for the roles §10 hides it from.

### Done when
In tests: an approved email is delivered over SMTP and an SMS stays in the outbox; an inbound "YES" records approval of the right open estimate while "yes but call me first" does not; an issued invoice refuses edits and a credit note corrects it; a supplier bill PDF fixture becomes a recorded bill only when it reconciles; a garage summary and a statement PDF render.

---

## Major Task 3 (mandatory): Roles and groups

**Goal:** every kind of user in AGENT.md §10 → Roles and groups exists as a group granting exactly its capabilities, in each tenant, and invited staff join only with a verified email.
**AGENT.md sections affected:** §10 → Roles and groups
**Status:** 🟢 done
**Estimated commits:** 1

### Sub-tasks
- 3.1 🟢 Tenancy: the Nissan CEO and Mitsubishi Owner registered and placed with `make authz-grant EMAIL=… TENANT="Nissan"` / `"Mitsubishi"` (README → "Without make" on Windows).
- 3.2 🟢 Email verifier: a verification link emailed through the SMTP adapter (2.1), a token table and `GET /api/verify-email?token=…`, installed with `tenancy.install_email_verifier`; after verifying, the frontend calls `POST /api/me/invitation`. `make audit` Task 11 passes.
- 3.3 🟢 `backend/scripts/groups.py` (idempotent, run per tenant as its administrator through `/api/admin/*`): the ten groups of §10 (`tenant_admins`, `company_managers`, `finance`, `garage_managers`, `advisors`, `foremen`, `mechanics`, `storekeepers`, `vendor_support`, `assistant_owners`) with their capabilities; hidden fields as column restrictions (`customer.phone/email/address`, prices and totals, `part.cost_price`, `supplier.terms`, margins).
- 3.4 🟢 The §10 table matches what exists — group names are the ones the org templates' positions name.
- 3.5 🟢 Tests: for each role, one allowed call, one refused call, each hidden field withheld; an uninvited registration holds nothing; an invited but unverified person does not join; vendor support can read and cannot write.

### Done when
Running the groups script twice per tenant leaves the ten groups once each; a test proves, for every role, one allowed call, one refused call and each hidden field withheld; an invited person joins Nissan only after clicking the emailed link; `make audit` Task 11 passes.

---

## Major Task 4 (mandatory): Organization and agents

**Goal:** both starting charts from AGENT.md §3 are in the database with their groups bound, and each agent seat does its job on its events and schedules within its limits.
**AGENT.md sections affected:** §3 → Organization and agents, §10 → Change policy
**Status:** 🟢 done
**Estimated commits:** 2 (charts and import; agent seats and schedules)

### Sub-tasks
- 4.1 🟢 `backend/agent/org_templates/garagedesk_nissan.json` and `garagedesk_mitsubishi.json` from §3 (Colombo and Jaffna expanded); agent seats with `seat_type: "agent"` and no groups. The test suite validates both files.
- 4.2 🟢 `make org-import EMAIL=<ceo> TEMPLATE=garagedesk_nissan` and `EMAIL=<owner> TEMPLATE=garagedesk_mitsubishi` on a fresh database; principal-scope row restriction `garage = <g>` on each Nissan garage seat.
- 4.3 🟢 Each agent seat (Intake, Customer Comms, Customer Care, Parts ×3, Receivables, ×2 tenants where they exist): delegations, limits with their sentences (PO ≤ LKR 50,000), budget 200/day warn 80%, inbox deadline 24 h, subscriptions to its events and piles with `stuck_after_hours`, pre-authorization of `customer:notify_ready` only — each confirmed by a person.
- 4.4 🟢 Starting schedules (Asia/Colombo): Customer Care daily 09:00, Parts daily 17:00, Receivables 1st of month 08:00.
- 4.5 🟢 Change policy: `org_*` / `org_agent:*` / `org_schedule:*` through the §10 groups; only `tenant_admins` hold `org_agent:preauthorize`; `assistant_owners` lets every person seat except vendor support create and schedule assistants beneath itself.
- 4.5a 🟢 System agent (approved by the developer 2026-10-09; AGENT.md §3/§10 + its decision (next available number) ship in this task's commit): a person seat `nissan_system_admin` "System Administrator" under the CEO, holding `tenant_admins` (Mitsubishi: the Owner); an agent seat "Operations Watch" per company under it — daily 08:00 health check (stuck jobs, waiting part requests, unreceived POs, overdue inbox items, agents near budget, data gaps), read-only delegations plus `org_process:read_bottlenecks`, output only a summary in the administrator's inbox, budget 50 calls/day; marked `layer: system` once Cradle provides it (F21).
- 4.6 🟢 Tests: each agent seat woken by its event calls a delegated capability through the gate; a PO over LKR 50,000 lands in the Storekeeper's inbox; `purchase_order:send` always lands there; a due schedule wakes its seat once; an advisor creates an assistant beneath their seat but cannot give it a capability they lack; an undecided item escalates after 24 h (and stays at the top for Mitsubishi).

### Done when
`make org-import` builds both charts with every group bound; a test shows each agent seat acting on its event, an over-limit PO and every PO send reaching the Storekeeper's inbox, a schedule firing once, and an advisor's assistant refused a capability the advisor lacks.

---

## Major Task 5 (mandatory): Agent runtime

**Goal:** the agents run on the models AGENT.md §7 → Models names.
**AGENT.md sections affected:** §7 → Models
**Status:** 🟢 done
**Estimated commits:** 1

### Sub-tasks
- 5.1 🟢 `backend/.env`: `ANTHROPIC_API_KEY`, `MODEL=anthropic/claude-opus-5-5`, `SEAT_MODEL=anthropic/claude-sonnet-5-5`, `SETUP_ASSISTANT_MODEL=anthropic/claude-opus-5-5`, `APPROVAL_CLASSIFIER_MODEL=anthropic/claude-haiku-4-5-20251001`; project settings `INVOICE_VISION_MODEL`, `CUSTOMER_REPLY_MODEL` in `settings.py` and `.env.example`.
- 5.2 🟢 Keep Cradle's reference runtime (§7 records no replacement).
- 5.3 🟢 `make audit` prints no agent-runtime notes, or only ones §7 explains.
- 5.4 🟢 Smoke with the real model: a person chats with their assistant, which calls one delegated capability; the Parts agent completes its job on a real `job.request_parts.succeeded`; a schedule fires; an inbox item is approved by a message; a real supplier-bill image is read by the vision tool.

### Done when
With the real models, a person's assistant calls a delegated capability, an agent seat completes its job on a real event and on a schedule, an inbox item is approved by a message, and a supplier bill image becomes reconciled JSON.

---

## Major Task 6 (mandatory): Screens

**Goal:** people run the garage, decide their inbox, and set up and talk to their agents in the app, built to the reviewed design (the Design artifact "Garage Desk — application design", Decision 79).
**AGENT.md sections affected:** §5 (new capabilities from the design review), §8 → Interfaces and Frontend design (dark data-dense, as locked), §12 (batch approval moves into Phase 1)
**Status:** 🟢 done
**Estimated commits:** 6

### Sub-tasks
- 6.1 🟢 REST layer: one route file per area over the existing services (`customer_routes`, `job_routes`, `parts_routes`, `messaging_routes`, `accounts_routes`, `payables_routes`, `documents_routes`); route tests over HTTP, including the refusal mapping (Decision 79).
- 6.2 🟢 New capabilities agreed in the design review: time on a job (`job:clock_on`, `job:clock_off`), photos on findings (`estimate:attach_photo`), the cash-up count by note and coin with a reason required for any cash difference, and the "(written with our assistant)" label on agent-drafted customer messages; AGENT.md §5/§8/§12 and Decision 80.
- 6.3 🟢 App shell and access: data-dense dark tokens and fonts, top bar (seat switcher, search, inbox, assistant panel), capability-gated navigation; groups, people, invitations, My access per `05-authz-admin.md`; the `/verify-email` page.
- 6.4 🟢 Virtual employees per `06-virtual-employees.md`: inbox and item (with approving several at once, each at its version), org chart with its editor, my agents, setup by conversation, talking to an agent, the agent seat page, schedules, spend, process map, case view, bottlenecks.
- 6.5 🟢 Operational screens: role homes (advisor, foreman, storekeeper, garage manager, finance, CEO/Owner), job board, job card, mechanic tablet, bookings, customers and vehicles, stock, part requests, POs, supplier bills, invoices and receivables, payments, cash-up, bills to pay, the messages outbox with the tester's "customer replied", reports.
- 6.6 🟢 `make audit` Task 10 passes; the ticked checklist C1–C15 is in `docs/reviews/major-task-6-frontend-checklist.md` (no PR in this project) (`docs/guides/FRONTEND-CONFORMANCE.md`).

### Done when
In the running app the Nissan CEO moves a position; a Colombo advisor checks a vehicle in, sets up an assistant by conversation and schedules it; a Storekeeper approves a PO from the inbox; a mechanic's tablet shows no customer contact or prices; and `make audit` Task 10 passes.

---

## Major Task 7 (mandatory): Post-implementation hardening

**Goal:** the first `make dev` works end to end, and every hardening mandate holds.
**AGENT.md sections affected:** none
**Status:** 🟢 done
**Estimated commits:** 1

### Sub-tasks
- 7.1 🟢 `make audit` clean — Tasks 1–3 and 5–11, including 9 (authorization), 10 (frontend conformance) and 11 (verified invitations); read its agent-runtime notes.
- 7.2 🟢 Task 4 — the Docker dev reconciliation in `docs/protocols/HARDENING-TASKS.md`, by hand (Postgres, Redis, local SMTP catcher reachable).
- 7.3 🟢 HippoDb logging: every `HippoClient` call site per `docs/protocols/LOGGING.md`.
- 7.4 🟢 Smoke test: `make dev`, a chat answers on the first attempt, navigating away mid-stream leaves the UI usable.

### Done when
The chat stream works on first `make dev`, all applicable hardening tasks in `docs/protocols/HARDENING-TASKS.md` are covered by tests, and every HippoDb call site has logging.

---

## Notes / risks

- **Before Major Task 1:** run the full suite green (not run since `4a6881b`; `cradle-cb`
  requires it before the CP3 report) — the developer had deferred it until Cradle's
  `scheduled-work` Tasks 5–6 and the F10–F13 fix land (Q12). Apply those with
  UPGRADING-CRADLE.md when they arrive; Task 6.3 needs Task 5's frontend building blocks.
- **F14 — migration numbering.** Cradle's migrations and a project's share one sequence
  (`agent/migrations/0001`–`0015`); a project `0016` would collide with Cradle's next one
  on upgrade. Phase 1 tables are all new, so they go in baseline `init_schema` DDL
  (allowed by the migrations README). Raised with `cradle-cb` at CP3.
- **Scope is large for 7 majors.** Major Tasks 1, 2 and 6 are 2–3 commits each by area.
  If the developer prefers, Task 2 splits into "messaging" and "money and documents"
  (8 majors).
- **Windows, no `make`:** every `make` target is run as its README "Without make" command.
- **Local services:** Postgres (testcontainer for tests; docker-compose dev stack for
  `make dev`), Redis for the event bus in the dev stack, and the developer's SMTP catcher
  on port 25. HippoDb engine on :7700 is run by the developer.
- **Test time:** the backend suite takes ~15–25 min on this machine (F4); run it per
  major task, not per sub-task, with targeted tests in between.

## Out of scope for this phase

- Batch approval as one inbox item — AGENT.md §12 Phase 2.
- Stock transfers between garages; dashboards beyond the garage summary — §12 Phase 2.
- A real SMS provider, VAT, multiple currencies, customer login, loyalty, other languages — §2 non-goals / §12 Phase 2.
- Direct agent-to-agent asking — AGENT.md §3 (coordination through the record only).
- No mandatory task is dropped.
