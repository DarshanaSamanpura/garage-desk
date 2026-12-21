# Cradle Core Development Plan — Authorization framework (phase 1: human principals)

**Source:** `docs/reference/AUTHORIZATION.md`, settled across the 2026-09-27/28 design sessions — **not** `AGENT.md`, which stays `brd_status: pristine` and describes a future downstream agent, not this template's own roadmap. Branch `auth_framework`, cut from `pg_migration`. The previous plan is archived at `docs/plans/postgres-migration.md`.
**Plan written:** 2026-09-28.
**Status legend:** 🔴 todo · 🟡 in progress · 🟢 done · ⚪ deferred

> **Archived — complete.** All eleven major tasks green as of 2026-09-29, on
> branch `auth_framework`. This is the finished plan for the authorization
> framework's first phase (human principals); agent principals and what depends
> on them are listed as out of scope below and in `docs/reference/AUTHORIZATION.md` §10.

This file is **not tracked in Cradle Core** (local `.git/info/exclude`) — it is a per-project working document, and this repo ships the template, not a plan. `make hq-sync` reads it from the working tree regardless.

Note for `hq_report.py`'s parser: every `Goal`, `Status` and `- N.N` sub-task line is a single physical line. Wrapping one breaks the line-based parser. Long lines are intentional.

---

## Overview

Eight major tasks delivering the framework end to end **for human principals**. That is one past the usual ceiling, deliberately: the HTTP surface (Major Task 6) is what the separate frontend phase consumes, and folding it into the decision engine would hide a real deliverable inside another task's sub-tasks. Agent principals, the tool adapter and special-agent gating are deliberately excluded: they depend on the multi-agent architecture, which is a later phase. Nothing is left half-built as a result — every authorization level works for humans, and an agent slots in later as another principal kind, because `effective(buddy) = effective(owner)` is one resolution rule rather than a parallel mechanism.

Order: the decorator and principal type come first because everything hangs off them; the schema next because the registry and the decision engine both need it; the registry before the decision engine because entitlements must exist before they can be resolved; events after the decorator that emits them; the build gates once there is something to check; docs last, when the shape is final.

**Revised 2026-09-29:** Major Task 5b was inserted after Task 5 shipped, when the developer revised the event design — data in the body, authorization enforced at delivery (`DECISIONS.md` #4). It is a rework of Task 5 rather than a new concern, which is why it is numbered 5b rather than renumbering 6–8. Major Task 5c followed for the same reason: per-delivery permission resolution was correct but too costly at event frequency (`DECISIONS.md` #5).

**Cradle ships no business domain**, so there are no real service functions to protect. The framework is exercised by a fixture domain under `backend/tests/`, and the template ships the mechanism plus the instructions for using it — not example business services.

---

## Major Task 1: The service layer foundation — `Principal`, `@requires`, package structure

**Goal:** a service function can declare an entitlement and receive a principal, and the machinery to enforce that exists and is tested, independent of any database.
**Docs affected:** `backend/CLAUDE.md` (folder structure changes from `<domain>_service.py` to a package per domain; the registration instruction itself lands in Major Task 3).
**Status:** 🟢 done
**Estimated commits:** 1

### Sub-tasks
- 1.1 🟢 Add `backend/agent/authz/principal.py` — a frozen `Principal(id, kind, owner_id, tenant_id)` dataclass, with `kind` typed as `Literal["human", "agent"]` so the agent case exists in the type from day one even though nothing constructs one yet.
- 1.2 🟢 Add `backend/agent/authz/capabilities.py` — the `@requires("<resource>:<action>")` decorator, which for now records the declaration and enforces that the wrapped function's first parameter is a `Principal`; the authorization call lands in Major Task 4 and emission in Major Task 5.
- 1.3 🟢 Create `backend/agent/services/__init__.py` and establish the package-per-domain layout (`services/<domain>/queries.py`, `commands.py`, `projections.py`) — structure and conventions only, no business domains.
- 1.4 🟢 Add a fixture domain under `backend/tests/fixtures/services/` for the suite to exercise the framework against, since the template ships no real service functions to protect.
- 1.5 🟢 Update `backend/CLAUDE.md`'s folder-structure section, which currently prescribes `services/<domain>_service.py` and would otherwise contradict what ships.
- 1.6 🟢 Run the static-analysis loop (ruff → mypy → bandit) on every file touched, then write the tests.

### Done when
A fixture service function decorated with `@requires` and taking a `Principal` first is importable and covered by tests; a function missing that parameter fails at import; `backend/CLAUDE.md` describes the layout that actually exists. **Met** — 37 tests, 100% coverage on all three `authz/` modules, 329 passing overall, ruff/mypy/bandit clean. Two naming corrections made during implementation: the package is `agent/authz/` not `agent/auth/`, because `agent/auth.py` already exists for JWT and bcrypt and a package would have shadowed it and broken register/login; and the decorator lives in `capabilities.py` not `requires.py`, so the module is not shadowed by the function the package re-exports.

---

## Major Task 2: Schema — principals, groups, functions, restrictions

**Goal:** the six authorization tables exist, are created idempotently at startup alongside `users`/`sessions`, and carry the tenancy dimension from the first commit.
**Docs affected:** `docs/reference/AUTHORIZATION.md` §3 if the schema shifts during implementation.
**Status:** 🟢 done
**Estimated commits:** 1

### Sub-tasks
- 2.1 🟢 Decide and record whether `init_schema`'s idempotent DDL still suffices — the "no migration framework" decision was justified by two tables and this takes it to eight with real relationships, so it is a genuine re-evaluation point rather than a formality (see Notes/risks).
- 2.2 🟢 Extend `backend/agent/db.py`'s `_SCHEMA` with `system_functions`, `groups`, `group_functions`, `principals`, `principal_groups` and `data_restrictions`, every statement `IF NOT EXISTS`-idempotent as the existing two are.
- 2.3 🟢 Add `system_functions.kind` (`service` | `tool`) and the `system_events` catalog table, because not every capability is a service function — a PDF generator, an image interpreter or OS access needs granting and auditing without touching any business entity.
- 2.4 🟢 Add nullable `tenant_id` to `principals`, `groups` and `data_restrictions`, so single-tenant projects ignore it while the column exists from the start rather than being retrofitted into every decision later.
- 2.5 🟢 Reconcile `principals` with the existing `users` table — decide whether a human is a row in both, or whether `users` becomes a view over `principals`, because duplicating identity across two tables is exactly the drift this framework exists to prevent.
- 2.6 🟢 Add `jsonb` `CHECK` constraints validating the shape of `denied_columns` and `row_predicate` on write, so a malformed restriction is rejected at the boundary rather than failing open at evaluation.
- 2.7 🟢 Write tests against the real container including a genuinely multi-tenant case — an optional dimension is an under-exercised one, and tenant-isolation bugs are the worst kind to find late.

### Done when
All six tables are created by a fresh backend startup against an empty database, the `jsonb` constraints reject a malformed restriction, and the suite has a multi-tenant case that would fail if tenancy were ignored in a query. `system_events` exists and `kind` distinguishes a service capability from a tool. **Met** — seven tables (six plus `system_events`), 22 schema tests, 351 passing overall at 98.6%. Both deferred decisions resolved: `principals` shares an id with `users` rather than holding a foreign key, so nothing alters an existing table and idempotent DDL still suffices; principal rows are created at registration and ensured at login, so deployments predating the framework self-heal without a backfill.

---

## Major Task 3: The function registry and its reconciliation

**Goal:** every service function is registered in the database, drift between code and registry is a build failure, and a rename never silently drops a grant.
**Docs affected:** `backend/CLAUDE.md` (the "Registering a capability" instruction), `Makefile` (a `register-functions` target).
**Status:** 🟢 done
**Estimated commits:** 1

### Sub-tasks
- 3.1 🟢 Add `backend/scripts/register_functions.py` — walks both the `services/` and `toolkits/` trees, collects every `@requires` declaration by AST scan, and writes `backend/agent/authz/registry.json` deterministically sorted so the diff is reviewable.
- 3.2 🟢 Add a `register-functions` target to the `Makefile`, alongside `seed`, which it deliberately resembles.
- 3.3 🟢 Add `backend/agent/authz/registry.py` with a pure `reconcile(desired, existing) -> Reconciliation` returning to-insert / to-update / to-retire and touching no database, mirroring `seed_load.concepts_to_load`'s testable shape.
- 3.4 🟢 Key reconciliation on the entitlement (`employee:read`) and never the Python function name, so a rename is an update to the implementation path rather than a delete-plus-insert that drops every grant pointing at it.
- 3.5 🟢 Implement retire-not-delete: a function absent from code gets `retired_at` set and is denied to every principal, while its grants survive as visible stale configuration rather than being cascaded away by a deploy.
- 3.6 🟢 Wire reconciliation into the FastAPI lifespan after `init_schema`, with `ON CONFLICT` idempotency so concurrent replica startups do not race, and refuse to start when `functions.json` is missing or unparseable.
- 3.7 🟢 Generate the event catalog in the same pass: each capability keyed `employee:read` yields `employee.read.succeeded` and `employee.read.failed`, reconciled into `system_events` by the same retire-not-delete rule, plus explicitly declared system events with no capability behind them.
- 3.8 🟢 Add the "Registering a service function" instruction to `backend/CLAUDE.md` — decorate, run `make register-functions`, commit the JSON in the same commit, never hand-edit it.

### Done when
Adding a decorated function and running `make register-functions` produces a reviewable JSON diff; a restart reconciles it into `system_functions`; renaming the Python function leaves grants intact; removing it retires rather than deletes; and a missing `functions.json` refuses startup. **Met** — 23 registry tests, 374 passing, 100% coverage on every authz module. The manifest is `agent/authz/registry.json` rather than `agent/services/functions.json` as planned: it now spans `toolkits/` as well as `services/`, so owning it from `services/` would have been misleading.

---

## Major Task 4: The decision engine — all four levels

**Goal:** `authorize(principal, function, args)` answers levels 1 and 2, and the projection and predicate helpers answer levels 3 and 4, with the composition semantics exactly as designed.
**Docs affected:** `docs/reference/AUTHORIZATION.md` §3 if composition proves subtler in practice.
**Status:** 🟢 done
**Estimated commits:** 1

### Sub-tasks
- 4.1 🟢 Implement effective-entitlement resolution as the union of functions across all the principal's groups, resolved per call rather than cached, so a revoked membership takes effect on the next request with nothing to invalidate.
- 4.2 🟢 Implement restriction composition — least-restrictive across groups, so if any group permits `salary` the principal sees it — with principal-scope restrictions applied afterwards and able only to tighten.
- 4.3 🟢 Implement the level-3 projection helper, so a service returning employee rows strips columns the principal may not see centrally rather than each service remembering to.
- 4.4 🟢 Implement the level-4 predicate compiler, translating the constrained `{field, op, value}` shape into parameterised SQL with an enumerated operator set and never string interpolation.
- 4.5 🟢 Make unknown or unparseable restrictions deny rather than pass, so a typo surviving the `CHECK` constraint still fails closed at evaluation time.
- 4.6 🟢 Wire `@requires` to call `authorize` and raise a domain exception — never `HTTPException`, which is a `routes/` concern — leaving each adapter to translate it into a 403 or a tool-error shape.
- 4.7 🟢 Test every composition case explicitly, especially the one most likely to be got wrong: a principal in two groups where one restricts a column and the other does not.

### Done when
A fixture principal in multiple groups resolves to the union of their functions; a column denied by one group but permitted by another is visible; a principal-scope restriction tightens it away; a row predicate compiles to parameterised SQL; and an unparseable restriction denies. **Met** — 46 new tests, 424 passing at 98.7%. Two refinements the implementation forced: only the groups that actually *grant* a resource vote on its restrictions (otherwise joining any unrelated group loosens them, and a restricted-viewer group stops restricting), and row filters are modelled as OR-of-conjunctions plus a required conjunction rather than one flat AND, because that is what least-restrictive-across-groups actually produces.

---

## Major Task 5: The event bus and the audit sink

**Goal:** every authorized call emits an event on success and failure, in-memory by default and Redis Streams when configured, with audit as one subscriber persisting to PostgreSQL.
**Docs affected:** `backend/.env.example` (`EVENT_BUS`, `AUDIT_SINK`), `docker-compose.dev.yml` (a Redis service), `docs/reference/AUTHORIZATION.md` §7.
**Status:** 🟢 done
**Estimated commits:** 1

### Sub-tasks
- 5.1 🟢 Define the `EventBus` protocol and the event shape — actor, action, entity type, entity id, outcome, timestamp, tenant — carrying **references, not record contents**, so the bus is structurally incapable of leaking around levels 3 and 4.
- 5.2 🟢 Implement the in-memory adapter: single-process, bounded queue, drained by a background task, redelivering on subscriber failure so development exercises the same at-least-once contract Redis imposes.
- 5.3 🟢 Implement the Redis Streams adapter (`XADD`/`XREADGROUP`, consumer groups, `MAXLEN` cap) — explicitly not Pub/Sub, whose fire-and-forget delivery loses audit records whenever the audit subscriber is down.
- 5.4 🟢 Add `make_event_bus(settings)` selecting on `EVENT_BUS=memory|redis`, following `make_handler`'s existing factory pattern in `agent/chat.py` rather than inventing a second one.
- 5.5 🟢 Emit from `@requires` after the wrapped call returns or raises, publishing **after** any commit so a rolled-back transaction never produces a phantom event, and logging loudly when publication fails so a broken bus is distinguishable from a quiet period.
- 5.6 🟢 Implement the `AuditSink` protocol with an append-only PostgreSQL default selected by `AUDIT_SINK`, subscribing to the bus like any other consumer.
- 5.7 🟢 Add Redis to `docker-compose.dev.yml` with a healthcheck, and state in `.env.example` that the in-memory bus is single-process and therefore unsuitable for multiple workers or replicas.

### Done when
A fixture service call emits one event on success and one on failure; both adapters pass the same contract test suite; a subscriber raising an exception causes redelivery on both; the audit sink persists to PostgreSQL; and `make dev` still needs no Redis. **Met** — 81 new tests, 505 passing at 98.5%, the eight-test bus contract run against both adapters (Redis via testcontainers). Three things the implementation added: `@requires` gained `entity="<param>"`, because the entity id is the one argument an event may carry and guessing it would eventually put record data on the bus; a denial emits a `failed` event too, since who was refused is what an audit trail is for; and `publish_after_commit()` covers callers composing capabilities into one transaction — held successes are discarded on rollback, failures still published. The bus lives in `agent/events/`, not `authz/`, because Buddy subscriptions will consume it without touching a permission. Fixing emission also exposed an order-dependent test: `test_capabilities.py` only passed when nothing imported the fixture domain first, now isolated properly.

---

## Major Task 5b: Event envelope, data in the body, delivery-time enforcement

**Goal:** events carry the caller's projected return value in a header/body envelope, and the bus enforces the subscriber's current permissions on every delivery, so carrying data never becomes a way around levels 3 and 4.
**Docs affected:** `docs/reference/AUTHORIZATION.md` §7 (revised 2026-09-29 — the "As built" section flips to describe the rework), `docs/decisions/DECISIONS.md` #4, `backend/CLAUDE.md` (the Authorization section's emission paragraph and `@transactional`).
**Status:** 🟢 done
**Estimated commits:** 1

### Sub-tasks
- 5b.1 🟢 Replace the flat `Event` with a header/body envelope (`schema`, `id`, `type`, `capability`, `outcome`, `occurred_at`, `actor`, `tenant_id`, `correlation_id`, `source`, `entity`, `failure` in the header; the serialized return value in the body), with a serialization contract for dataclasses, Pydantic models, dicts, lists, `Decimal` and datetimes — an unserializable result emits an empty body and logs, never failing the call.
- 5b.2 🟢 Add `entity_from_result=` alongside `entity=` so a capability that creates a record (a transfer) references the created id, and carry a per-request `correlation_id` so nested capability calls are traceable as one request.
- 5b.3 🟢 Give subscriptions an owner — `bus.subscribe(Subscription(name, owner, handler, event_types))` — refusing at subscribe time, with a reason, when the principal lacks levels 1–2 for the event's capability; system subscribers such as audit run as a declared system principal.
- 5b.4 🟢 Add one shared delivery step used by both adapters, run per subscription just before the handler: resolve the subscriber's current permissions, skip (acknowledge for that subscription only) when level 1, 2 or 4 denies, otherwise deliver a copy with level-3 columns stripped — never modifying the stored event.
- 5b.5 🟢 Add an in-Python evaluator for row predicates alongside the SQL compiler, sharing the operator set and the fail-closed rule, so a row in an event body is judged exactly as the same row in a table would be.
- 5b.6 🟢 Put an allow-list transformer between the bus and the audit sink: header and entity reference by default, plus body fields a capability explicitly lists, so a new return-value field never reaches the append-only log unless someone decided it should.
- 5b.7 🟢 Replace the hand-written `publish_after_commit()` with a `@transactional` aspect that owns the commit and releases held events after it, with the same discard-successes-keep-failures semantics.

### Done when
A fixture capability's return value arrives in the event body; two subscribers to the same event receive different views — one full, one with `salary` stripped — while a third, excluded by a row predicate, is skipped without affecting the other two; revoking a subscriber's group stops delivery on the next event with nothing re-subscribed; a subscription the principal is not entitled to is refused at subscribe time; the audit row holds only allow-listed fields; and both bus adapters pass the extended contract suite. **Met** — 612 passing at 98.8% (107 more than Task 5), the bus contract now 14 tests run against both adapters, and the end-to-end case running against real groups and restrictions in PostgreSQL through the real resolver. What the implementation settled: a test runs every row-predicate operator, NULL cases included, through both the new Python evaluator and the SQL compiler against PostgreSQL, because the two disagreeing would be exactly the leak this task exists to prevent; tenant isolation is enforced at delivery whatever the grants say; a failed permission lookup raises inside the delivery attempt so an outage is retried rather than read as a denial; a list body whose every row is filtered out is skipped rather than delivered empty, since "someone listed records you cannot see" is itself a disclosure; and the audit record gained `result_count`, because how many rows came back is what reveals a bulk pull. `audit_log` changed shape in place rather than by migration — safe only because Task 5's version was never released; a dev database that ran commit `e608980` in per-user mode needs `DROP TABLE audit_log`. Known limits, documented in `AUTHORIZATION.md` §7: a paginated wrapper body fails closed for row-filtered subscribers, and column stripping is top-level only. `agent/transactions.py` touches the pool outside `services/`, so Task 7.1's isolation check needs it on the exemption list.

---

## Major Task 5c: In-memory permissions, invalidated by the database

**Goal:** resolving a principal's permissions costs no query in the steady state — every event delivery and every request would otherwise re-derive them — while a revocation still takes effect within milliseconds of its commit.
**Docs affected:** `docs/reference/AUTHORIZATION.md` §2 and §7 (resolution is cached, invalidated on change), `docs/decisions/DECISIONS.md` #5, `backend/.env.example` (`AUTHZ_CACHE_SIZE`, the PgBouncer caveat).
**Status:** 🟢 done
**Estimated commits:** 1

### Sub-tasks
- 5c.1 🟢 Add triggers on `principal_groups`, `group_functions`, `data_restrictions` and `system_functions` that `pg_notify('cradle_authz', …)` after every change — `principal:<id>` when one principal is affected, `*` when a group or capability is — so every writer, hand-typed SQL included, invalidates without remembering to. Group deletion is covered by the cascades, whose row triggers fire.
- 5c.2 🟢 Add `agent/authz/cache.py`: a bounded per-process cache of `Permissions` keyed by the principal they belong to, filled on miss, with a generation counter so a lookup that began before an invalidation never stores its stale result.
- 5c.3 🟢 Add `agent/authz/listener.py`: one thread and one dedicated autocommit connection per process running `LISTEN cradle_authz` and evicting on each message; the cache stays **disabled** — every lookup going to the database — until the listener is connected, and is cleared and disabled again the moment the connection fails, because a notification missed while disconnected is gone.
- 5c.4 🟢 Wire it in the lifespan for per-user mode: the event bus resolves through the cache, the cache is on `app.state` for Task 6's request-time resolution, `AUTHZ_CACHE_SIZE=0` turns it off entirely, and shutdown stops the listener after the bus drains.
- 5c.5 🟢 Test against real PostgreSQL: each trigger's payload, eviction end to end through the listener, the generation race, disabled-until-connected and disabled-on-loss, and the 5b revocation case still passing with the cache in the path.

### Done when
A second delivery to the same subscriber issues no permission query; removing a principal from a group evicts it within a notification's latency, so the next delivery is judged on the new permissions; a lookup racing an invalidation does not store its result; with the listener's connection killed the cache is empty and bypassed until it reconnects; and every existing test still passes. **Met** — 666 passing at 98.8%, the listener, server and bus contract suites stable across repeated runs. Five subscriber deliveries plus the subscribe-time check issue zero permission queries once warm; a membership change evicts through a real trigger and listener; killing the listener's backend with `pg_terminate_backend` empties and bypasses the cache until it reconnects. What the implementation added: statement-level `TRUNCATE` triggers, since `TRUNCATE` fires no row triggers; `jsonb` rows into one notify helper rather than per-table trigger bodies; a transaction-scoped advisory lock around both schema scripts, since replicas starting together would race on `CREATE OR REPLACE`; a named listener connection (`cradle-authz-listener`) so it is countable in `pg_stat_activity`; and `app.state.resolve_permissions`, which Task 6's request-time resolution uses. The tests surfaced the design working as intended: a test's own setup writes evict entries as their notifications arrive, so warm-cache assertions wait for invalidations to settle.

---

## Major Task 6: The HTTP surface, read side — principals, entitlements, catalogs, bootstrap

**Goal:** an HTTP request becomes a fully resolved `Principal` at the adapter, and the framework is readable over HTTP, so the frontend phase has an API to build against and an operator can appoint the first administrator.
**Docs affected:** `docs/reference/AUTHORIZATION.md` §6a (not `AGENT.md` §8, which stays pristine in the template) (the adapter and bootstrap), `backend/CLAUDE.md` (the `get_principal` dependency), `Makefile` (`authz-grant`).
**Status:** 🟢 done
**Estimated commits:** 1

### Sub-tasks
- 6.1 🟢 Extend the permission cache to hold the principal's own row — kind, owner, tenant — alongside its permissions, with a trigger on `principals` invalidating it, so a request learns the tenant without a query and a tenant change takes effect immediately (decided 2026-09-29: not in the JWT, where it would outlive a change by up to `JWT_TTL_HOURS`).
- 6.2 🟢 Add a `get_principal` dependency in `agent/routes/` that verifies the JWT through `_require_user`, reads the principal and its permissions through the cache, and returns a `Principal` carrying both — the one place an HTTP request becomes a principal.
- 6.3 🟢 Translate `NotPermitted` into 403 in one exception handler, keeping 401 for unauthenticated — never `HTTPException` from a service.
- 6.4 🟢 Ship the template's first real capabilities in `agent/services/authz_admin/` — `authz:read` for the catalogs — registered in `registry.json` like any project's, so the framework governs its own administration rather than being a special case.
- 6.5 🟢 Add `GET /api/me/entitlements` (the caller's capabilities, denied columns and row filters) and read-only `GET /api/admin/capabilities`, `/api/admin/events`, `/api/admin/groups` and `/api/admin/groups/{id}`, per-user mode only, tenant-scoped.
- 6.6 🟢 Add `make authz-grant EMAIL=… [GROUP=authz-admins]` (`scripts/authz_grant.py`): with database access, creates the admin group holding every `authz:*` capability if missing and adds the user — the only way the first administrator exists (decided 2026-09-29: an operator action, not config or first-to-register).

### Done when
A logged-in user retrieves their own entitlements; the catalogs are listable by a principal granted `authz:read` and 403 for anyone else, 401 without a token; a principal only ever sees its own tenant's groups; `make authz-grant` on a fresh database produces a working administrator; and `make audit`'s route-auth check passes with the new routes. **Met** — 692 passing at 98.9%. The template's four read capabilities are registered and the new `test_the_shipped_registry_matches_the_code` replaces the old empty-registry assertion, so a forgotten `make register-functions` now fails the suite. Every new route passes the route-auth check in per-user mode (`get_principal` joined its indicator list); its one finding, the public single-fabric `GET /api/me`, predates this task — the scanner cannot see which router a route belongs to — and is left for Task 7. Found and fixed on the way: `make register-functions` had been broken since Task 3 (`-m scripts…` from the repo root cannot import `scripts`), and `PermissionCache` defines `__len__`, so an empty cache was falsy and the event bus briefly started with no resolver — caught by the delivery tests. A capability key names exactly one function, so the admin reads are four keys (`authz_capability:list`, `authz_event:list`, `authz_group:list`, `authz_group:read`) rather than one `authz:read`.

---

## Major Task 6b: The HTTP surface, write side — group management without escalation

**Goal:** administrators manage groups, grants, memberships and restrictions over HTTP (decided 2026-09-29: writes ship in the template), and no administrator can use that to give themselves or anyone else more than they already hold.
**Docs affected:** `docs/reference/AUTHORIZATION.md` §6a (the escalation rules), `docs/decisions/DECISIONS.md` #6 (already records writes in the template).
**Status:** 🟢 done
**Estimated commits:** 1

### Sub-tasks
- 6b.1 🟢 Add the write capabilities as `@transactional` services — one key per function, since a key names exactly one: `authz_group:create`, `authz_group:update`, `authz_group:delete`, `authz_grant:add`, `authz_grant:remove`, `authz_member:add`, `authz_member:remove`, `authz_restriction:create`, `authz_restriction:delete` — each emitting and therefore audited, and each locking the group row it changes so two administrators cannot interleave.
- 6b.2 🟢 Add a pure `reach` check: a group is **within your reach** when you hold every capability it grants **and**, for each resource it grants, it hides at least the columns hidden from you and filters rows at least as strictly as you are filtered. The restriction half is necessary because grants compose least-restrictively: joining — or granting into — an unrestricted group would otherwise lift a restriction you are under without adding a single capability.
- 6b.3 🟢 Apply it: granting or revoking a capability requires holding it and the resulting group within reach; retired capabilities cannot be granted; adding or removing a member, deleting a group, or deleting a group restriction requires the group within reach; deleting a principal restriction requires you to be unrestricted on that resource — you cannot lift a restriction you are under.
- 6b.4 🟢 Enforce tenancy on every write — another tenant's group or principal is not found, never forbidden — and let only human principals administer: an agent administering authorization is prompt injection's best target, and agent principals are out of scope for this phase.
- 6b.5 🟢 Validate restrictions on write through the same `Predicate` parser the evaluator uses, returning 422 with the reason, so nothing is stored that the engine would read as deny-all.
- 6b.6 🟢 Add the endpoints — `POST /api/admin/groups`, `PATCH`/`DELETE /api/admin/groups/{id}`, `PUT`/`DELETE …/capabilities/{key}`, `PUT`/`DELETE …/members/{principal_id}`, `POST /api/admin/restrictions`, `DELETE /api/admin/restrictions/{id}` — with 403 carrying the refusal's reason, 409 for a duplicate group name, and a test for every escalation attempt.

### Done when
An administrator creates a group, grants it capabilities they hold and assigns members; every escalation attempt — granting an unheld or retired capability, joining or granting into a group that grants more or restricts less than one is restricted, lifting one's own restriction, crossing a tenant, an agent administering — is refused with 403 and a reason and audited as a failed event; and an invalid restriction is rejected with 422 before it reaches the table. **Met** — 724 passing, the full suite stable across repeated runs; 20 end-to-end tests against the real app, one per escalation attempt, plus 11 pure tests of the reach rule. Found on the way: `resolve()` let one group's second restriction on a resource *replace* the first, the survivor being whichever row the database returned last — nondeterministic, and unsound to build a reach check on. Now every restriction on a group and resource applies, as at principal scope. And the 5b revocation test turned out to race the invalidation window: it now waits for the revocation to reach the cache before publishing, since "within a notification's latency of the commit" is the documented guarantee, not "at the commit".

---

## Major Task 7: The build gates

**Goal:** the invariants this framework depends on are checked mechanically, so violating one fails the build rather than shipping.
**Docs affected:** `docs/protocols/HARDENING-TASKS.md` (Task 9, and Task 5's router exemption), `docs/reference/AUTHORIZATION.md` §8, `backend/pyproject.toml` (`[tool.cradle.authz]`, `single_fabric_routers`).
**Status:** 🟢 done
**Estimated commits:** 1

### Sub-tasks
- 7.1 🟢 (Also resolve Task 5's false positive on the public single-fabric `GET /api/me`, which the file-level scan cannot tell apart from the protected per-user one.) Add the service-isolation check — nothing outside `services/` touches the connection pool directly — with a declarative exemption list in `pyproject.toml` mirroring `[tool.cradle.auth] public_routes`, since `auth_routes.py` legitimately queries before any principal exists.
- 7.2 🟢 Add the principal-parameter check: every public function in `services/` takes a `Principal` first.
- 7.3 🟢 Add the registration check: `functions.json` and the `@requires` declarations agree in both directions.
- 7.4 🟢 Add the risk-floor check, so a declared `risk_class` is never lower than static analysis evidences and a function labelled `read` that reaches a write path or an outbound client fails the build.
- 7.5 🟢 Add the no-`HTTPException`-in-services check — a rule `backend/CLAUDE.md` already states and nothing has ever enforced.
- 7.6 🟢 (Since Task 6 the template ships `services/authz_admin/`, so these checks run against the framework's own code from day one; the skip still matters for projects that remove it.) Make every check skip cleanly when `services/` does not exist, as `check_sse_proxy_buffering` skips without an `nginx.conf`, so they are no-ops in the template and switch on with a project's first service.
- 7.7 🟢 Document all five in `docs/protocols/HARDENING-TASKS.md` and cover each in `backend/tests/test_audit_hardening.py`.

### Done when
`make audit` reports the new checks; each fails against a deliberately broken fixture and passes against a correct one; all five are no-ops on the pristine template; and the exemption list is honoured. **Met** — 764 passing; hardening Task 9 (9a–9e) in `scripts/audit_authz.py`, 38 tests, each gate shown failing on a broken fixture and passing on a correct one, plus a test that the shipped code passes every gate. `make audit` reports only the pre-existing Task 3. Two deliberate departures: 9a checks *adapters* — routes, toolkits, `tools.py` — rather than "everything outside services/", since the framework's own machinery must touch the pool and exempting all of it would have made the list noise; and 9b checks "every public service function carries `@requires`", the stronger form of the principal-parameter rule, which moved `reach.py` to `_reach.py`. Task 5's `GET /api/me` false positive is gone: the route scan is router-aware, with `single_fabric_routers` declared in `pyproject.toml`. Found on the way: `register_functions.collect(agent_dir)` computed module names relative to this checkout's backend/, so it could never scan any other tree — now relative to the scanned tree. "No-ops on the pristine template" no longer applies: the template ships `services/authz_admin/`, which passes every gate.

---

## Major Task 8: Documentation, decisions, and the BRD

**Goal:** the framework is documented where a developer and Claude Code will find it, and the decisions overturning locked rules are recorded rather than implied.
**Docs affected:** `docs/reference/AUTHORIZATION.md`, `AGENT.md` §10, `docs/decisions/DECISIONS.md`, `CLAUDE.md`, `docs/templates/agent-md-template.md`, `backend/tests/fixtures/agent_md_template.md`.
**Status:** 🟢 done
**Estimated commits:** 1

### Sub-tasks
- 8.1 🟢 Change `AUTHORIZATION.md`'s header from "design under review, nothing built yet" to a description of what ships, keeping the rationale sections intact since they are what will be questioned later.
- 8.2 🟢 Fill `AGENT.md §10`'s hard-gate and audit-logging entries, `TBD` since the template was written and answered by this framework, updating the template and fixture copies in lockstep.
- 8.3 🟢 Add `DECISIONS.md` entries for the authorization model and the event bus, each citing what it supersedes.
- 8.4 🟢 Add authorization to root `CLAUDE.md`'s locked decisions, so a future session treats the service layer as the enforcement point rather than reinventing one.
- 8.5 🟢 Re-run `make audit-agent-md` and both suites, and confirm `make dev` still starts with neither Redis nor a database in single-fabric mode.

### Done when
`AUTHORIZATION.md` describes shipped behaviour, `AGENT.md §10` has no `TBD` left in the hard-gates or audit-logging entries, `audit_agent_md.py` reports conformant, and both suites pass. **Met** — 764 backend tests at 98.4% and 152 frontend tests passing; `audit_agent_md.py` conformant; the backend started in single-fabric mode with no database and no Redis, served `/api/health` and the anonymous `/api/me`, and mounted no authorization routes. `AGENT.md §10` asks neutral questions — access and visibility, audit retention, the never-do list — rather than stating framework facts, since a project's `AGENT.md` usually arrives from Luthen Analyst and replaces the skeleton wholesale; the framework facts live in `AUTHORIZATION.md` and `CLAUDE.md`, which survive that swap, and `CLAUDE.md` "From BRD to authorization" maps the client's answers onto groups, restrictions, risk classes and retention. Template and fixture copies match. `DECISIONS.md` #7 and #8 record the base authorization and event designs that #4–#6 refined. `AUTHORIZATION.md` now opens with what ships and closes with what this phase deliberately does not build; §5 stays 🟡 because risk-class enforcement needs agent principals. Not done, because this repo is the template: bumping `phase` in `AGENT.md` (pristine by design) and a phase-completion row in `DECISIONS.md` (#7/#8 serve).

---

## Notes / risks

- **Two decisions are deliberately deferred into implementation**, because they are cheaper to judge with code in front of us than in advance: whether `init_schema`'s idempotent DDL still suffices at eight tables (2.1), and how `principals` reconciles with the existing `users` table (2.4). Both are sub-tasks rather than assumptions.
- **The "no migration framework" decision was justified by two tables.** This takes it to eight, with foreign keys and a schema that keeps evolving as projects add domains. That is a real re-evaluation trigger — the answer may still be "idempotent DDL is fine", but it should be a decision rather than an omission.
- **Redis becomes a dev-stack dependency but not a template one**: the in-memory default keeps `make dev` working with nothing but Python, the same principle that kept single-fabric agents database-free through the PostgreSQL migration.
- **Tenancy is the most likely thing to be got wrong**, because a nullable dimension most projects leave null is a dimension nothing exercises. Sub-task 2.6 requires a multi-tenant test from the first commit for exactly that reason.
- **The branch is stacked.** `auth_framework` sits on `pg_migration`, which has never been pushed. If `pg_migration` is squash-merged during review this branch needs rebasing, and the longer that is left the more expensive it becomes.
- **`make audit` still reports one pre-existing failure** — Task 3, eager conversation title — which the starter cannot satisfy because it has no conversation model. Unrelated to this work and unresolved since the PostgreSQL phase.

## Out of scope for this phase

- **Agent principals and the tool adapter** — they depend on the multi-agent architecture, a later phase. `Principal.kind` is typed for them from the start so nothing needs restructuring when they arrive.
- **Special agents** (reconciliation, data science) and their gating — deferred with the multi-agent work, along with the audited-exception path for their direct database access.
- **PostgreSQL RLS and column `GRANT`s** — the deliberate later backstop, triggered when a principal reaches the database without passing through the service layer. That does not happen in this phase.
- **Cedar or any external policy engine** — `authorize()` is a seam so one can be adopted later; nothing here depends on that choice.
- **Buddy subscriptions to events** — the mechanism ships, but a Buddy creating a subscription from natural language needs agent principals first.
