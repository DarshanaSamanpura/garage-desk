# Cradle Backend — Claude Code Conventions
# Read this alongside the root cradle/CLAUDE.md (BRD workflow, platform-wide rules, static analysis gate).
# This file exists because backend/ had no file-size or layering discipline: server.py and
# tools.py were growing into single-file dumping grounds for every new route and tool. This
# doc fixes that going forward — it does not mandate a big-bang rewrite of what already exists.

## Stack

- Python 3.12, FastAPI, Pydantic v2, uvicorn
- PostgreSQL (app-user db, via `agent/db.py` on psycopg 3 + a connection pool) + HippoDb
  (the agent's brain, via `agent/fabric.py`). Only per-user mode opens a database
  connection; single-fabric mode needs no PostgreSQL at all.
- JWT (`PyJWT`) + `bcrypt` for per-user auth
- pytest + pytest-cov (80% floor on `agent/`, locked in root CLAUDE.md). The app-database
  tests run against a throwaway PostgreSQL container via testcontainers, so **a running
  Docker daemon is a prerequisite for the suite** — it fails, loudly and by name, without
  one rather than skipping those tests.
- ruff, mypy, bandit — see `docs/protocols/STATIC-ANALYSIS.md`

## Guiding principles (the "rule book")

There's no Python-native "Clean Code" — the closest industry equivalents, in order of
how directly they apply here:

1. **Robert C. Martin, *Clean Code* (2008)** — language-agnostic. The parts that matter
   most for this codebase: functions do one thing, at one level of abstraction; a function's
   argument count should be small; error handling is its own concern, not interleaved with
   logic; a module's public surface should read like a table of contents for what it does.
2. **Mariano Anaya, *Clean Code in Python* (Packt)** — the same principles translated into
   idiomatic Python: EAFP over LBYL, context managers over manual cleanup, dataclasses/Pydantic
   models over long parameter lists, avoiding boolean "flag" arguments that make a function do
   two things.
3. **PEP 8** (style), **PEP 257** (docstrings), **PEP 20 / the Zen of Python** — "flat is
   better than nested," "simple is better than complex," "readability counts." `ruff` already
   enforces most of PEP 8 mechanically.

Root `CLAUDE.md` already sets the comment policy (write none unless the WHY is non-obvious)
and the anti-premature-abstraction rule (don't design for hypothetical requirements). Both
apply here without modification. What this doc adds is the *structural* discipline those
principles imply but don't give numbers for: when a file or function has grown enough that
it's no longer "one thing."

### Size thresholds

Not hard build failures (except complexity, see below) — treat them as a self-check at the
static-analysis step of every sub-task, same weight as the ruff/mypy/bandit loop.

| Unit                        | Reconsider at | Split before commit at |
|------------------------------|:---:|:---:|
| Function / method             | 25 lines | 40 lines |
| Route handler body (in `routes/`) | 15 lines | 30 lines — logic belongs in a helper, not the handler |
| Module / file                 | 200 lines | 350 lines |
| Class                          | 150 lines | 250 lines |
| Positional/keyword args         | 3 | 4 — bundle into a Pydantic model or dataclass past this |
| Nesting depth                   | 2 | 3 — use guard clauses / early returns instead |

`register`/`login` in `agent/routes/auth_routes.py` sit near the top of this range (~25 lines
each: persist → seed the fabric with rollback-on-failure → mint a token) and are the calibration
reference for "still one cohesive step, not yet worth a service" — see "When to split a file."
A handler doing unrelated things back-to-back should split well before hitting this ceiling;
one that's this length because auth orchestration genuinely has this many sequential steps,
with no second caller yet, is the accepted shape, not a violation to "fix" on sight.

**Cyclomatic complexity is automated**: `ruff`'s mccabe check (`C90`, `max-complexity = 10`)
is wired into `backend/pyproject.toml` and runs as part of the existing mandatory ruff pass —
this is the one threshold above that's an actual gate, not just a self-check.

## Before writing any backend code

Check whether the capability you're building is actually locked:
- New route/capability → `AGENT.md §5 Capabilities` must not be 🔴.
- New external system → `AGENT.md §11 Integrations` must not be 🔴.
- New compliance-sensitive behavior → check `§10` for a conflicting hard rule first.

This is the same gate root `CLAUDE.md` already describes ("Update-first, code-second") —
restated here because it's the most common way backend work jumps ahead of the BRD.

## Feature development order

For any new capability, follow this sequence — don't scaffold layers you don't need yet
(see "When to split a file" below):

1. **Schema** — Pydantic request/response models. Start in the route file itself; only
   extract to `schemas/<domain>.py` once more than one route file needs the same shape.
2. **Route** — a thin FastAPI adapter: parse request → call one function → shape response.
   Add it in `agent/routes/<domain>.py` (see Folder Structure).
3. **Tool** (only if the LLM should be able to invoke this) — implementation in
   `agent/toolkits/<domain>.py`, registered with `agent/tools.py`'s `register_tool`.
4. **Extract to a service** — once the route mixes unrelated concerns, or a second caller
   (a route AND a tool) needs the same logic, pull it into `agent/services/<domain>/`.
   A service function takes plain values in, returns plain values out — no `Request`, no
   `HTTPException`. The route/tool translates a service's domain exception into the right HTTP
   status or tool-error shape. Crossing the size threshold is a prompt to look, not an automatic
   trigger — a handler that's long because it's one cohesive sequence of steps with a single
   caller (see `register`/`login` in "Size thresholds") can stay put.
5. **Tests** — mirror the module path (see Testing below).
6. **Static analysis** (`docs/protocols/STATIC-ANALYSIS.md`), then **AGENT.md update**, same commit —
   both already mandatory per root `CLAUDE.md`.

This mirrors the frontend's `types → api → hooks → UI → router → tests` pipeline
(`frontend/CLAUDE.md`), adapted to a request/response backend instead of a client.

## Folder structure

```
backend/
  agent/
    server.py             ← app factory ONLY: create_app(), logging/config wiring,
                             Cradle's own include_router(...) calls. Cradle's file — a
                             project never edits it: its routes are found by folder.
    discovery.py          ← finds the project's route modules and toolkits by folder
                             (CRADLE-DECISIONS.md #67)
    routes/                ← one file per AGENT.md §5/§11 capability domain. Every module
                             here with a module-level `router` is included at startup;
                             names starting `_` are private helpers
      dependencies.py       ← get_settings/get_handler/get_seed_fn — FastAPI Depends providers
                               reading app.state; every route handler takes these instead
                               of closing over shared values (see "Handlers are top-level
                               functions" below)
      health.py             ← GET /api/health
      auth_routes.py          ← /api/register, /api/login, /api/me
      chat_routes.py           ← /api/chat/stream
      identity.py              ← get_principal: the request's resolved Principal
      errors.py                ← domain exceptions → 403 / 404
      authz_routes.py          ← /api/me/entitlements, /api/admin/* (per-user mode)
      org_chart_routes.py      ← /api/org/* — the organization chart (per-user mode)
      seat_routes.py           ← /api/me/seats, /api/me/seat — choosing the seat you act in
      agent_seat_routes.py     ← /api/org/agents/* — agent seats and delegation
      process_routes.py        ← /api/process/* — the process map, case view, bottlenecks
      <domain>_routes.py       ← new capability → new file, never appended to an existing one
    authz/                  ← authorization: Principal, @requires, the capability registry
      principal.py            ← who is asking (human or agent); frozen, built at the adapter
      capabilities.py         ← @requires and the declarations it collects
    events/                 ← the event bus @requires publishes to, the per-subscription
                               delivery gate, and the audit sink (in-memory by default,
                               Redis Streams when EVENT_BUS=redis)
    transactions.py         ← @transactional and connection() — the unit of work
    migrate.py              ← applies agent/migrations/NNNN_<slug>.sql at startup
    org_templates/          ← organization chart templates, one JSON per business domain
    migrations/             ← every change to an existing table; README has the rules
    seats/                  ← the seat runtime: events → wake-ups → claims → the agent
    jobs.py                 ← the job runner: deadline escalation, budget warnings, sweeps
    services/               ← business logic extracted out of a route/tool per rule 4 above
      <domain>/               ← a PACKAGE per domain, never one file — see below
        queries.py            ← reads
        commands.py           ← writes
        projections.py        ← column shaping for authorization level 3
    schemas/                 ← Pydantic models shared across >1 route file
      <domain>.py
    toolkits/                 ← tool implementations (the content half of tools.py)
      adapter.py               ← how an agent's tool call runs: builds its Principal through
                                  the permission cache, offers only tools its seat holds
      <domain>.py              ← CustomTool instances for one domain, registered at import
    seed/                       ← ALREADY follows this convention — the reference pattern
      concepts.py, bridges.py, intents.py, rules.py, workflows.py, anchors.py
    tools.py                     ← stays the thin mechanics file: CustomTool, register_tool,
                                    tool_names, TOOLS. Imports every `toolkits/<domain>.py`
                                    at the bottom (discovery.py) so each registers its tools.
                                    Cradle's file — a project never edits it.
    role.py, fabric.py, db.py, auth.py, settings.py,
    logging_config.py, memory_anchor.py, chat.py   ← unchanged; already single-responsibility
                                                       at a reasonable size, no action needed
  scripts/                       ← unchanged; already one file per operational concern
  tests/
    routes/test_<domain>.py
    services/<domain>/test_queries.py
    toolkits/test_<domain>.py
    ...                          ← mirrors agent/ 1:1, same rule as frontend's test placement
```

`agent/seed/` is the existing proof this pattern works here: five primitive types, five files,
none of them touching the others' concerns. `routes/`, `services/`, `toolkits/` are that same
idea applied to the two files that were actually growing unchecked.

**`server.py` and `tools.py` keep their paths** — many docs (`PROMPT-COOKBOOK.md`,
`VOICE-FEATURES.md`, `LLM-ROUTING.md`) reference them directly as the
canonical entry points. This convention changes what lives *inside* them, not where they are.

## Handlers are top-level functions, not closures — a real gotcha

The original `server.py` defined every route as a closure nested inside `create_app()`
(so each handler could reach `settings`/`handler`/`seed` without re-fetching them). That's
exactly what made `create_app()` fail the mccabe complexity check once it was turned on:
**ruff's `C901` sums a nested function's branches into the enclosing function** — it does not
score each nested `def` independently. A factory with five small route closures reads as one
function with the combined complexity of all five, even though no single route is complex on
its own.

The fix, and the pattern every new `routes/<domain>.py` should follow: route handlers are
**plain top-level functions**, decorated onto a module-level (or mode-selected) `APIRouter`.
Shared per-app resources (`Settings`, the `ChatHandler`, the seed function) are read via
`Depends(...)` from `agent/routes/dependencies.py`, which pulls them off `request.app.state`
— `agent/server.py` sets `app.state.settings` / `.handler` / `.seed_fn` once, at creation.
A route whose *existence* depends on settings (like `/api/register` only existing in per-user
mode) still needs a small selector function, but that function just picks between two
pre-built routers — it doesn't define any routes itself, so it stays trivially low-complexity.

Do **not** revert to a `def create_router(settings, handler): ... @router.get(...) def foo(): ...`
factory shape — it silently reintroduces the same accumulation problem the first time a second
or third route is added to it.

## When to split a file

Don't pre-create `routes/`, `services/`, `schemas/`, or `toolkits/` for a capability that
doesn't exist yet — same anti-preemption rule as `frontend/CLAUDE.md`'s folder structure
("start close to the consumer; extract upward, not preemptively") and root `CLAUDE.md`'s
abstraction rule. Concretely:

- **First route/tool for a new domain**: write it directly in a new `routes/<domain>.py` (or
  `toolkits/<domain>.py`). One file is not premature structure — it's just where new code goes.
- **A domain is a package, not a file.** `services/<domain>/` split by responsibility —
  a single `<domain>_service.py` becomes exactly the dumping ground this layering exists
  to prevent. Start with the split a domain actually needs and extract further as the size
  thresholds bite, not preemptively.
- **Extract to `services/`**: only when the size threshold is crossed, or the same logic is
  needed by more than one route/tool.
- **Extract to `schemas/`**: only when more than one route file needs the same Pydantic model.
- Existing small, stable, single-responsibility modules (`fabric.py`, `db.py`, `auth.py`, …)
  do **not** need to be retrofitted into this structure. Apply it to new/growing surfaces —
  today that means `server.py`'s route bodies and `tools.py`'s tool bodies.

## Worked example — adding a capability

Say `AGENT.md §5` locks a new capability: "summarize the user's week." No existing route
needs the summary shape, and the logic is a dozen lines — so no `services/` file yet:

```python
# agent/schemas/... not needed yet — request/response models live in the route file below

# agent/routes/summary_routes.py
"""GET /api/summary/week — DERIVED FROM AGENT.md §5 (Capabilities)."""
from fastapi import APIRouter, Depends
from pydantic import BaseModel

from agent.fabric import HippoClient
from agent.routes.dependencies import get_settings
from agent.settings import Settings

router = APIRouter()


class WeekSummary(BaseModel):
    highlights: list[str]
    concept_count: int


@router.get("/api/summary/week", response_model=WeekSummary)
def week_summary(settings: Settings = Depends(get_settings)) -> WeekSummary:  # noqa: B008
    client = HippoClient(settings)
    recent = client.load_recent_context(days=7)
    return WeekSummary(highlights=recent.highlights, concept_count=len(recent.concepts))


# Nothing else to wire: startup includes every module-level `router` in agent/routes/
# (agent/discovery.py, CRADLE-DECISIONS.md #67). Never edit agent/server.py for it.
```

Startup refuses two handlers for the same method and path — a clash with one of Cradle's
routes, or a router included twice (a "gathering" router that includes another route
module's router: the scan finds both). And a module in `routes/` or `toolkits/` that fails to
import stops startup rather than being left out. Whatever sits in those folders is live, so
keep unfinished work out of them.

Note `week_summary` is a top-level function decorated directly onto the module-level
`router` — not a closure defined inside a factory. See "Handlers are top-level functions"
above for why that distinction matters once a file has more than one route.

If `week_summary` later grows past ~20 lines, or a `weekly_summary` tool needs the same
logic, extract the body into `agent/services/summary/` and have both the route
and the tool call it.

## Tool decomposition (`tools.py` → `toolkits/`)

`agent/tools.py` stays exactly what it is today: `CustomTool`, `register_tool`, `tool_names`,
and the `TOOLS` list. It's already the correct "mechanics, not content" shape. What changes is
where tool *implementations* live once there's more than a placeholder:

```python
# agent/toolkits/summary.py
from agent.tools import CustomTool, register_tool


def _get_week_summary(user_id: str | None = None) -> dict:
    ...  # calls into agent/services/summary/ once that exists


register_tool(
    CustomTool(name="get_week_summary", description="...", handler=_get_week_summary)
)
```

`agent/tools.py` imports every `toolkits/<domain>` module once, at its bottom (`agent/discovery.py`),
so the `register_tool` calls fire on import — add the file and it is loaded; never add imports
to `tools.py`. One domain per file — never append a second domain's
tools to an existing `toolkits/<domain>.py`.

**When the model should not see the capability's own parameters** — the agent's own seat, a
dataclass — keep `handler` pointing at the `@requires` function (audit Task 9f) and give the tool
`parameters` (the JSON schema the model sees) and `arguments` (`(principal, model_args) ->
handler kwargs`, raising `ValueError` for anything it will not take). The adapter applies it
before the gate. `agent/toolkits/schedules.py` is the worked example: the seat comes from the
principal, never from the model. `always_on=True` sends a tool every turn instead of waiting for
discovery — use it only for what must work on the first ask; each one costs tokens every turn.

## Error handling

- Services raise domain-specific exceptions (plain Python `Exception` subclasses) — never
  `HTTPException`. `HTTPException` is a `routes/` concern only.
  Tool handlers catch the same domain exceptions and return a tool-error shape — never let a
  raw exception cross the SDK tool boundary uncaught.
- Every `HippoClient` call site — in a service, a route, or a toolkit — follows
  `docs/protocols/LOGGING.md`: `log_req`/`log_res` around the call, `log.exception` in the `except`.

## Adding an organization chart template

One JSON file in `agent/org_templates/`, named after its `key` — copy
`adult_care.json` for the shape. Every position needs a lowercase key, title, job
description and plain-language responsibilities; human seats may suggest group
names, agent seats must name one of the five work patterns and never have groups
or anything beneath them; there is exactly one root. An agent seat may say
`"layer": "system"` for work about the system itself (the default is
`"business"`, `EVENT-DRIVEN-WORK.md` §13). Never put capability keys in
a template — the project maps suggested groups to its own capabilities. Bump
`version` when changing a template others may have imported from. The test suite
validates every file in the folder.

## Fillable forms

A form the Screen Assistant may fill is declared, in a module of `agent/screens/` that is
not Cradle's (`description`, `fills`, `forms`) — found at startup like a toolkit:

```python
from agent.screens.forms import Form, register_form

register_form(Form(id="estimate_price", title="Price an estimate line",
                   tools=("list_labour", "list_stock"), fields=("labour_hours", "price"),
                   opens_with="estimate:update", never_teach=("price",)))
```

Its `tools` are project tools backed by **read** capabilities, showing only what the
form's users may see; `opens_with` is the capability a person needs to be on the form —
the screen naming it is never enough. Startup refuses anything else
(`CRADLE-DECISIONS.md` #101). The Screen Assistant holds those reads because the form
declares them — grant nothing to it, and nothing extra to the System Administrator. It reads
only for the person asking, intersected with what they may see (#104): keep each read
row- and column-restricted as it is for people (`permissions.filter_for`, `project`), and the
assistant can never show a person more than their own screens would.

When the person saves a form the assistant filled, the save service reports it — inside its
own `@transactional` save, once, as the person saving, with the values it saved:

```python
from agent.screens.submit import record_submit

record_submit(principal, fill_id, {"labour_hours": hours, "price": price})
```

What they changed becomes a lesson, except `never_teach` fields (`CRADLE-DECISIONS.md` #102).
It raises for someone else's fill or a second report, rolling the save back.

## Documents a seat knows

The Screen Assistant's help comes from the project's manual. Name it, and any other
documents a kind of seat should know, in `agent/knowledge.py` — the project's file:

```python
KNOWLEDGE = {"screen_assistant": ["docs/manual"], "garage:ap_clerk": ["docs/supplier-policy.md"]}
```

Cradle indexes each section in the app's PostgreSQL (pgvector) and keeps it current, and
each such seat gets `search_documents` and `read_document` to look things up in them — only
in its own (`CRADLE-DECISIONS.md` #103, #107; `docs/reference/AGENT-RUNTIME.md` →
"Documents a seat knows"). Set `EMBEDDING_MODEL` to search by meaning; without it a seat
reads the contents and opens sections by name. The index is not memory: never write what
an agent learns there, and never load documents into HippoDb. Write each section so it
stands alone, in the language people will ask in. A container that copies only `backend/`
sets `KNOWLEDGE_ROOT`.

## Running agents on events

**Reactions are agents' work.** Do not add a plain-code event subscriber, an
outbox worker or a project job to send notifications or react to business events
— an agent seat does it: subscription, an `external` capability, a pile for what
is still waiting (`docs/reference/EVENT-DRIVEN-WORK.md` §13, `CRADLE-DECISIONS.md`
#60). The job runner holds Cradle's own housekeeping only.

Agent seats work on the business events their managers subscribe them to
(`docs/reference/EVENT-DRIVEN-WORK.md`). With an LLM key configured, startup
installs Cradle's reference handler (`agent/runtime/seat_handler.py`,
`docs/reference/AGENT-RUNTIME.md`): each seat's SDK agent, on the seat's own
fabric, model `SEAT_MODEL`. A project replaces it by installing its own with
`agent.seats.runtime.install_handler(handler)` at import, before the app starts —
the reference never replaces one already installed. A handler receives a
`SeatWork` — the seat, the case it was woken for (ids only, never the event body), the agent's principal, and `work.call(tool, **args)`,
which runs through the gate like any tool call. A project script that sets up its
agent seats sets each one's memory instructions beside its job, as the person who
manages it: `agent_seats.set_agent_memory(principal, seat_id, {"remember": …,
"never_remember": …, "link_to": …, "look_first": …})` (`org_agent:set_memory`,
`CRADLE-DECISIONS.md` #106) — drafted from AGENT.md §6 and approved per agent; leave a
seat with none rather than inventing them. Write a seat's job description
as the work, never as its permissions: every turn the agent is told what it may do,
its limits and budget, from the database (`CRADLE-DECISIONS.md` #86), so write each
limit's description as the sentence a person would say ("Purchase orders up to
50,000; a larger one goes to the Storekeeper"). Read the record by its id
first; never trust an event's contents. Call `work.renew()` during long runs to
keep the claim. Capabilities with outside effects must refuse an exact repeat
for the same case: a claim stops two runs at once, not a retry after a crash.

Events can be lost, so every subscription a seat really depends on should name a
**pile**: `@pile("invoice:unmatched")` (`agent/seats/piles.py`) declares a
read-only, bounded query returning `(id, in this state since)` for the records
waiting for that kind of seat; it receives the seat's principal, so keep to its
rows. The sweep job re-wakes seats from their piles and raises a `stuck` item
when a case waits longer than the subscription allows. It leaves alone a case the
seat has handed to someone else — a person, while the item its run left is open,
or someone outside, until the time the agent gave with `wait_for_outside_reply`
(`CRADLE-DECISIONS.md` #69). So a pile can stay "records not yet done": never
filter out cases waiting on a person yourself.

When an agent's work needs something its world may lack — a labour list, a rate,
a supplier's terms — declare the gap topics you expect beside your piles:
`declare_gap("labour_list", "The standard labour list: operations, hours and rates.")`
(`agent/seats/gaps.py`). Agents are told them and report a gap with `report_gap`,
once, to their owner, counted on every repeat (`docs/reference/INBOX.md` §4,
`CRADLE-DECISIONS.md` #88). Read your agents' gap reports: they are requirements.

The case view (`/api/process/cases/invoice:4471`) shows a case only as far as
its record would be shown. For a resource with row filters, declare how to load
one record with `@case_record("invoice")` (`agent/authz/records.py`): a
read-only function of the connection and the id returning the record as a
mapping, or `None`. Without one, a row-filtered person is refused every case on
that resource — safe, but useless to them.

## Verifying invited emails (multi-tenant projects)

A project whose AGENT.md §10 says `**Tenancy:** multi` admits people to a tenant
by invitation, and only once **the project** has verified their email
(`docs/reference/AUTHORIZATION.md` §3, `CRADLE-DECISIONS.md` #53). Cradle sends no mail
and picks no method. Install the check at import:

```python
from agent.authz import tenancy

def _verified(user_id: str, email: str) -> bool:
    ...  # True only once this user proved they control this address

tenancy.install_email_verifier(_verified)
```

When the verification completes (the link is clicked, the code entered), call
`POST /api/me/invitation` for the person — or let their next sign-in do it. Never
join someone to a tenant any other way, and never return `True` without a proof:
an unverified address lets whoever registered it first into the inviting tenant.
`make audit` Task 11 fails a multi-tenant project with no verifier installed.

## Setting up agent seats by conversation

Managers set up and change agent seats by talking to a setup assistant
(`docs/reference/VIRTUAL-EMPLOYEES.md` §4). With an LLM key configured, startup
installs Cradle's reference (`agent/runtime/assistants.py`, model
`SETUP_ASSISTANT_MODEL`); a project replaces it with
`agent.setup_assistant.install(assistant)` at import. An assistant is a callable `(SetupContext, turns) -> Reply`: the context lists what
the seat has and what it could be given (`delegable`, `subscribable`, `piles`);
the reply carries text, suggested replies and at most one proposal, whose kinds and
fields are in `services/agent_seats/_proposals.py` — including `describe`, a new job
description for the seat (`CRADLE-DECISIONS.md` #66), and `memory`, its memory
instructions (#106) — linking only to the kinds `context.anchors` lists, the others named
in `missing`. The context's `pending` holds the
proposals the person accepted in this conversation but has not applied yet: treat
them as done and never propose one again (`CRADLE-DECISIONS.md` #70). Propose only from the context;
anything else is dropped before the client sees it. Never let an assistant call a
capability itself: the person applies each proposal through the seat endpoints.

## The organization's day

Ask `agent/business_time.py` for "today" and "now" — never `date.today()`,
`datetime.now()` or SQL `current_date`, which give the server's or UTC's day.
It reads `BUSINESS_TIMEZONE`, the zone agent budgets, schedules and what agents are
told the time is already use; cut a day in SQL with
`(<ts> AT TIME ZONE <business_time.zone_name()>)::date`. One zone for the
deployment (`CRADLE-DECISIONS.md` #71, #72).

## Lists are paged

Every capability that returns a list of records takes a `PageRequest` and returns a
`Page` — `{"items": [...], "next_cursor": str | None}` — through `agent/paging.py`
(`CRADLE-DECISIONS.md` #78); its route takes `page: PageRequest = Depends(page_params)`
(`agent/routes/_paging.py`) for `?limit=` (default 50, at most 200) and `?cursor=`.
Paging is keyset: name the sort columns once, as `(sql_expression, postgres_type)`
pairs, ascending, never NULL (`COALESCE`), ending with the id; then

```python
_BY_NAME = (("w.name", "text"), ("w.id", "uuid"))

rest, rest_params = paging.tail(_BY_NAME, page)
cur.execute("SELECT w.id, w.name" + paging.sort_keys(_BY_NAME)
            + " FROM widgets w WHERE w.tenant_id = %s" + rest, (tenant, *rest_params))
return paging.page_of(cur.fetchall(), page, paging.row_key, _shape)
```

Newest first is an ascending key too: `("-extract(epoch FROM created_at)", "numeric")`.
Filter by row restrictions inside the query, before paging, so a page never reveals
how many rows are hidden. Add `total` only where a screen shows a count. A list built in
Python pages with `paging.page_list`. Never return a bare list from a list endpoint,
and never cap one silently with a `LIMIT`.

## Changing the database schema

A **new** table may go in its module's baseline `init_schema` DDL. A change to a table
that **already exists** — a column, a widened `CHECK`, an index — is a new numbered file in
`agent/migrations/project/` (a project's own sequence, from `0001`; `agent/migrations/`
itself is Cradle's), never an edit to the baseline `CREATE TABLE`: existing databases skip
that statement, so the edit would reach fresh databases only. Never edit or delete a
migration once applied; startup refuses either. Rules: `agent/migrations/README.md`.

## Static analysis

See root `CLAUDE.md → Static analysis` and `docs/protocols/STATIC-ANALYSIS.md` for the mandatory
per-sub-task gate. `ruff` now also runs mccabe (`C90`, `max-complexity = 10`) — a function
that fails this check is failing the same gate a lint error would, not a separate step.

## Authorization

Every tool except the memory tools is backed by a capability (`make audit` Task 9f): a
`CustomTool`'s `handler` is a `@requires` function — a service function, or the tool's own
function in `toolkits/` — and an SDK `BaseTool` in `toolkits/` calls one from `execute`.

Every public function in `services/` (and every tool in `toolkits/`) is a **capability**:
it takes `principal: Principal` as its first positional parameter and carries
`@requires("<resource>:<action>")`. Both are enforced at import time, so a function that
forgot either fails the build rather than shipping unprotected. Capabilities raise domain
exceptions, never `HTTPException` — the adapter translates.

The full model, and why enforcement lives in the service layer rather than at the route or
in the database, is `docs/reference/AUTHORIZATION.md`.

A route that needs the caller takes `principal: Principal = Depends(get_principal)`
(`agent/routes/identity.py`) and hands it to the service. Never build a `Principal` in a
route from token claims yourself: its tenant and permissions come from the database, through
the cache, and a `NotPermitted` from the service becomes a 403 without any handler code.

`@requires` also **emits an event on every call**, succeeded or failed (a denial included),
with the return value as its body. The bus re-checks every subscriber's current permissions
on every delivery, so a body never reaches someone who could not have queried it — which
only holds because **every subscription goes through `bus.subscribe(Subscription(...))`**.
Never hand a subscriber events any other way.

A service that writes to the database is `@transactional` (`agent/transactions.py`) and
reads its connection with `transactions.connection()`. The decorator commits on return,
rolls back on raise, and releases the events emitted inside only after the commit — so a
rollback never publishes a success that did not happen. Don't commit by hand inside one.

**Never call a model inside a unit of work once it has a connection.** A unit takes its
connection on the first `connection()` call, so call the model — or anything slow and
external — before your first query, or between two short transactions; never while
holding a lock. `post_message` and `converse` show both shapes (`CRADLE-DECISIONS.md` #47).

**A capability that calls a model or an outside service says so**: every `risk="external"`
capability does, and any other declares `@requires(..., outside=True)` — a capability that
reads a document with a vision model, say. The gate then runs it with no unit of work
around it and writes its journal entry after it returns; its limits and budgets are still
checked and counted first, in a short transaction of their own, and given back if it raises.
Such a function is **never `@transactional` itself** (`make audit` Task 9g): put its reads
and writes in short `@transactional` helpers called before and after the outside call
(`CRADLE-DECISIONS.md` #63).

### Registering a capability — do this every time you add one

Every function in `services/` and every tool in `toolkits/` must exist in the database
before any principal can be granted it. That registry is generated from the code, never
written by hand:

1. **Decorate it.** `@requires("<resource>:<action>", risk="read|write|irreversible|external")`.
   The key is the capability's *identity* — it is what a group grants and what the registry
   stores, and it outlives renames of the Python function. Omitting `risk` means
   *most restrictive*, so the capability is closed to agents until someone classifies it
   deliberately. If the capability acts on one record, add `entity="<param>"` naming the
   parameter holding its id, or `entity_from_result="<field>"` if it *creates* the record.
   If the audit trail should keep any return-value fields, list them in
   `audit_fields=(...)` — the default keeps none, deliberately. If an agent's
   limits should be able to count it — a payment total, messages sent — declare
   `ledger={"<metric>": "<argument>"}`: every agent call then adds that argument
   to the metric's day, week and month totals, readable in a condition as
   `week.<metric>`. A number instead of an argument name counts calls:
   `ledger={"messages_sent": 1}`. Every agent call already adds 1 to the built-in
   `calls` metric — never declare `calls` yourself (`CRADLE-DECISIONS.md` #65).
   A condition that needs the database — "a supplier on record" — reads a fact the project declares with `@fact`
   (`agent/authz/facts.py`): a read-only function of the connection and the
   call's arguments. If its value comes from a column some people cannot see, it
   says so, as `@fact("po_value", reads=("stock.cost_price",))`. A rule naming it
   is then refused to them, since trying it with different numbers would reveal the
   value (`CRADLE-DECISIONS.md` #110). If an action also touches other records — invoices added to
   a payment run — declare `related={"invoice": "invoice_ids"}`, so the case
   journal entry shows in each of their histories. Every successful non-read call
   on a declared `entity` is journalled automatically, in the action's
   transaction. An `external` capability that must always wait for a person when
   an agent calls it — whatever a manager would pre-authorize — declares
   `preauthorizable=False` (`AUTHORIZATION.md` §5). A capability whose corrections at
   approval are about the case, never a lesson — an amount, a quantity — declares
   `learns=False`: a person's correction is still kept, never taught to the agent
   (`CRADLE-DECISIONS.md` #96).
2. **Run `make register-functions`.** It walks `services/` and `toolkits/`, reads the
   declarations out of the AST, and regenerates `backend/agent/authz/registry.json`
   together with the events each capability emits. The entry records `entity`,
   `entity_from_result` and `audit_fields` too, so all three must be literals, and
   its `description` is the docstring's first paragraph: write that paragraph for an
   administrator deciding whether to grant the capability.
3. **Commit the JSON in the same commit as the code.** A new entitlement is a reviewable
   change, not a side effect — the reviewer should see it in the diff.

The backend reconciles that file into `system_functions` and `system_events` at startup:
new capabilities are inserted, changed ones updated, and ones no longer in the code are
**retired rather than deleted**, so their grants survive as visible stale configuration
instead of being cascaded away by a deploy.

`make audit` fails when the registry and the code disagree, so forgetting step 2 breaks
the build rather than shipping an unregistered capability.

- **Never hand-edit `registry.json`.** It is generated; your edit is the next thing lost.
- **Never register a capability that does not exist in code.** The reconciler will retire it.
- A capability key must be a **string literal** — the registry is built by reading the
  source, not by importing it, so a key computed at runtime cannot be resolved.

## Testing

Mirrors the `agent/` tree 1:1: `tests/routes/`, `tests/authz/`, `tests/services/`,
`tests/toolkits/`. A
service function with no FastAPI dependency is the cheapest thing in this codebase to unit
test — that's the main reason to extract one once logic is reused or grows. 80% coverage on
`agent/` remains mandatory (root `CLAUDE.md`).

**Cradle's own tests declare only `example_` names.** Capabilities, piles, facts and case
records are global registries that refuse a name declared twice, and a project's tests load
its services beside Cradle's fixtures. So every name a test under `tests/` declares — a
fixture's or a test's own — starts `example_` (`example_invoice:read`), and a project's never
does; `tests/test_test_names_are_reserved.py` fails otherwise (`CRADLE-DECISIONS.md` #64).
A project's own tests of its own services use its real names.

## What NOT to Do

- Adding a new route as another closure inside `server.py`'s `create_app()`, or editing
  `server.py` at all → give it its own `routes/<domain>.py` with a module-level `router`;
  startup includes it.
- A new `routes/<domain>.py` written as `def create_router(settings, handler): ... @router.get
  def foo(): ...` with route bodies nested inside the factory → write handlers as top-level
  functions using `Depends(...)` from `agent/routes/dependencies.py`. Nested closures' branches
  sum into the enclosing function under ruff's mccabe check — this is how `create_app()` failed
  its own complexity gate in the first place.
- Adding a new tool's implementation inline in `tools.py` → give it its own
  `toolkits/<domain>.py`; `tools.py` only holds the registry mechanics.
- `HTTPException` raised from inside a `services/` function → services raise domain
  exceptions; only the route layer translates to HTTP.
- A route handler with business logic beyond parse-call-shape → extract to `services/`.
- Retrofitting already-small, single-responsibility modules (`fabric.py`, `db.py`, `auth.py`,
  `settings.py`) into `routes/`/`services/` just to "follow the pattern" — this convention is
  for the two surfaces that were actually growing unbounded, not a rewrite mandate.
- A function with more than ~4 positional/keyword arguments → bundle into a Pydantic model
  or dataclass instead of adding a fifth parameter.
