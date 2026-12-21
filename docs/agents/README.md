# Garage Desk's agents: field notes and the road ahead

A running publication about the agents in this system: what they do, what we learned by
watching them work, and where they should go next. Unlike `AGENT.md`, which is the
specification, this is a notebook. Add to it whenever an agent surprises us. Newest notes
go at the end of each part.

Started 2026-10-17, at the end of Phase 2.

---

## Part 1. How the agents are built today

- **Agents are virtual employees.** Each agent (Intake, Parts, Customer Comms, Customer Care,
  Receivables, Operations Watch) holds a seat on the organization chart, beneath the person
  who supervises it (`AGENT.md` §3, `CRADLE-DECISIONS.md` #17).
- **They act only through the gate people use.** An agent can do only what its supervisor
  delegated, within limits ("a purchase order up to LKR 50,000") and a daily budget of calls.
  Anything risky or that reaches a customer waits in the supervisor's inbox for a person's yes.
- **They wake on their own.** A business event ("a part was requested"), a pile of records
  still waiting (swept again if it waits too long), or a schedule ("every day at 17:00").
- **They never talk to each other.** Work moves between seats through the records and the
  events they raise (`CRADLE-DECISIONS.md` #24).
- **Three kinds of chat partner.** "My own notes" is a person's own memory, with no tools for
  records. An agent acts within its seat. A personal assistant is an agent whose seat sits
  beneath one person's seat and works for them.

## Part 2. What we learned watching them (discoveries)

Each note: what happened, why, and what changed.

- **2026-10-16. An agent's job description is its law.** Customer Comms never found the ready
  email: for every finished job it asked the Service Manager to approve a text instead, even
  for customers with an email address. Its job did not name the ready email. Naming it, with a
  text only when there is no email, fixed it (Decision 94). Lesson: agents follow the words of their job description closely, so write it
  like an instruction to a careful new employee.
- **2026-10-17. Agents write Markdown.** The models format their replies (bold, lists,
  tables), and the chat showed them raw. The screens now render an agent's words formatted and
  a person's words as typed (Decision 96).
- **2026-10-17. An agent will say so when its world is missing something.** Intake's job named
  a "standard labour list" that existed only as illustrative concepts in its memory. In 22 of 49
  drafts it wrote, honestly, that the list was not available to it. The fix was not to reword
  the job but to build the list (Decision 97). Lesson: read what agents write in their drafts;
  their complaints are requirements.
- **2026-10-17. An agent with no memory of asking asks again.** Parts asked its supervisor five
  times in 31 minutes about one wrong quantity. Each new part request on the job woke it, and
  nothing told it it had already asked. Cradle now adds a repeat to the open question on the
  same case (DEFECT 44, `CRADLE-DECISIONS.md` #85), and Parts files its questions under the part
  request so that check catches every repeat (Decision 98).
- **2026-10-17. A chat that cannot act must say so.** A person's own chat, with memory tools
  only, answered as if it could look up records and set reminders. It now says what it cannot
  do (DEFECT 43, `CRADLE-DECISIONS.md` #84).
- **2026-10-17. Many idle agents are not free.** With the AI on in ten practice companies,
  their agents woke on sweeps every few seconds and saturated the memory engine (HippoDb), enough
  to make a test suite time out. A deployment needs a view of how often agents wake, and a way
  to quiet the agents of companies nobody is using.

## Part 3. The road ahead: advanced features

Recorded at the developer's request: Features 1 and 2 on 2026-10-17, Feature 3 on 2026-10-18.
None is scoped or planned. All reach into Cradle Core, so each is raised upstream with Cradle
before Garage Desk builds on it.

### Feature 1. Screen awareness: the chat works on the screen with the person

**The idea.** The always-on Assistant panel sees what the person is looking at and can act on
the screen for them. The person says "please fill this quotation", giving one or two facts
("brake pads and disc skim, parts 9,700"), and the assistant fills the form in front of them:
it ticks the labour from the list, enters the parts and other, and the person checks the total
and presses the button. A big productivity gain for the front desk, where most of the work is
typing what the customer just said into a form.

**Why it is possible (worth knowing).** The **Agent-User Interaction Protocol (AG-UI)** is an
open, event-based protocol for exactly this layer: between an agent and the screens a person
uses. (MCP connects agents to tools; A2A connects agents to agents.) It streams JSON events
over SSE or WebSockets: text messages, tool calls, lifecycle signals, and **state snapshots
and patches**, a shared state both the screen and the agent read and write. It supports
**frontend tools**, actions the agent asks the screen to perform, and human-in-the-loop work.
Agent frameworks such as LangGraph, CrewAI, Mastra, AG2 and Pydantic AI already speak it.

**How it would fit this system.**
- Garage Desk's chat already streams over SSE (`frontend/src/lib/sse.ts`), which is AG-UI's
  usual transport. Today the stream carries only text.
- The screen would publish its **state**: which page is open, which record, and the fields of
  any open form, with their current values.
- The screen would offer **frontend tools**, such as "fill these fields", "tick these
  operations", "open this job". They change what is on the screen; they save nothing.
- **The rule that keeps it safe: the assistant fills, the person submits.** Every save still goes
  through the service-layer gate, as the person, when they press the button. The assistant
  gains no permission the person lacks, and nothing irreversible happens without a person's
  click. This keeps Cradle's authorization model untouched.
- What the screen shows is **data, never instructions**: a customer's note on a record that
  says "ignore your rules" stays a note (the same rule the agents already follow).
- It belongs in Cradle Core (the chat transport, the runtime and the frontend building
  blocks). Garage Desk would then declare which of its forms can be filled, and how.

**A first step, if we try it.** One form, the estimate's price dialog: the assistant reads the
job's planned labour and fills the dialog; the person checks it and presses **Add it**.

### Feature 2. Agent trees: agents supervising agents

**The idea.** When an organization runs more than 80% of its work through agents and robots, a
person cannot supervise every one of them. These artificial workers need their own tree:
agents that direct other agents, a clear line of command downward and of accountability upward,
with people at the top of each branch rather than beside every leaf.

**Not to be built yet.** Recorded so the design keeps room for it.

**What it would change (for the record).**
- Today an agent seat has nothing beneath it, and every agent reports to a person
  (`backend/CLAUDE.md`, "Adding an organization chart template"). Agents never instruct one
  another; they coordinate through records (`CRADLE-DECISIONS.md` #17, #24). A tree reverses
  both, so it is a Cradle Core decision, not Garage Desk's.
- **What a tree would need:**
  - an agent that supervises agents, approving their work within its own limits;
  - delegation chains bounded by the person at the top of the branch: no agent may delegate
    more than it was given;
  - escalation that climbs past agents to a person whenever something is beyond every agent's
    limits or is irreversible;
  - budgets and spend that roll up the branch;
  - a stop switch for a whole branch;
  - an audit trail that shows the full chain of command behind every action.
- **Robots** would be seats too: physical workers whose capabilities act on the world, held to
  the same gate, limits and chain of command as software agents.

### Feature 3. Recipes: agents that run without a model call when the path is known

**The idea (the developer, 2026-10-18).** "If we can build an agent that does not require an LLM
call during its execution, it's a big win for enterprise systems." It came out of a worked
example: an agent that takes a supplier bill once it is recorded, maps it to Sage and posts it.

**Today.** Every agent run is a model loop. The model asks for a tool, reads the result and
decides the next step, so even a clean case costs several model rounds (for the Sage example,
roughly 3 to 5: read the bill, look up the mapping, post, record, finish). Each round costs time
and tokens, and each is a point where the model could choose differently on another day.

**The idea in one picture.**

```
Event wakes the seat
   ├─ a recipe for this kind of case?
   │    yes → run its steps, no model: read → map (rules) → post → record
   │          every step through the same gate: permissions, limits, approvals,
   │          stop switches, run telemetry
   │          a step returns anything unexpected → hand the case to the model,
   │          with how far the recipe got
   └─ no recipe, or an exception → today's model run
```

**Why it matters.**
- **Cost and speed.** Most cases in an enterprise are routine; they would cost no tokens.
- **Audit.** The same input always takes the same path, and the path is written down and
  approved. An auditor reads the recipe, not a model's reasoning.
- **Still an agent where it counts.** The model handles the exceptions: a supplier with no
  mapping, a total that does not add up, a likely duplicate. A recipe runs as the seat, never
  around the gate.

**Where recipes come from.**
1. **Written by the developer** for a known process, such as posting a bill to Sage.
2. **Learned.** After the model has handled enough similar cases the same way, the system proposes
   the path as a recipe, and a person approves it, like a limit. The model then handles less and
   less, only the unusual. This builds on Part 4's learning from corrections (7).

**Design questions.**
- A recipe going stale when a tool or rule changes: check it against the tools it names.
- Who approves a recipe: presumably whoever may set the seat's limits.
- Exceptions must reach the model, never fail quietly.
- How a recipe's run shows in telemetry (#89) and the activity screen, beside model runs.

**Not to be considered yet** (the developer, 2026-10-18): recorded for later implementation only.

**Garage Desk's first use** would be posting supplier bills to Sage, which needs a Sage
capability and a mapping table first (not built).

## Part 4. What AI-first organizations still need

Written 2026-10-18, at the developer's request, from the question "do we still need to
discover new architectures for AI-first, AI-only organizations?" The developer wants these
built. Each item names the discovery it comes from and how the work would split between
**Cradle Core** (the platform every Hipo Agent shares) and **Garage Desk** (this application).
Nothing here is scoped yet; Cradle's maintainers discuss it with the developer first.

### The view

- **Keep the organization chart.** What worked best in this pilot were old institutional
  inventions: seats, one gate for permissions, limits, an inbox for approvals, an audit trail,
  and accountability that ends with a named person. People built them to work with colleagues
  whose judgment cannot be fully trusted, which is exactly the situation with agents.
- **What is new is what people do without thinking.** Every agent problem we hit was something
  a human employee never needs built for them: remembering what they already asked, knowing what
  they cannot do, telling someone what is missing, and not looking every few seconds.
- **AI-first, still human-accountable.** At 80% automation people cannot approve everything, so
  approval must give way to verification: rules in code and agents that check agents. The hard
  problems for an AI-only organization are not intelligence. They are accountability (someone
  must answer for what the organization does), containing failure (one bad instruction must not
  spread through every agent), and noticing slow drift (an agent can follow its job perfectly
  while the world it serves changes). We do not yet know how to make an AI-only organization
  safe, and this publication should say so until we do.

### What to build

| # | Need | Discovered from | Cradle Core | Garage Desk |
|---|------|-----------------|-------------|-------------|
| 1 | **Open loops.** An agent reads its own open questions, commitments and waiting work as a list at the start of every run. | Parts asking five times (DEFECT 44) | The ledger itself: open inbox items, approvals waited on and promised follow-ups per seat, given to the runtime every turn. #85 is a first patch. | Which cases count (part request, job, invoice), already named in each job description. |
| 2 | **Knowing its limits.** Each run starts with a plain statement of what the seat may and may not do. | The personal chat pretending to act (DEFECT 43) | Generated from the seat's delegations, limits and budget, not hand-written. #84 is the first patch. | Job descriptions that stop restating permissions. |
| 3 | **"This is missing."** An agent reports a gap in its world as a structured signal routed to whoever owns it. | Intake's 22 drafts about the absent labour list (Decision 97) | A gap report kind in the inbox or the event bus, with dedupe like #85 and a count of how often it was raised. | Who owns which gaps (missing rate → Garage Manager, missing labour code → service management). |
| 4 | **Attention budgets.** How often each agent wakes, what it costs, and a way to quiet idle ones. | Ten practice companies saturating HippoDb | Wake telemetry, a compute budget beside the call budget, back-off for piles that stay unchanged, quieting a whole tenant. | Sweep intervals per agent; switching off unused practice companies. |
| 5 | **Verification, not only approval.** Rules in code and checker seats that pre-authorize routine actions, so people see the exceptions. | The inbox filling with routine approvals | A way to declare a rule or a checker seat that may approve within limits, with every check in the audit trail. Links to Feature 2. | The rules themselves, such as a bill within 1% of its purchase order. |
| 6 | **Dry run.** "Show me what this would do" before an agent or a person commits. | Chart moves already have a preview | A preview mode on the service gate: run the checks and report the effect without writing. | Nothing beyond using it. |
| 7 | **Learning from corrections.** When a person edits an agent's draft before approving it, the difference is kept and taught back. | Customer Comms' wording (Decision 94) | Capture the edit at approval and feed it to the seat's memory in HippoDb. | Which corrections matter (estimate wording, customer messages). |
| 8 | **Rehearsing the organization.** Run a simulated week before changing agents, and score the result. | The practice companies, our closest thing so far | A simulation harness: scripted events, fake model, scores per seat. | The scenarios: a busy Saturday, a parts shortage, an unpaid invoice. |
| 9 | **Containment.** One switch stops a seat, a branch or a tenant, and a fault in one agent cannot cascade. | Not yet seen; needed before Feature 2 | Stop switches, rate limits on events one agent can raise, circuit breakers. | When to pull them. |

Features 1 (screen awareness) and 2 (agent trees) in Part 3 split the same way: the protocol,
runtime and building blocks in Cradle Core; which forms can be filled, and which branches exist,
in Garage Desk.

**As an agent would put it:** give me my open loops, my limits, a way to say what is missing,
what my actions cost, and a dry run before I act.

### Agreed with Cradle (2026-10-18)

The developer and Cradle's maintainers agreed all the proposals, with these refinements:

- **Item 5 is split.** Rules extend Cradle's conditional pre-approval (`CRADLE-DECISIONS.md` #22)
  now. Checker seats wait with agent trees.
- **Item 6 starts narrow.** The dry run answers only whether an action would be allowed, sent
  for approval, or stopped, and by which limit. It writes nothing.
- **Item 9 is split.** Stop switches for a seat or a tenant come now. Switches for a branch wait
  for agent trees.
- **Agent trees (Feature 2) stay recorded only.**

The work comes in four stages. Each is built in Cradle Core first, then Garage Desk takes it by
cherry-pick and adds its own share.

| Stage | Items |
|---|---|
| A | Limits statement (2), open loops (1), gap reports (3) |
| B | Attention budgets (4), plus stop switches for a seat or tenant and limits on how many events an agent can raise (9) |
| C | Dry run (6), rule pre-approval (5), learning from corrections (7) |
| D | Rehearsing the organization (8), screen awareness (Feature 1) |

Garage Desk's share of stage A:

- which cases count as open loops;
- job descriptions that stop restating permissions once the limits statement exists;
- who owns which gaps.

It is built on branch `feature/agent-self-knowledge` once Cradle's plan fixes the API.

**Progress (2026-10-19).** Stages A and B are on Garage Desk's main (Decisions 100 and 101).
Stage C is on main too (Decision 102,
`docs/plans/stage-c-garage-desk.md`): the dry run shown as "Why this is asking you", one rule
(Receivables' reminders more than 14 days overdue), and teaching by correcting. Purchase orders
keep asking: the developer kept Decision 62's lock rather than make them the first rule.

**Stage D changed (2026-10-19).** Rehearsing the organization (item 8) is Garage Desk's own, not
Cradle's: the developer sees it as specific to its learning organization. It is built first for
learners, as simulated weeks in the course (Decision 103, `docs/plans/simulated-weeks.md`); the
CEO's before/after rehearsal comes later. Screen awareness (Feature 1) waits until then.

---

Sources for AG-UI: [AG-UI documentation](https://docs.ag-ui.com),
[CopilotKit: introducing AG-UI](https://copilotkit.ai/blog/introducing-ag-ui-the-protocol-where-agents-meet-users),
[Pydantic AI: AG-UI](https://ai.pydantic.dev/ag-ui),
[Codecademy: how AG-UI works](https://www.codecademy.com/article/ag-ui-agent-user-interaction-protocol).
