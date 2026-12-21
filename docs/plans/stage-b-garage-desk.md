# Stage B: Garage Desk's share

**Status:** built 2026-10-18 (Decision 101) on branch `feature/agent-attention`, on Cradle's six
stage B commits (#89–#93), taken by `cherry-pick -x` with the developer's OK.
Background: `docs/agents/README.md`, Part 4.

## Cradle's contract

1. **Activity (#89).** Every run is recorded with what woke it, the outcome, model rounds,
   tokens and tool calls: `GET /api/org/agents/{seat_id}/activity?days=`
   (`org_agent:read_activity`).
2. **Compute budget (#90).** A built-in metric, `tokens`, capped with `set_budget`.
   `COMPUTE_AT_CAP=stop|measure` sets the whole app; `positions.compute_at_cap` overrides it per
   agent (`org_agent:set_compute_policy`).
3. **Pile back-off (#91).** A swept case whose runs write nothing is checked less often, up to
   once every 24 hours.
4. **Stop switches (#92).** `org_agent:stop` and `org_agent:resume` act on one agent (a reason to stop);
   `org_tenant:stop_agents` and `org_tenant:resume_agents` act on every agent in the caller's own company.
5. **Event limit (#93).** 60 events a minute per agent. The third refused minute in an hour stops
   the agent and puts an item in its owner's inbox.

## Decided

1. **Measure, don't stop (2026-10-18).** Garage Desk runs with `COMPUTE_AT_CAP=measure`: agents'
   token use is recorded, and nobody is stopped at a cap. This holds until a company's
   administrator switches an agent to stop (`org_agent:set_compute_policy`, held by
   `tenant_admins` through `*`). The administrator then needs a screen to do that.

2. **Who holds the new controls (2026-10-18).** `org_agent:stop`, `org_agent:resume`,
   `org_agent:read_activity` and `org_agent:list_runs`
   go into `_ORG_BENEATH` (Service Manager, Finance Officer, Garage Managers, for agents beneath
   them) and `assistant_owners` (everyone, for their own personal assistant).
   `org_tenant:stop_agents`, `org_tenant:resume_agents` and `org_agent:set_compute_policy` stay
   with `tenant_admins` alone.

3. **The agent page (2026-10-18).**
   - Status at the top: "Working", or who stopped it, when and why. The system stopping the
     agent (runaway events) reads the same way.
   - Stop (asks for a reason) or Resume, for holders of `org_agent:stop`.
   - An "Activity" section for holders of `org_agent:read_activity`: the last 7 days, a line a
     day (runs, what woke it, tokens), then the latest runs (time, trigger, outcome, tokens).
   - For the administrator: "When it reaches its model-use cap: keep counting / stop", default
     keep counting.
   - The agents list and the chart mark a stopped agent "Stopped".

4. **Practice companies sleep while their learner is away (2026-10-18).** In the practice copy
   only:
   - While a learner has the course open, the course page tells the course server "still here"
     every few minutes, even from a background tab.
   - Every 5 minutes the course server stops the agents of any learner's company not heard from
     for 30 minutes (`org_tenant:stop_agents` / `org_tenant:resume_agents`, as the company's
     administrator).
   - When the learner opens the course again, it resumes them before the page loads.
   - The course server keeps only the time last heard; Cradle's switch does the stopping.
   - An agent a learner stopped by hand stays stopped after an automatic resume (asked of Cradle:
     the company stop must be kept apart from a seat's own stop).
   - No special handling of a learner's earlier companies: a company nobody opens simply stays
     asleep.

## Cradle's answers (2026-10-18)

- The two stops are separate: a seat's on `positions.stopped_at`, the company's on
  `tenants.agents_stopped_at`. A seat runs only when neither is set, and resuming one never
  clears the other.
- Company calls: `POST /api/org/tenant/agents/stop {reason}` and `POST /api/org/tenant/agents/resume`
  (`org_tenant:stop_agents`, `org_tenant:resume_agents`; own tenant only, audited; a tenantless
  caller gets 422). One agent: `POST /api/org/agents/{id}/stop {reason}` and `.../resume`.
- A queued wake is refused at run time (recorded with `refused_why` 'stopped'); a running one at
  its next model round or tool call.
- The latest runs are a separate call, `GET /api/org/agents/{id}/runs` (`org_agent:list_runs`,
  paged). It goes with `org_agent:read_activity` in decision 2, for the page's "latest runs".
- Cap behaviour per agent: `PUT /api/org/agents/{id}/compute-at-cap {"at_cap": "stop"|"measure"|null}`.
- The seat read gains `stopped`, `stop` ({scope, reason, by, at} or null), `compute_at_cap` and
  `compute_at_cap_effective`; the seat list gains `stopped`. These feed the page's status line and
  the list's "Stopped" mark.
- While stopped: stuck alarms still rise, but the sweep doesn't wake the seat; schedules wait and
  fire once on resume.
- Committed in Cradle: f81001e (#89), 08f5e14 (#90), dfbb1db (#91). Pick nothing until Cradle hands
  the stage over whole.

## As built (2026-10-18)

- `garage_groups.py`: `_AGENT_CONTROL` (stop, resume, read activity, list runs) in `_ORG_BENEATH`
  and `assistant_owners`; `tenant_admins` gets the rest through `*`.
- `COMPUTE_AT_CAP=measure` in `backend/.env` and in `.env.example`'s Garage Desk block.
- Screens: `StopControl` (status line, Stop with a reason, Resume of the agent's own stop only)
  and `Activity` (7 days, latest runs, the administrator's choice at the cap) on the agent page;
  "Stopped" on the agents list, the chart and its list (from the agents the person manages).
- Course server: `POST /api/course/practice/seen` (the page's "still here", every 4 minutes) and
  the away monitor thread (every 5 minutes, 30 minutes away). It signs in as the company's CEO.
- Existing practice companies need `provision.py --learner <slug>` run again once, so their
  administrator holds the new capabilities and their agents take Decision 100's job texts.
