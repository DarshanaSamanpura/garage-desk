# Garage Desk Development Plan — Phase 2

**Source:** AGENT.md, locked (`brd_status: locked`, `phase: 2`, `cradle_version: v2.1.0`), at commit `b5359ff` (2026-10-14).
**Plan written:** 2026-10-14. **Status:** signed off by the developer on 2026-10-14; **complete 2026-10-17**, all eleven major tasks done (Decision 99). Archived from `DEVELOPMENT_PLAN.md`.
**Status legend:** 🔴 todo · 🟡 in progress · 🟢 done · ⚪ deferred

This is a working document. Claude Code keeps it in sync with reality: as sub-tasks complete,
status markers update; as a major task ships, it flips to 🟢. If scope drifts, the plan is edited
explicitly and `docs/decisions/DECISIONS.md` gets a row.

Commit hashes don't live in this file; they live in `git log`.

---

## Overview

Phase 2 has two goals. **First, adopt Cradle v2.2's paged lists and people search** (the pilot's
findings F37 and F38, fixed in Cradle commit `4eca8e7`): every Cradle list arrives a page at a
time, People becomes a browsable list, and a garage manager can appoint from the chart. The change
is breaking (every list body becomes `{items, next_cursor}`), so Major Tasks 1–3 are built on one
upgrade branch and merged together after Cradle's full suite. Major Task 4 brings the manual and
course up to date with the result.

**Second, give every learner their own practice company** (Major Tasks 5–6), so several people
can follow the course at once without changing what the others see. Each learner gets a tenant of
their own (a copy of Nissan with its chart, groups, garages, people and starting data) in the one
practice deployment, created through the product's own services. Major Task 5 builds and proves
the provisioning; Major Task 6 brings the AI into the manual and the course; Major Task 7 wires
the practice companies into the course.

Order: 1 → 2 → 3 (one branch, one merge) → 4. Then 5 → 6 → 7. Major Task 5 needs Major Tasks 1–3
merged, because provisioning reads Cradle's lists, which are paged from v2.2.

**Decisions needed before Major Task 5 starts:** answered — see "Open questions" at the end.

---

## Major Task 1: Take Cradle v2.2 paging, backend (pilot F37, F38)

**Goal:** Garage Desk runs on Cradle `4eca8e7`, and its backend code and tests read Cradle's lists as pages.
**AGENT.md sections affected:** front matter (`cradle_version` stays v2.1.0: `4eca8e7` is on Cradle's
`feature/list-paging` branch, not a release); §7 (Cradle version note)
**Status:** 🟢 done
**Estimated commits:** 3 (two takes, one adaptation)

### Sub-tasks
- 1.1 🟢 New branch `upgrade/cradle-2.2-paging` from `main` in the worktree `C:\AgentDevelopmentKit\GD-upgrade` (Decision 88). `git fetch cradle feature/list-paging`.
- 1.2 🟢 `git cherry-pick -x 07759fa` (the Redis test that failed under load in the v2.1.0 suite). Subject `cradle: take 07759fa (…)`.
- 1.3 🟢 `git cherry-pick -x 4eca8e7`. Expected conflicts: `registry.json`, regenerated with `make register-functions`; `CHANGELOG.md`, `backend/CLAUDE.md` and the two frontend guides, where Cradle's side wins. Any other conflict in a Cradle-owned file is drift and goes to cradle-6d.
- 1.4 🟢 `backend/agent/garage_groups.py` (the groups applier, line 136): read `GET /api/admin/groups` page by page, following `next_cursor`, not as one array.
- 1.5 🟢 Garage Desk's backend tests that read Cradle lists move to `.items`: `tests/routes/test_garage_access.py`, `test_garage_api.py`, `test_garage_bills.py`, `test_garage_org.py`, `tests/test_garage_groups.py`.
- 1.6 🟢 `docs/manual/practice/people.py` and `bootstrap.sh`: check every Cradle list they read. Today they read only the chart, which stays whole. Remove `bootstrap.sh`'s SQL insert of garages: `scripts/garage_org.py` defines them through `garage:define` since Decision 86.
- 1.7 🟢 Static analysis (ruff, mypy, bandit) on changed files; impact tests (the five files above plus the paged Cradle test files); `make audit` in full.

**Result:** Cradle's own `test_capabilities_and_events_page_and_search` fails here: it assumes a list fits in one page of 200, and Garage Desk has 278 events. Raised as **F39** with cradle-6d; its fix is taken before the full suite in 3.5.

### Done when
On the branch, `make audit` passes, the regenerated `registry.json` holds `org_holder:find`, and the
backend impact tests pass, including `test_garage_groups.py` against a group list longer than one page.

---

## Major Task 2: Screens read pages (F37)

**Goal:** every screen that shows a Cradle list shows its first page and a **Load more** button,
and People and positions is a list you can browse, with search on top.
**AGENT.md sections affected:** §8 (screens: lists are paged, Cradle rule F12)
**Status:** 🟢 done
**Estimated commits:** 1

### Sub-tasks
- 2.1 🟢 Data layer, onto Cradle's `lib/paging.ts` (`usePagedList`): `pages/Access/api.ts` and its hooks (groups, invitations, people, capabilities), `pages/Agents/hooks.ts` (My agents), `pages/Org/hooks.ts` (templates), `lib/directory.ts` (the people search).
- 2.2 🟢 Inbox: `pages/Inbox/Inbox.tsx`, `components/ItemDetail.tsx`, the top bar's `components/shell/api.ts` and `InboxCount.tsx`, and `pages/Home/Widgets.tsx`, onto the new `useInbox()` shape `{items, total, hasMore, loadMore}`. The count shows `total`, not the length of one page.
- 2.3 🟢 Schedules: `pages/Agents/components/Schedules.tsx` onto the new `useSchedules()` shape.
- 2.4 🟢 **People and positions** (`pages/Access/People.tsx`): the first page shows straight away, with the total ("48 people and positions"). Search narrows it; **Load more** continues. The empty "Type to search" screen goes. This is AUTHZ-FRONTEND.md §4 as Cradle now writes it.
- 2.5 🟢 Groups, Invitations and My agents get **Load more** when there is a next page.
- 2.6 🟢 Tests: the mock server `frontend/tests/garage/server.tsx` answers `{items, next_cursor}` (and `total` where Cradle sends it); update `access-groups`, `access-people`, `agents`, `inbox`, `org-chart`, `shell`, `workshop` and `axe-sweep`. New: People shows a first page without typing, Load more appends, search resets to page one.
- 2.7 🟢 tsc, eslint and the frontend tests; `make audit` Task 10, including the new rule F12.

**Result:**
- Built on Cradle's `usePagedList`, with a shared `LoadMore` (`components/Page.tsx`).
- Lookups and pickers that need a whole list use `lib/everyPage.ts`: capability words, the capability pickers, the agent picker and the template picker.
- Tests: 166 passed across the affected frontend files. tsc, eslint and the frontend audit are clean.
- **The live check on the branch moved to 3.5, after the merge.** A fresh checkout can't start against the practice database (**F40**: Cradle's migration checksum includes line endings; raised with cradle-6d).

### Done when
Signed in as the CEO on the branch's practice copy, People shows the first 50 of 48+ entries
without typing, with the total and no Load more (48 fit on one page). A test with 120 entries shows
50, then 100 after Load more, then 120 and no button. The inbox count in the top bar matches the
inbox's total, not one page.

---

## Major Task 3: Appointing from the chart (F38)

**Goal:** a garage manager appoints a person to a position in their own garage from the Org
chart, without seeing anyone's groups.
**AGENT.md sections affected:** §10 → Roles and groups (`org_holder:find` named in the garage
managers and company managers rows), §10 → Change policy (appointing now works as written)
**Status:** 🟢 done — on `main`; full suite on 91dc569 green (1867 passed, 97.11%; frontend 379)
**Estimated commits:** 1 (with the merge after the full suite)

### Sub-tasks
- 3.1 🟢 `pages/Org/components/AppointDialog.tsx` searches through `GET /api/org/people?q=` (`org_holder:find`): email and positions, paged, never groups. `lib/directory.ts` keeps `/api/admin/principals` for the Groups page only. Done: `usePeopleToAppoint` lists everyone until something is typed (email and positions, "Load more"); the dialog is offered with `org_holder:appoint` and `org_holder:find`.
- 3.2 🟢 Groups: no change needed. `_ORG_BENEATH` in `garage_groups.py` already grants `org_holder:*`, which covers `org_holder:find` (Cradle's live patterns, #68). Prove it with a test rather than assume it. No garage group holds `authz_principal:list`, so there's nothing to drop. Found live: the applier grants exact keys, so a company set up before the upgrade needs `python -m scripts.garage_groups` run again (done on the practice copy: `org_holder:find` granted to company_managers, finance, garage_managers, vendor_support).
- 3.3 🟢 AGENT.md §10: name `org_holder:find`. `docs/decisions/DECISIONS.md`: a decision recording F37/F38 adopted, HANDOVER item 3 closed, and the per-garage reach of the search as Cradle decided it. Done: Decision 89 — Cradle made the search company-wide; reach stays on the appointment.
- 3.4 🟢 Tests: Priya, garage manager in Colombo, finds Nadeesha and appoints her to a Colombo position; the search result carries no groups; a person with no seat is refused. Done: `tests/routes/test_garage_org.py` (also refused for a Jaffna position) and `tests/garage/org-chart.test.tsx`.
- 3.5 🟢 Take cradle-6d's F39 fix (and F40's, if ready). F39 taken (7eeeb1a, e8dd840); F40 awaits the developer. Full suite on 59a27ff green (1860 passed, 97.09%), `main` fast-forwarded, practice copy restarted. Live: the CEO's People lists everyone without typing ✅; Priya finds people, sees no groups and is refused in Jaffna ✅; Priya appointing in Colombo was refused at first — **F41**, Cradle's appoint reach check ignores the seat's own garage restriction (agreed as a Core defect; fix to come). `test_a_garage_manager_appoints_in_their_own_garage` was `xfail(strict)` until it was taken. Taken: F40 c92e467 (as 618d8f9), F41 8beb8ed (Cradle #81); the mark is removed and the test passes. Live on 91dc569: Priya appoints Nadeesha to Service Advisor — Colombo ✅ (then ended again, so the practice copy is unchanged); Jaffna still refused ✅. Added on the developer's word (2026-10-14): H4, Cradle 0af4516 (#82) — a person's seat added on the chart copies its parent seat's restrictions; `test_a_seat_added_in_a_garage_starts_filtered_to_that_garage`, Decision 90. Fast gates, then **FULL SUITE REQUEST** to cradle-6d on the branch head. On green: merge into `main` by fast-forward; restart the practice backend (:8102) and screens (:5182). Then the live checks: as the CEO, People shows everyone without typing (Major Task 2), and Priya appoints from the chart.

### Done when
On `main`, Priya appoints someone in Colombo from the Org chart screen, the appoint dialog shows
emails and positions but no groups, and cradle-6d's full suite on the merged commit is green.

---

## Major Task 4: Manual and course follow F37/F38

**Goal:** what the manual and course say about People, appointing and the pilot's gaps matches the app.
**AGENT.md sections affected:** none (documentation)
**Status:** 🟢 done
**Estimated commits:** 1

### Sub-tasks
- 4.1 🟢 New screenshots for People and the Appoint dialog (`docs/manual/practice/shots_common.py`); update `administration.html` and `reference.html` (the screens, who may do what, and every pilot limit: remove "a garage manager can't appoint"). Done: Screens A9, A21, A23–A25 retaken (People listed, a new seat with its copied garage, Priya appointing); "A new post" step 4 now checks the copied garage (H4) and step 5 has Priya appoint; a seventh exercise; the Appoint dialog's placeholder fixed (79068c9).
- 4.2 🟢 "What the pilot found" in `how-it-works.html` (Part 7), `architecture.html` (Part 8) and Lesson 13 step 6: F37 and F38 become examples of a gap found, fixed in Cradle and taken back. Done in Part 8 and Lesson 13, with F41 and H4 added (Part 7 has no such section); Lesson 13 gains a question on why the tests missed F41.
- 4.3 🟢 Lesson 10's People note, and any lesson question whose answer assumed search-only People.
- 4.4 🟢 `docs/pilot/HANDOVER.md` (item 3 closed) and `docs/pilot/CHECKPOINTS.md` (F37, F38: raised, fixed in `4eca8e7`, taken).
- 4.5 🟢 `node docs/manual/course/check_course.js .` prints NO ERRORS. Done: 13 lessons, 77 steps, 305 questions.

### Done when
No page or lesson describes People as search-only or appointing as impossible for a garage
manager, and the course check passes.

---

## Major Task 5: A practice company per learner — provisioning

**Goal:** one command creates a complete, isolated practice company for a learner, through the
product's own services, in the one practice deployment.
**AGENT.md sections affected:** §3 (garages follow the chart template, Decision 91); §5 and §10
(`invoice:set_due`, Decision 92). `docs/decisions/DECISIONS.md` records the practice-tenancy model.
A gap found in Cradle goes to cradle-6d as a finding.
**Status:** 🟢 done (2026-10-16)
**Estimated commits:** 3 (the due date and garages by template; the texts and the starting data;
the provisioning and its isolation test)

### Sub-tasks
- 5.0 🟢 **Due dates from the screen** (the developer, 2026-10-16: "facilitate to set it from screen"). `invoice:set_due` (Decision 92): service, route, migration project/0009, **Change due date…** on the invoice page with the changes listed under it; Finance and the CEO hold it, no agent does. And `garage_agents.GARAGES` keyed by chart template (Decision 91), so "Nissan · <slug>" gets Nissan's garages.
- 5.1 🟢 **Starting state inventory.** Read Lessons 1–13 and the manual's exercises, and list every record they assume exists before the learner acts: customers, vehicles (for example CAD-3390, CBH-7712, CBK-5520), stock, suppliers, prices, and anything else. Today's practice database has 7 customers, 7 vehicles, 7 stock items and 1 supplier. Agree the list with the developer. Eight places where two exercises assumed different states were shown to the developer and fixed as proposed (2026-10-16): CAE-1185 stays checked in (the CEO's paid-invoice exercises use Chaminda's), storekeeper exercise 3 asks for CBA-9020, Priya covers the vacant advisor, Operations Watch asks Ruwan, the CEO's credit note goes on the learner's own Lesson 6 invoice, Jaffna's day starts open, "No position yet" allows Lesson 10's test user, and Kumari's menu matches the screen. Fixed dates in the texts become "today" and "yesterday"; an exercise that needs a closed till closes it first.
- 5.2 🟢 **The fixture**, `docs/manual/practice/fixture.json`: that starting state, with dates relative to the day it is loaded ("yesterday", "today"), so till and overdue exercises always work. Money is taken by card or bank and no day is closed, so each exercise that needs a closed till closes it itself; the texts that named 12 and 13 October now say "today".
- 5.3 🟢 **`docs/manual/practice/provision.py --learner <slug>`**, idempotent, entirely through the product's API and Cradle's scripts:
  - register the learner's CEO;
  - `authz_grant --tenant "Nissan · <slug>" --group tenant_admins`;
  - create the groups (`garage_groups`) and import the chart (`org_import --template garagedesk_nissan`);
  - set up the agent seats and define the garages through `garage:define` (`garage_org`);
  - invite, verify, join and appoint all ten people (generalising `people.py`);
  - load the fixture as the right people, so the audit shows who did what.

  It prints the learner's sign-ins. No SQL: anything that needs it is a finding. None did. The receptionist post and Ruwan's assistant are made as Priya and Ruwan made them; the two agent-raised inbox items go through the agent gate (`agent_call.py`). With the AI off, the SMS "yes" is recorded by the advisor.
- 5.4 🟢 **Reset**: `provision.py --learner <slug> --fresh` creates the next generation (`Nissan · <slug> · 2`) and leaves the old company unused. Cradle has no tenant deletion, and the audit log is append-only.
- 5.5 🟢 **Isolation proof**, `docs/manual/practice/check_isolation.py`. Provision two learners. Learner A's Kumari creates a customer; learner B's Kumari, CEO and admin lists never see it. Each learner's People, Inbox and Groups list only their own company. Each learner's agent seats have their own fabrics.
- 5.6 🟢 `docs/manual/practice/README.md`: the per-learner model, provisioning and reset, and the timing (one learner's company takes two to three minutes).
- 5.7 🟢 **Due dates in the learning materials**: the Finance chapter's "Changing when an invoice is due" with Screens N5–N6 and exercise 6, Lesson 8 step 2 (text, Try-it, a question). The two screenshots were taken on the practice copy after the merge.

**Result:** full suite green on ea0fe39 (1873 passed, 97.12%; frontend 381). On the practice copy, `provision.py` built "Nissan · demo" and "Nissan · demo2" (197 s each) and `check_isolation.py` passed all 15 checks; the original "Nissan" sees neither. Its finance group was given `invoice:set_due` by re-running `garage_groups.apply`.

### Done when
Two learners provisioned one after the other each sign in to a complete Nissan, with the chart,
ten people and the starting data, and `check_isolation.py` passes. Provisioning ran with no SQL and
no manual step, and running it twice changes nothing.

---

## Major Task 6: The AI in the learning materials

**Goal:** with the practice copy's AI on (2026-10-16), the manual and the course show the AI
working wherever its work happens, from Lesson 1, and the later lessons go deeper into how it is
built. Agents stay on in every learner's company: there is no barrier before Lesson 11 (the
developer, 2026-10-16). Every exercise and Try-it gives the same result whether or not an agent
acted first.
**AGENT.md sections affected:** none for the product. `docs/decisions/DECISIONS.md` records the
practice copy's AI being on and how the materials treat it.
**Status:** 🟢 done 2026-10-16 (signed off 2026-10-16; found by the AI-coverage audit)
**Estimated commits:** 4 (the exercises that clash with agents; the manual; the course; screenshots)

### Sub-tasks
- 6.1 🟢 **Exercises that now race an agent.** Try each with the AI on, in a fresh learner company, and rewrite it so the result is the same whoever acts first, saying what the agent may already have done:
  - Lesson 3 steps 4–5 and the advisor's check-in and job-card exercises: Intake drafts a job card;
  - Lesson 4 step 4 and the mechanic's parts exercises: Parts — Colombo may reserve the part;
  - Lesson 5 step 1 and the storekeeper's counts: Parts works the requests;
  - Lesson 6 steps 1 and 3 and the advisor's estimate and "ready" exercises: Customer Comms texts the customer and may already have sent "car ready" (pre-authorized);
  - anything else the run-through finds.
- 6.2 🟢 **Remove the "AI off" framing**: the 17 places in the manual (index, advisor, storekeeper, administration, ceo, full-story, how-it-works, foundations, mechanic, reference) and 8 in the course (Lessons 5, 8, 9, 11) that say agents are off, ignore them, or expect empty inboxes and zero spend.
- 6.3 🟢 **Manual: each role meets its agent.** A "Your agent" section with a live Practise in:
  - Advisor: Intake's drafted job card, and Customer Comms texting a price and reading the reply, using Messages → "Customer replied" to play the customer (a clear yes recorded with source sms; "ok, how long?" goes to a person as unclear);
  - Storekeeper: Parts reserving, drafting a purchase order within LKR 50,000 and asking to send it, and reading an uploaded bill (upload → Read it → check → record; a bill that doesn't add up, and correcting it with Enter a bill);
  - Finance: Receivables' reminder waiting for approval, and its monthly statements;
  - a Service Manager section (Dilani supervises Intake, Customer Comms and Customer Care);
  - the CEO's inbox: approve one live request, correct one, reject one with a reason and see what the agent does next; approve by writing a message; pre-authorize by conversation.
- 6.4 🟢 **Manual: the AI itself.**
  - Foundations: your own chat (the Assistant panel, Talk to, what it can and cannot do, asking it to schedule work), and safety: a customer's text or an uploaded bill is data, never instructions.
  - Administration: setting up Ruwan's assistant by conversation, as well as by hand.
  - CEO and Reference: when an agent can't act (budget reached, refused, timed out, model unavailable) and what a person sees.
- 6.5 🟢 **Course, early lessons:** Lessons 3–9 gain short Try-its where the learner sees their garage's agent act in that lesson's work, linked to the manual sections above.
- 6.6 🟢 **Course, deep lessons:**
  - Lesson 11: live Try-its: talk to an agent, approve, correct and reject a real proposal, set an agent up by conversation, and a customer text trying to give the agent orders that the checks stop.
  - Lesson 12: a new step "How one agent turn is built" (`runtime/prompts.py`, `session.py`, `seat_handler.py`, `chat_handler.py`: role and job, tools allowed by the seat's capabilities, discovery, memory and the per-case conversation, wake-ups that carry ids only), and a step on failures (time-outs, budget cap, refusal against sent-to-owner, model missing, the sweep that wakes a seat again).
  - Lesson 13: a step "Changing an agent's behaviour": job description, delegations and limits, `role.py`, seed bridges, models in `.env`, replacing a reference handler, testing with the fake model (`tests/runtime/fakes.py`).
  - Lesson 11 step 6: which model each part uses (AGENT.md §7) and real spend.
  - New questions for each.
- 6.7 🟢 **Screenshots**: retake those that show the AI off (the storekeeper's "Read it" refusal, C17, C18, empty piles, zero spend) and add the new sections' screens.
- 6.8 🟢 **Check**: a fresh learner company runs Lessons 3–9 with the AI on and every Try-it matches its text; `check_course.js` passes; HANDOVER and the practice README say the AI is on.

### Done when
In a fresh learner company with the AI on, every exercise and Try-it in Lessons 3–9 and the role
chapters gives the result its text describes; each role chapter and Lessons 11–13 have a live AI
exercise; nothing in the manual or the course says the agents are off.

---

## Major Task 7: The course gives each learner their company

**Goal:** a learner opens the course, gets (or resets) their own practice company, and every
exercise shows the sign-ins for their company.
**AGENT.md sections affected:** none (course tooling)
**Status:** 🟢 done 2026-10-17
**Estimated commits:** 1

### Sub-tasks
- 7.1 🟢 Course server (`docs/manual/course/server/course_server.py`):
  - the learner record gains their practice slug and generation;
  - `POST /api/course/practice` creates or resets the company by running `provision.py` with the backend's interpreter, one at a time, guarded as the open question decides;
  - `GET /api/course/practice` reports its state.
- 7.2 🟢 Course app (`app.js`):
  - a "Your practice company" panel in the sidebar, with Create and Reset (reset asks for confirmation);
  - every practice address (`<name>@nissan.example` in `tryIt.as` and in step text) is shown as the learner's own address;
  - without a server or a company, the course shows the shared addresses as today.
- 7.3 🟢 Team progress shows each learner's company, so an administrator can see who has what.
- 7.4 🟢 Manual: `index.html` "The practice copy" explains that each learner has their own company and that names in the manual are the shared ones. `course/README.md` and `practice/README.md` match.
- 7.5 🟢 Check: two learners in two browsers do Lesson 3's check-in exercise at the same time and see only their own jobs; one resets and starts clean while the other's work is untouched; `check_course.js` passes.

**Result:** two learners, two browsers: both pressed Create at once; the second waited its turn (4 and 7 minutes). Each Lesson 3 Try-it named the learner's own Kumari; their check-ins at the same time each saw only their own customer, and each got 404 on the other's job. Learner A's reset gave "Nissan · learner7a · 2", clean, in 5 minutes; B's work was untouched. Team progress shows each company. `check_course.js`: no errors.

### Done when
Two learners follow Lesson 3 at the same time, each sees only their own work, the sign-ins shown
in the course are their own, and a reset gives one of them a fresh company without touching the other.

---

## Major Task 8: Garage Desk's lists are paged

**Goal:** every list screen shows its records when it opens, a page at a time with **Load more**,
and search filters a list rather than being needed to see it. Garage Desk's own list endpoints
follow Cradle's paging contract, so no list stops silently at a fixed number.
**AGENT.md sections affected:** §8 (Web UI: lists are paged; Decision 95)
**Status:** 🟢 done 2026-10-17 (full suite requested from cradle-6d)
**Estimated commits:** 1

### Sub-tasks
- 8.1 🟢 Backend: the 12 list services (customers, bookings, jobs, invoices, cash-ups, suppliers, stock, part requests, purchase orders, supplier bills, bill documents, messages) take `limit` and `cursor` and return `{items, next_cursor}` through Cradle's `agent/paging.py`, with a shared `paged()` in `services/workshop/_scope.py`. Their routes take `page_params`. Customers with no search: everyone, by name.
- 8.2 🟢 Agent tools get the same page (they register the services directly, so `limit` and `cursor` appear in their schemas). The CSV export reads every page (`paging.every`), so it no longer stops at 200.
- 8.3 🟢 Screens read these lists with `usePagedList` and a **Load more** button; Customers & vehicles lists customers on opening, with search on top. The top-bar search reads `items`.
- 8.4 🟢 Manual and course: where they say to search Customers & vehicles, they say it lists customers and search narrows it; retake the Customers screen.
- 8.5 🟢 Tests for each list (including one longer than a page), static analysis, the frontend suite, a browser check; full suite by cradle-6d.

**Result:**
- **Backend:** the 12 services page through `paged()` and Cradle's `agent/paging.py`; the routes take `page_params`. Each list tool's description says how to read on (`toolkits/_paging.py`). The CSV export and the practice scripts (`provision.py`, `check_isolation.py`) read every page.
- **Screens:**
  - The lists people read use `useGarageList` with **Load more**.
  - The job board, the tablet, pickers and the home page's counts and totals read every page (`useGarageWhole`). The Invoices footer totals every invoice in its tab.
- **Checks:**
  - New tests: `tests/services/workshop/test_paged_lists.py` (6); two screen tests (Customers page by page; the Invoices total across pages).
  - The impacted backend tests, the frontend suite (383), the full hardening audit and a browser check of 14 screens on the practice copy all pass.

### Done when
Customers & vehicles shows the first 50 customers on opening and **Load more** shows the rest;
every Garage Desk list endpoint answers `{items, next_cursor}`, a list longer than a page is
complete across pages in tests, and the agents' tools and the CSV export still work.

---

## Major Task 9: The standard labour list — backend and Intake

**Goal:** each company keeps a standard labour list (code, name, standard hours) and each garage an
hourly labour rate; Intake plans a job's labour from the list; an estimate is priced from labour
lines (hours × the garage's rate) plus parts and other. Asked for by the developer while going
through the course: Intake's drafts said "the standard labour list is not available to me".
**AGENT.md sections affected:** §3 (Intake), §5 (Labour list, Estimates), §10 (Roles and groups),
§12, §14 (Q13); Decision 97
**Status:** 🟢 done 2026-10-17
**Estimated commits:** 1

### Sub-tasks
- 9.1 🟢 Migration `0010_labour.sql`: `labour_operations` (company-wide, unique code), `labour_rates` (one per garage), `job_planned_labour`, `estimate_labour` (a copy of code, name, hours and rate at pricing).
- 9.2 🟢 Services `services/workshop/labour.py`: `labour:list` (paged, by code, search), `labour:manage` (add or change by code; retire), `labour_rate:list`, `labour_rate:set` (own garage for a garage seat), `job:plan_labour` (the job's planned labour, codes from the list only). `get_job` shows the planned labour.
- 9.3 🟢 Estimates: `create_estimate` and `price_estimate` take `labour` (codes); the amount is parts and other, and the total adds hours × rate; no rate refuses plainly; the lines are kept on the estimate and shown with it, their rate and amount hidden from workshop roles.
- 9.4 🟢 Routes (`/api/labour`, `/api/labour-rates`, `/api/jobs/{id}/planned-labour`, the estimate bodies), tools (`list_labour`, `plan_labour`), `registry.json`; groups (`garage_groups.py`) and the garage boundary (`labour_rate` in `GARAGE_RESOURCES`).
- 9.5 🟢 Intake: its job and delegations (`garage_agents.py`), applied to the practice companies; a live draft on the practice copy plans labour from the list.
- 9.6 🟢 Tests, static analysis, the hardening audit; AGENT.md and Decision 97.

**Result:**
- **Backend:** migration `0010_labour.sql`; `services/workshop/labour.py`; estimates priced from labour lines; `routes/labour_routes.py` and the planned-labour route; tools `list_labour` and `plan_labour`; `registry.json` (5 new capabilities); groups and `labour_rate` under the garage boundary; Intake's job and two new delegations.
- **Tests:** new `tests/services/workshop/test_labour.py` (10); an HTTP test in `test_garage_api.py`; a groups test in `test_garage_access.py`. The impacted backend tests (278) and the full hardening audit pass.
- **Live, practice copy ("Nissan · darshana"):** after `provision.py` re-applied groups and agents and 12 illustrative operations and rates were loaded, Kumari checked in a car with "Brakes squeal when stopping". In 15 s Intake planned BRK-01 (by the agent) and its notes named the codes, with no "not available" line. Kumari priced it: 1.0 h × 4,500 + 8,200 = 12,700. Nuwan (foreman) saw the line's hours and no amounts; rates 403. Priya set Colombo's rate; Jaffna's was 404.

### Done when
An estimate priced with BRK-01 at Colombo's rate totals hours × rate + other; a foreman reading it
sees the hours but no rate or amount; Intake's live draft on the practice copy plans labour from
the list and has no "not available" line.

---

## Major Task 10: The standard labour list — screens

**Goal:** people maintain and use the list on screen.
**AGENT.md sections affected:** §8
**Status:** 🟢 done 2026-10-17 — full suite on 786c3d2 green (1895 passed, 97.14%; frontend 399)
**Estimated commits:** 1

### Sub-tasks
- 10.1 🟢 A **Labour list** screen: paged with Load more and search; service management adds, changes and retires operations; each garage's rate, set by its Garage Manager or service management.
- 10.2 🟢 Job card: **Planned labour** (marked when Intake planned it), changed from the list by those who may.
- 10.3 🟢 The price dialog: operations from the list (the planned ones ticked), hours × rate, parts and other, the total; the estimate card and the estimate PDF list the labour lines.
- 10.4 🟢 Screen tests, tsc, eslint, a browser check; full suite by cradle-6d.

**Result:**
- **Screens:** `pages/Workshop/Labour.tsx` (route `/labour`, "Labour list" under Workshop with `labour:list`); the job card's Planned labour with its own dialog; `components/LabourPicker.tsx` and `components/PriceDialog.tsx`, used both to price an estimate and to add one; the estimate card's labour lines and "Parts and other". Backend: the estimate PDF lists each labour line.
- **Checks:** new `tests/garage/labour.test.tsx` (9, axe included) and a PDF test; the workshop, money, shell and axe-sweep screen tests (61 with the new ones) and the documents tests pass; tsc and eslint clean.
- **Browser, practice copy ("Nissan · darshana"):** Dilani added BRK-03 and saw both garages' rates; Priya saw only Colombo's and no Add; Kumari opened a car Intake had planned AC-01 and DIA-01 for, and added an estimate: both ticked, 1.5 h at 4,500 + 6,000 = 12,750, shown on the card line by line.

### Done when
In a browser, the Service Manager adds an operation, the Garage Manager sets a rate, and the advisor
prices a job from Intake's planned labour; the screen tests cover each.

---

## Major Task 11: The standard labour list — practice copy, manual and course

**Goal:** learners meet the list where they meet Intake and pricing.
**AGENT.md sections affected:** none
**Status:** 🟢 done 2026-10-17
**Estimated commits:** 1

### Sub-tasks
- 11.1 🟢 `provision.py`: each practice company starts with 12 illustrative operations (from the seed) and a rate per garage; existing practice companies get them too.
- 11.2 🟢 Manual: the advisor's pages (Intake's planned labour, pricing from the list) and the Service Manager's (keeping the list and rates); screenshots.
- 11.3 🟢 Course: the steps for Intake's draft and pricing; `check_course.js`.
- 11.4 🟢 A new practice company has the list and the course steps work as written; full suite by cradle-6d.

**Result:**
- **Practice copy:** `fixture.json` gains `labour` (the seed's 12 operations with codes; Colombo 4,500 and Jaffna 4,000 an hour, illustrative); `practice/labour.py` loads it, safe to repeat, from `provision.py` (as Dilani) and `bootstrap.sh`. Applied to the shared company and to every learner's (darshana, demo, demo2, ai1, ai2, learner7a · 2, learner7b), with groups and Intake's job re-applied. A new company, "Nissan · check11", came up with the list and rates (275 s).
- **Manual:** the advisor's estimate and extra-work steps, a note on the list, Intake's row and Screen 42; the CEO page's "Keeping the labour list" (Screen C21, new); the garage manager's "Your garage's labour rate"; Intake's line in the full story; the reference's screens and glossary; foundations. Screens 15, 26 and 42 retaken, C21 new. The draft is no longer promised to start "DRAFT – Intake": the model does not always write it.
- **Course:** Lesson 3 (Intake's planned labour; adding an estimate from the list; why labour is priced from a list), Lesson 6 (pricing extra work: BRK-01 plus 9,700 = 14,200), Lesson 11 (Intake's job). `check_course.js`: no errors.
- **Check:** on "Nissan · check11", Kumari checked in Ruwan's X-Trail for warm air conditioning; Intake planned AC-01 (Screen 42). The pricing steps were walked in the browser for Task 10 and for Screens 15 and 26. No product code changed, so cradle-6d's full suite on 786c3d2 covers this task.

### Done when
A new practice company has the list and the rates, and the course's Intake and pricing steps work as written.

---

## Notes / risks

- **Breaking change across the stack.** Major Tasks 1–3 stay on one branch until all three are done
  and the full suite is green; `main` and the practice copy never run half-adapted.
- **The manual's screenshots show the shared names** (`kumari@nissan.example`). With per-learner
  companies they stay as illustrations; the course is where a learner's own sign-ins appear.
- **Mailpit is shared.** Learners can see each other's practice emails in its web page. That's harmless with
  fake data; provisioning reads verification emails by recipient, so it isn't confused by others.
- **Agents stay off** on the practice deployment (no model key). Each learner's company still has
  seven agent seats, each with its own HippoDb fabric (`seat_<position id>`), created on first use.
  Turning agents on for many learners would need a model budget and would grow Elasticsearch.
- **Growth.** Every company, and every reset, adds rows that are never deleted. Fine for a training
  deployment; a periodic fresh practice database (Major Task 5's README) keeps it in hand.
- **Company names are keys today.** `garage_agents.GARAGES` is keyed by the company's name (`"Nissan"`), and `scripts/garage_org.py` refuses a company it doesn't know. A learner's company (`Nissan · <slug>`) needs Major Task 5 to choose the garages from the company's *template*, not its name, without changing what a real deployment does.
- **A test of Cradle.** Many tenants created through the product is new for the pilot. A list that
  leaks across tenants, or a set-up step that needs SQL, is a finding for cradle-6d, not a workaround.

## Out of scope for this phase

- **Paging Garage Desk's own lists** (jobs, invoices, customers, stock…). Cradle's new rule
  ("Lists are paged", `backend/CLAUDE.md`) asks for it. It is real work across every domain screen;
  to be planned on its own.
- **HANDOVER items 1, 2, 5–9** (the System Administrator's `*`, company_managers' hidden prices, an
  agent with no budget, purchase-order checks, password reset, grants one at a time). Parked.
- **Capabilities and Events screens.** Cradle now pages both lists, which makes them easy to build;
  not in this phase unless the developer adds them.
- **Deleting a learner's company.** Reset abandons it instead.

## Open questions (decide before Major Task 5) — answered 2026-10-16

1. **Email scheme for a learner's people:** ✅ `kumari.<slug>@nissan.example` (one domain, sorts by
   person). Developer's choice, 2026-10-16.
2. **Starting state:** ✅ the state at Lesson 1; the learner's company then grows with their
   exercises. Developer's choice, 2026-10-16.
3. **Who may create or reset a company:** ✅ any learner from the course (no PIN). Developer's
   choice, 2026-10-16.
4. **AGENT.md:** ✅ added to §12 → Phase 2 with Major Task 1.
