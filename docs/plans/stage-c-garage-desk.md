# Stage C — Garage Desk's share

Stage C of the AI-first work (`docs/agents/README.md` Part 4): dry run (6), pre-approval under
a rule (5), learning from corrections (7). Cradle Core built it as `CRADLE-DECISIONS.md` #94–#97
on `feature/agent-judgement`, gate green at 7b7a6cf on 2026-10-19; Garage Desk picked the four
commits with `-x` onto its own `feature/agent-judgement` the same day.

**Status:** 🟢 merged to main 2026-10-19 (full suite green on 1d7dc3a; Cradle 3ab32f5, the full-stop fix, picked as 4f54b0f).

## Cradle's contract (as handed over)

- `POST /api/org/agents/{id}/dry-run {capability, arguments}` → `{verdict: allowed |
  needs_approval | refused | stopped, reason: {kind, detail, limit? | rule? | budget? | risk? |
  stop?}, approver}`; writes nothing; people only (no agent tool). `org_agent:dry_run`.
- `PUT .../delegations/{cap}/preauthorized {preauthorized, when?, when_description?}`; a rule is
  CEL over `args` and `facts`, validated like a limit, checked after the limits, fail-closed;
  external capabilities only, never irreversible, never lifts a limit. `org_agent:preauthorize`.
  The case view history shows `preapproved_by {rule, set_by}`.
- A correction is kept whenever the approved version differs from the agent's first; taught
  unless the person unticks "teach" (`teach` on the decision) or the capability says
  `learns=False`. `GET .../corrections`, `POST .../corrections/{cid}/withdraw`
  (`org_agent:list_corrections`, `org_agent:withdraw_correction`). The 5 newest lessons go into
  every turn ("## What people corrected") and the briefing; the seat's HippoDb fabric gets them
  too. Garage Desk does not replace `seat_prompt`, so lessons reach its agents unchanged.

## Decisions with the developer

1. **Who holds the new controls** (2026-10-19, agreed as recommended): `org_agent:dry_run`,
   `org_agent:list_corrections` and `org_agent:withdraw_correction` join stage B's agent
   controls — every manager for the agents beneath them (`_ORG_BENEATH`), everyone for their own
   assistant (`assistant_owners`), and `tenant_admins` for every agent. No agent holds the dry
   run (Cradle D1).
2. **Who may set rules** (2026-10-19, agreed as recommended): unchanged — only `tenant_admins`
   (CEO/Owner, System Administrator) hold `org_agent:preauthorize`. A rule removes a person from
   approvals for good and no ceiling on a manager's rules can be expressed yet; managers see the
   rules on their agents' pages and in each case's history. To widen later, once rules are seen
   in use.
3. **The first rule** (2026-10-19, option B): purchase orders keep asking (Decision 62's
   `preauthorizable=False` on `purchase_order:send` stands). The first rule is on
   `invoice:send_reminder` for the Receivables agents: sent without asking when the invoice is
   more than 14 days overdue and no reminder went in the last 7 days. This relaxes Decision 62's
   policy that every customer message but "car ready" asks, for this rule only — to be recorded
   as a new decision. Needs two `@fact`s (days overdue, days since the last reminder, from the
   messages a reminder leaves), set in `garage_agents` and in the practice companies.
4. **Corrections never taught** (2026-10-19, agreed as recommended): `learns=False` on
   `purchase_order:draft`, `purchase_order:send`, `invoice:send_reminder` and
   `customer:send_statement` — a change there is a one-off figure or record. Customer emails and
   texts (`customer:email`, `customer:sms`) are taught; the person may still untick "Teach the
   agent this" on any one correction.
5. **The screens** (2026-10-19, agreed as proposed):
   a. Agent page, "What it may do": each action says how it asks (on its own within its limit /
      asks a person / without asking when <rule>, set by <who> / always asks — can't be undone /
      always asks — Garage Desk's rule); `org_agent:preauthorize` holders get Set a rule… /
      Change rule / Remove rule, a dialog like the limit's (sentence + condition).
   b. Approval screen: "Why this is asking you" (the dry run of the item's proposal), and in
      Correct… a "Would the agent be allowed this?" check of the edited version.
   c. Correct… gains "Teach the agent this" (ticked; hidden for `learns=False` kinds); after the
      decision the item reads "Learned from your edit" or "Kept, not taught".
   d. Agent page, new section "What people corrected": changed fields before → after, who, when,
      taught or withdrawn, and Withdraw.
   e. Briefing: "Lessons it has learned" (the 5 given on every run).
   f. Case history: "Sent without asking, under the rule '…' set by …".
   Left out: a free-form "try any action" dry run on the agent page — people have no form for an
   action's arguments until Cradle describes them.
6. **The manual and the course** (2026-10-19, agreed as proposed): stages A, B and C written up
   after the build, with screenshots from the practice copy.

## Cradle's follow-up (b4e04fb, picked as e6b8ee6)

Asked for by Garage Desk's screens, read side only: the seat detail's rule `set_by` as an email;
each inbox proposal's `learns`; the seat detail's `asking` map (`risk_class`, `preauthorizable`
per delegated capability), so a manager sees how each action asks and the rule editor is offered
only where a rule can go.

## As built

- **Backend.** `garage_groups._AGENT_CONTROL` gains `org_agent:dry_run`,
  `org_agent:list_corrections`, `org_agent:withdraw_correction`. `AgentSpec.rules` and the
  Receivables reminder rule, applied by `garage_agents._what_it_may_do`; the facts
  `days_overdue` and `reminders_in_last_7_days` in `services/accounts/receivables.py`;
  `learns=False` on `purchase_order:draft`, `purchase_order:send`, `invoice:send_reminder`,
  `customer:send_statement`.
- **Screens.** `lib/dryRun.ts` (the dry run as a query, and its words); "What it may do" says
  how each action asks, with the rule editor (Set a rule… / Change rule / Always ask); the
  request's "Why this is asking you" and "Learned from your edit" (`WhyAsking.tsx`); Correct…'s
  "Would the agent be allowed this?" and "Teach the agent this"; the teach box on approving a
  revised version; "What people corrected" with Withdraw (`Corrections.tsx`); lessons in the
  briefing; the rule in the case history.
- **Docs.** AGENT.md §3, §6, §8, §10 and Decision 102; the manual (CEO, finance, storekeeper,
  garage manager, how it works, reference, full story; screens C22–C29 and N13); the course
  (lesson 11 sections "What an agent is told, and how to stop it" and "Would this be allowed?
  Rules, and teaching by correcting"; lessons 8 and 12).
- **Live check** on the practice copy (darshana's company): the reminder rule with the CEO's
  email; the risk map; dry runs answer "stopped" while the company sleeps and "needs approval"
  for a reminder 12 days overdue; a rule on `purchase_order:send` is refused; a correction is
  kept and taught, and a withdrawn lesson leaves the briefing.
- **Found while shooting the manual.** Retyping a whole email in Correct… drops the
  "(written with our assistant)" line, which the agent is then taught to leave out. Not a code
  fault (the person changed it); the manual and course now say to change only what is wrong.
- **Follow-up (2026-10-19).** The rule's sentence no longer starts "Without asking when": Cradle's
  briefing puts it after "Without asking when:", so the agent read the words twice. It is now "The
  invoice is more than 14 days overdue and no reminder went in the last 7 days". Existing practice
  companies take it when `provision.py` runs again for them; the manual's screenshots 324 and 325
  still show the old sentence until they are retaken with the practice copy up.
