# Cradle v2.1.0

*Released 2026-10-12*

A **minor** release on the 2.0 line: what it took to build a real product on
v2.0.0. A pilot project (Garage Desk, a vehicle-service business) was built from
v2.0.0 through seven checkpoints; every gap it found in Cradle is fixed here,
together with the pieces a project needed and had to write itself — an agent
runtime, scheduled work, tenants, and an organization clock.

It is not a patch: it adds AGENT.md subsections, migrations and capabilities, and
moves files under `docs/plans/`. Upgrade with `docs/guides/UPGRADING-CRADLE.md`,
not the patch script, in the order at the end of this note. `CHANGELOG.md` →
`[2.1.0]` lists every change with its decision number
(`docs/decisions/CRADLE-DECISIONS.md` #42–#75).

---

## Part 1 — From interview to a working organization

- **AGENT.md knows about the organization and its agents** (#42): required
  subsections `§3 → Organization and agents`, `§7 → Models`, `§10 → Roles and
  groups`, `§10 → Change policy`; §10 asks for audit retention and, once filled,
  `**Tenancy:** single | multi`. `networked` is gone.
- **The interview proposes the chart and its agents** (#43) for the developer to
  correct, including a personal assistant for each kind of person who chats (#57).
- **`make init` sets up a per-user project** (#44): per-user by default, a random
  `JWT_SECRET`, audit retention, and the Docker stacks named after the agent.
- **Plans build the organization, its agents and their screens** (#48): five
  mandatory major tasks for per-user projects; `make org-import` imports the
  starting chart once.

## Part 2 — Agents work out of the box

- **A reference agent runtime** (#45, `docs/reference/AGENT-RUNTIME.md`): with a
  provider key, chat and agent seats run on the SDK's `BaseAgent` with the
  SDK-LINKAGE safeguards; a person can talk to one of their agent seats
  (`agent_seat_id`, `org_agent:chat`). Setup by conversation and approval by
  message get reference implementations too (#46). A project's own handler,
  assistant or classifier is never replaced.
- **No connection, lock or snapshot is held while a model answers** (#47); limits
  reserve before a capability runs and give back if it fails, and
  `risk="external"` capabilities run outside any transaction (#63).
- **Agents know what day it is** (#72): every turn tells the model the
  organization's date, time and zone. `agent/business_time.py` is the
  organization's clock; a project asks it for "today".

## Part 3 — Scheduled work and the organization's time

- **Schedules** (#55, #56): an agent seat wakes at a time or on an RFC 5545
  recurrence with an instruction; people manage them at
  `/api/org/agents/{seat_id}/schedules`, agents through always-on tools.
  `lib/schedules.ts` on the frontend.
- **One business time zone** (#71, #73, #74): `BUSINESS_TIMEZONE` sets where the
  day, week and month start for budgets, schedules (by default) and what agents
  are told; a failed call is given back to the period it was counted in;
  `UNTIL=…Z` rules are accepted; schedules show `next_runs_local`; a pile's
  "since" may be a date or a time without a zone, read in that zone.

## Part 4 — Tenants

- **Tenants can be populated** (#52, #53): `make authz-grant TENANT=…` makes a
  tenant's first administrator; invitations by email; the project verifies the
  email (`tenancy.install_email_verifier`), checked by `make audit` Task 11.

## Part 5 — Agent seats, from the pilot

Capabilities that always ask a person (#54); business data may also be
remembered, per agent (#57); agent seats record their layer (#62) and a job
description (#66); every agent call counts toward a built-in `calls` budget
(#65); a case handed to a person is left alone until it is decided (#69);
setup by conversation stops offering what was already accepted (#70); `*`
grants stay live patterns (#68); routes and toolkits are found by folder (#67).

## Part 6 — Gates and deployment

`make check` / `check.bat` run every gate, and Bitbucket Pipelines runs them on
every push (#49). `docker-compose.yml` is a production stack (Caddy, frontend,
backend, Redis) with a working, unprivileged image (#50); `backend/uv.lock` is
committed. Each project's Compose stacks carry its own name.

## Part 7 — Cradle's files and the project's

Cradle's decisions live in `docs/decisions/CRADLE-DECISIONS.md` and the
project's in `DECISIONS.md`, from #1 (#59). A project's migrations go in
`agent/migrations/project/` (#58). Cradle's own plans live in
`docs/plans/cradle/`, so `docs/plans/` is the project's (#75). Cradle's tests
no longer break on a project's own tools, seeds, migrations or names (#58, #64).

---

## Upgrading from v2.0.0

Copy the files `UPGRADING-CRADLE.md` Step 1 lists, then reconcile with Claude
Code. The steps that need doing, in order:

1. **Files.** Copy `.gitattributes` and run `git add --renormalize .`; copy
   `docs/decisions/CRADLE-DECISIONS.md` in (leave the project's `DECISIONS.md`
   and its numbers alone); delete any Cradle plan copied into `docs/plans/`;
   delete the `uv.lock` lines from `.gitignore` and `git add backend/uv.lock`.
2. **Migrations.** Move any migration the project added to `agent/migrations/`
   into `agent/migrations/project/`, renumbered from `0001`, and record it as
   `project:NNNN` in `schema_migrations` before the next start. Cradle's
   `0013`–`0018` then run at startup.
3. **Code the project took from Cradle.** Take `server.py` and `tools.py` as they
   are and drop your own `include_router` lines and toolkit imports (#67). Drop
   `@transactional` from external and outside capabilities (#63). Remove any
   declared `calls` ledger metric (#65). A replacement chat or seat handler adds
   `prompts.NOW` and runs turns through `run_turn` (#72); a project's own
   "today" moves to `business_time.today()`. Piles return aware times (#74).
4. **Capabilities.** Run `make register-functions` and commit `registry.json`.
   Re-run each administrator's `make authz-grant` (with `CAPABILITIES="*"` it
   now records a live pattern). Grant `org_agent:chat`, `org_schedule:*`,
   `org_agent:set_layer` and `org_agent:set_description` to the groups that
   manage agents.
5. **AGENT.md.** Run `make audit-agent-md` and add each subsection it names with
   a 🔴 status line, plus `**Tenancy:** single | multi` in §10 (a locked project
   stops and asks first). A `multi` project installs its email verifier.
6. **Settings.** Set `BUSINESS_TIMEZONE` if the organization is not on UTC (the
   current period's budget totals may restart once). Set a real `JWT_SECRET`
   before deploying outside `APP_ENV=LOCAL`. In both compose files set `name:`
   to the project's own and delete each `container_name:` line; a renamed stack
   gets new, empty volumes.
7. **Check.** Run `make check`.
