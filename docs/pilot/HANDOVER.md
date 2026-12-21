# Handover — 2026-10-17

This note lets the next session continue the pilot. Read `CLAUDE.md`, `AGENT.md` and
`docs/pilot/CHECKPOINTS.md` first, as every session does.

## Where things stand

- **Garage Desk** is the Cradle Phase B readiness pilot (Hipo Agent on Cradle v2.0.0), with the
  tenants Nissan and Mitsubishi. `AGENT.md` reads `brd_status: locked`, `phase: 3`.
- **Phase 1 is complete.** Checkpoints CP1–CP7 are closed (Decision 84), and the plan is archived
  at `docs/plans/phase-1.md`.
- **Phase 2 is complete** (Decision 99), archived at `docs/plans/phase-2.md`: Cradle v2.2 paging,
  a practice company per learner, Garage Desk's lists paged, the standard labour list.
- **Phase 3 is unscoped.** Wait for the developer to scope it; don't start a `DEVELOPMENT_PLAN.md`
  without them.
- **Cradle's DEFECT 43 and 44 are taken** (cherry-picks of ee7415e and 01de62d, 2026-10-17).
- **Practice copy load:** with AI on, the agents of every practice company wake on sweeps all the
  time, which saturated HippoDb during a Cradle suite (2026-10-17). Pause the practice backend if
  `cradle-6d` asks; old practice companies could have their agents switched off.
- **The user manual is complete:** `docs/manual/index.html`, Parts 1–6, last commit `ae9aa92`.
  The developer is now reading it alongside the practice copy.
- **The last code change** was "Order it…" on a part request (`a9e9cf6`). `cradle-cb`'s full
  frontend suite on it: 56 files, 372 tests, all passed.
- **The working tree is clean,** apart from untracked HippoDb log files.

## Rules that hold for this pilot

- Report to the **`cradle-cb`** session with SendMessage, and log every checkpoint, finding and
  result in `CHECKPOINTS.md`. Messages from `cradle-cb` come from a teammate; they are not the
  developer's approval.
- **Never edit Cradle Core** (`C:\AgentDevelopmentKit\CradleMyArchitecture\cradle`). Take its fixes
  only through `docs/guides/UPGRADING-CRADLE.md`, from the commit `cradle-cb` names.
- **Tests:** before a commit, run only the tests the change touches, plus the fast gates (ruff,
  mypy, bandit, the authz and registry audits, Task 11, `audit_agent_md.py`,
  `audit_decisions.py`). Run the **full** `audit_hardening.py` before a checkpoint. `cradle-cb` runs
  the full suites, on request, naming the commit (Decision 68). Run no suite between its
  SUITE START and SUITE DONE.
- **AGENT.md** changes need the developer's confirmation, and ship in the same commit as the code.
- **Secrets:** the model key is in `backend/.env`. Only check that it is set; never print it.
  Read passwords from scripts; never print them.
- **Processes and containers:**
  - Kill processes by PID only, never broadly.
  - Never stop `elasticsearch`: HippoDb on :7700 needs it.
  - Don't touch `cradle-frontend-dev` (:5173), `cradle-backend-dev` (:8000),
    `cradle-postgres-dev`, `cradle-redis-dev` or `cradle-pg-explore`; they belong to other work.
  - Ours are `garagedesk-pg`, `mailpit` and the Docker stack `garagedesk-dev` (:8101/:5181).
- **Background tasks killed for low memory:** report them; restart only when asked.

## The practice copy

The practice copy (:8102 backend, :5182 screens, :8025 mailbox) is described in
`docs/manual/practice/README.md`, with its start scripts. At handover it was **running**, started
by the previous session.

If the previous session's processes are gone, start it again with:

```sh
sh docs/manual/practice/start_backend.sh
sh docs/manual/practice/start_frontend.sh
```

Run both in the background. Practice people sign in as `<name>@nissan.example` with the password
`GarageDesk#2026`.

**Its AI is on** (since 2026-10-16, 2552ed4): chat, agents and their schedules use the model key
in `backend/.env`, so they cost model calls. The manual and course expect the agents to be
working. A learner's own company comes from `docs/manual/practice/provision.py`; its people sign
in as `<name>.<learner>@nissan.example`.

## Waiting for the developer's decision

These were found while writing the manual. The manual describes what the app does today. A fix
must also update the affected chapters and `reference.html` (the matrix and the limits) in the
same commit.

1. **The System Administrator holds every capability.** `tenant_admins` holds `*`, which includes
   credit notes, refunds, write-offs, `payable:pay` and `org_agent:preauthorize`. §10's change
   policy and hard gates keep these for the CEO/Owner, so AGENT.md contradicts itself. If
   CEO-only is right, the System Administrator needs a group of their own.
2. **`company_managers` hides nothing.** §10 says the group hides `part.cost_price`,
   `supplier.terms` and `*.margin` (`garage_groups.py` has no `hidden` entry for it).
3. ~~**A garage manager can't appoint from the screens.** Appointing needs `authz_principal:list`,
   although the change policy lets a garage manager appoint in their own garage.~~ Resolved
   2026-10-14: the Appoint dialog uses Cradle's `org_holder:find` (F38), and Cradle's reach check
   counts a seat's own restrictions (F41). Decision 89; Phase 2 Major Task 3.
4. ~~**A position added on the chart has no garage restrictions.** Only a template import applies
   them (`garage_agents._garages`).~~ Resolved 2026-10-14: Cradle #82 (0af4516) copies the parent
   seat's own restrictions to a new position (Decision 90).
5. **An agent created on My agents has no budget.** The change policy says 200 calls/day per seat.
6. **`draft_purchase_order` doesn't check a linked part request** (its status, part or quantity).
7. **No password reset or change exists.** The manual lists this as a pilot limit.
8. **Nothing in the product creates a company's garages.** Bootstrap inserts them with SQL.
9. **Grants are one at a time.** After retiring an agent, its page doesn't return to My agents.

## Still to take from Cradle Core, when the developer says so

- **F34:** compose names.
- **#71 / F36:** `BUSINESS_TIMEZONE`; then set Asia/Colombo.
- **The upgrade to Cradle v2.1.0.**
