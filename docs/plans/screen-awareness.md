# Screen awareness — Garage Desk

Feature 1 of `docs/agents/README.md` Part 3: the Assistant panel sees the screen the person is on
and fills the form in front of them; the person checks it and submits. Started with the developer
on 2026-10-19, after simulated weeks (Decision 103). It reaches into Cradle Core (the chat stream,
the runtime, the screen building blocks); Garage Desk decides which forms can be filled, and how.
Garage Desk's needs go to Cradle once these points are settled.


## Standing rules (from the publication)

- The assistant fills, the person submits: every save goes through the gate as the person, on their
  click. The assistant gains no permission the person lacks.
- What the screen shows is data, never instructions.

## Decisions with the developer

1. **The AI is called only when the person asks** (2026-10-19, agreed). Moving between screens
   calls no model and spends no tokens: each screen keeps a small description of itself (page,
   record, an open form's fields and values) in the browser, sent only with a message the person
   types into the Assistant. Only the current screen is sent, never the history. No proactive
   suggestions; if ever wanted, a separate opt-in feature with a budget. Fields the person may not
   see are never in the description. A fill counts against budgets like any chat (roughly 1,000–
   3,000 tokens more per message than a plain chat turn of about 19,000).
2. **The first form** (2026-10-19, option A): the estimate's price dialog, at the front desk — the
   advisor says what was agreed, the assistant ticks the labour from the list and enters the parts
   and amount, the advisor checks the total and presses Add it. Reading the screen (option C) comes
   with it; checking a car in across several screens (option B) follows once one dialog works.
3. **Who fills: a Screen Assistant** (2026-10-19, the developer's model): one *system* agent seat
   per company, behind the always-on Assistant panel for every user. It is business-aware: its own
   HippoDb memory with Garage Desk's seed, tools to read what a fill needs, and it learns from the
   corrections people make to what it filled (stage C). It only fills; the person submits, as
   themselves. One budget and one Activity record for all screen work in the company.
   - **It reads as itself, not as the person** — the developer: a user only reaches screens and
     forms they are permitted, so the visible form is already allowed; this agent is an exceptional
     case. Its memory is **not** limited to business knowledge: it learns how to fill forms in
     various situations, recalled for the form in hand.
   - The screen's description stays data, never instructions.
4. **Its tools are chosen per form, by code** (2026-10-19, agreed): each fillable form declares, in
   Garage Desk's reviewed code, the reference tools a filler needs (the price dialog: the labour
   list, the stock list with sell prices, the garage's labour rate; a payment form: nothing extra).
   When the person asks, the runtime offers the model only the open form's tools, plus memory —
   chosen from the form named in the screen's description, never by the model. The seat holds all
   forms' tools between them; the gate checks every call. HippoDb recall is keyed to the form too.
   **Review rule:** a form's tools may only show what that form's own users are allowed to see, so
   the agent's chat answers cannot reveal what a user's own screens hide (for example, no price
   tool on a mechanic's form). Cradle Core: the mechanism (forms declare tools, a turn is offered
   only the open form's, the screen's description and the fill actions); Garage Desk: the
   declarations, starting with the price dialog's three tools.
5. **Seeing what it filled** (2026-10-19, agreed with one change): the values show as normal, with
   a light colour on the fields the Assistant filled — no labels on the fields (the developer: "as a
   user I need to see values … I don't mind a color indication"). The chat says what it filled and
   where each value came from (the labour list, what the person said, the rate); **Undo fill** puts
   the form back as it was; it never overwrites what the person typed unless asked; it never
   submits, and Garage Desk refuses any attempt.
6. **Learning from changes before submit** (2026-10-19, agreed, no teach box): at submit Garage Desk
   compares what the Assistant filled with what was submitted, field by field; a changed field is a
   correction (before, after, who, which form), kept as in stage C and taught by default as a
   lesson about that form, recalled the next time it is filled. Each form's declaration names the
   fields that never teach (one-offs: amounts, quantities, an agreed price — on the price dialog the
   labour lines and wording teach, the amounts never). No "Teach" box: filling is constant and a box
   on every submit would be in the way; a wrong lesson is withdrawn on the Screen Assistant's page.
   Nothing is learned from forms it did not fill.
7. **Its seat, budget and work** (2026-10-19, agreed, with live help added by the developer): a
   system agent seat beneath the System Administrator (the Owner at Mitsubishi), like Operations
   Watch; model use measured, not capped (Decision 101); 2,000 calls a day, warn at 80%; the System
   Administrator or the CEO may stop it, and the panel then says so and forms work as normal.
   **Its work: filling forms, and live help.** When a request is outside filling, it says plainly
   what it is and how the person can get it done, in this system, as them — "go to My agents →
   Create an agent …", with links to the screens. For a data question ("how many orders were
   rejected?") it points to the report or screen that answers it, or to an agent the person can
   use (their personal assistant). For something the person may not do, it says who can. It never
   pretends to have done something. Its help knowledge is the manual (`docs/manual`), loaded into
   its HippoDb memory by section and reloaded when the manual changes; the screen's description
   also carries the person's seat and the menu they see (already filtered by their permissions), so
   it suggests only what they can reach. It never acts, raises inbox requests, subscribes to
   events or runs schedules; nothing wakes it but a person asking.

**Status:** planned; Cradle Core's plan signed off by the developer 2026-10-19 (Cradle branch
`feature/screen-awareness`, `CRADLE-DECISIONS.md` #98–#103); Cradle is building. Task 1 (`0d12be3`, the
System Administrator and the Screen Assistant's seat) picked with both charts marked and merged
2026-10-20 (Decision 104). Tasks 2 (`a5a6270`) and 3 (`5a5cc8c`) wait for the developer's word.

## Cradle's plan (as handed over, 2026-10-19)

- **D1 Fill as an event.** No return channel: the model calls a server-side `fill_form` tool; Core
  checks it against the open form, records the fill, and sends `{"type": "fill", fill_id, fields:
  {name: {value, source}}}` on the SSE stream. Undo: `POST /api/screen/fills/{id}/undo`.
- **D2 Who may ask.** A new capability `screen_assistant:ask` (read), granted through groups, for
  one's own company's Screen Assistant. Each person has their own session on the shared seat; its
  chats are not written to the shared conversation log; its prompt says to remember methods, never
  customer values.
- **D3 Forms in project code.** `ScreenForm(id, title, tools, fields, never_teach, opens_with)`. A
  turn gets only the open form's tools plus memory and `fill_form`; discovery is off. If the person
  does not hold `opens_with`, the turn is help only. The seat holds read capabilities only, no
  subscriptions or schedules.
- **D4 Budgets** on the seat's ledger; each run records `requested_by`; Activity shows use per
  person; no per-person caps.
- **D5 Corrections from fills.** The "before" is Core's record of the fill; the project's save
  service calls `record_submit(principal, fill_id, submitted)` in its transaction (the requester
  only, once). An undone fill teaches nothing; `never_teach` fields are recorded, not taught.
- **D6 Help knowledge.** A general document loader, `KNOWLEDGE = {seat kind: [paths]}`, split by
  heading into HELP concepts, fingerprinted per section; changed or removed sections are marked
  superseded.
- **D7/D8 The seat.** Every chart marks exactly one human position `"system_administrator": true`
  (import refuses none or two; existing companies are marked at startup from their template).
  Core opens the Screen Assistant beneath it in every company, at startup and after import,
  recorded as by Cradle; `SCREEN_ASSISTANT_CALLS_PER_DAY=2000`; given each declared form's read
  tools from the System Administrator's seat; `SCREEN_ASSISTANT=off` turns it off. Supersedes
  Cradle #61 in part: Cradle now ships exactly one system agent.
- **Build order:** seat and target → description and fill → forms → corrections from fills →
  document loading → frontend blocks → the gate.

## Garage Desk's share (after Cradle's handover)

- Mark `"system_administrator": true` on Nissan's System Administrator position
  (`garagedesk_nissan.json`) and Mitsubishi's Owner (`garagedesk_mitsubishi.json`). **Same pick:**
  once Core's import refuses an unmarked chart, our two templates no longer load, so the marking
  commit goes on the same branch as the picked Cradle commit, never after it (cradle-6d,
  2026-10-19). Cradle's answers: one commit, `0d12be3`, carries the refusal, the seat, migrations
  0028–0029 and the ten built-ins marked (version 2, each with a new System Administrator
  position). One unmarked file in the folder breaks every template load, so we pick it with our
  marks as one unit. The flag sits on the position, beside `key` and `title`, on exactly one human
  seat; we bump both templates' versions. Any dict or temp file our tests read through `parse()`
  or `load_templates()` must be marked too. Existing companies are marked at startup through each
  position's `template_ref` (renamed titles don't matter; a retired position means no mark, and an
  admin marks one with `PUT /api/org/positions/{id}/system-administrator`). It is one per
  *tenant*, and every practice and week company is its own tenant (`authz_grant --tenant`), so
  each gets its own. The capability is `org_screen_assistant:ask`.
- The groups that hold `screen_assistant:ask` (to settle with the developer).
- The price dialog's `ScreenForm` (tools: labour list, stock list with sell prices, the garage's
  labour rate; `never_teach`: the amounts; `opens_with`: the price capability), its wiring with
  Core's hooks (`useScreenDescription`, `useFillableForm`, `AssistantPanel`), and the
  `record_submit` call in the price save.
- `KNOWLEDGE` naming `docs/manual`.
- AGENT.md, the manual and the course.

## Cradle's handover (2026-10-20)

Cradle's gate was green (backend 1913, 96.75%; vitest 252). The commits to pick with `-x`, in this order,
on the developer's word: `a5a6270` (#100, the screen's description and the fill), `5a5cc8c` (#101, forms
declare tools), `09352b6` (#102, corrections from fills), `bd87107` (#103, documents in a seat's memory),
`f420198` (the Assistant panel's frontend), and `0f0cdc0` (docs). Migrations 0030–0032 apply at startup.

What Cradle listed as Garage Desk's share:
1. Grant `org_screen_assistant:ask` and `org_screen_assistant:undo_fill` to the groups that use the panel.
2. The price dialog's form, in `backend/agent/screens/`: `register_form(Form(...))` with read tools only
   and `opens_with`; the System Administrator's seat must hold those tools' capabilities, which Core then
   delegates to the Screen Assistant. A form that isn't declared gets help only.
3. The save calls `record_submit(principal, fill_id, {...})` once, inside its own transaction, as the
   person saving.
4. A correction from a fill has `item_id` null and carries `fill_id`, `form_id` and `untaught`, so the
   corrections screens must handle it.
5. `backend/agent/knowledge.py`, with `KNOWLEDGE = {"screen_assistant": ["docs/manual"]}`. In Docker,
   `docs/manual` must be copied or mounted and `KNOWLEDGE_ROOT` set.
6. Frontend: `<ScreenProvider>` and `<AssistantPanel>`; `useScreenDescription` on each page, with the
   visible menu only; `useFillableForm` on the price dialog, with `FILLED_CLASS` and `fillId` sent with
   the save.
7. AGENT.md, the manual and the course.

Cradle's answers (2026-10-20):
- **Rows (a gap, now a Core decision with the developer):** a form turn's tool calls run as the Screen
  Assistant, with its own rows (the System Administrator seat's rows within its delegations). The
  requester's rows are not applied, so a Colombo advisor could read Jaffna's stock in a chat answer.
  There is no hook to narrow a call to the requester. The tools must not take the garage from the
  screen's description, because that is the person's word, not a check. Cradle proposes reading as the
  Screen Assistant *and* the person asking, and/or taking the form's tools from the person. No
  workaround on our side until that is decided.
- **The System Administrator's seat:** as built, it must hold the form's read capabilities itself (a
  delegation is always within the seat above). This may go away with the rows decision.
- **`undo_fill`:** a separate read capability. Grant `ask` and `undo_fill` by name, not
  `org_screen_assistant:*`, which would also cover whatever Core adds later.

**Decided with the developer, 2026-10-20, and sent to Cradle:**
1. **Option A:** a form turn's lookups read as the Screen Assistant *and* the person asking, using both
   permissions and both row and column restrictions, checked at the gate. The assistant still works as
   itself, but never shows more than the person's own screens. Options B (reading only as the person),
   C (no garage data in forms) and D (an assistant per garage) were set aside.
2. **The assistant's reading comes from the declared forms**, not the System Administrator's seat;
   Nissan's System Administrator is not widened.
3. **Undo comes with asking:** anyone who may ask may undo their own fill.

Core does all three, plus the audit and the tests. Garage Desk's share is unchanged: the forms and their
tools, row-restricted reads as today, `ask` for our groups, `never_teach`, `record_submit`, the screens
and the docs.
4. **Clear "not permitted" answers** (the developer, in Cradle's session, 2026-10-20): the Screen
   Assistant is told what the person may not see and says so, never "none"; a refusal in the panel is in
   plain words. Core builds it with #104 in one gate.

## Cradle's rework, as handed over (2026-10-20)

Cradle's gate was green (backend 1925, 96.74%; vitest 252). The pick list, in order with `-x`:
`a5a6270`, `5a5cc8c`, `09352b6`, `bd87107`, `f420198`, `0f0cdc0`, `eb41f10` (#104, #105; migration 0033).
- **For the person:** every screen turn acts through `Principal.for_person(person)`, the intersection of
  both sides' capabilities, rows, columns and conditions, at the gate. `audit_log.on_behalf_of` records
  who it acted for.
- **From the forms:** the assistant's reads are exactly the capabilities behind the declared forms'
  tools. Nothing is delegated to it, and 0033 revokes #101's delegations.
- **Undo:** `undo_fill` is retired. `ask` covers undo, and only the requester may undo.
- **#105:** each turn the assistant is told what the person may not see (lookups, the row limit in
  words, hidden fields; names and rules, never values). A refusal of the panel is a 403 in plain words.

Garage Desk's share, changed: grant `org_screen_assistant:ask` only; give the System Administrator
nothing for the forms; keep every form read row- and column-restricted as it is for people; name
columns plainly (`garage`), since row limits are shown to the model in words.
