# Stage A: Garage Desk's share

**Status:** built 2026-10-18 (Decision 100), on branch `feature/agent-self-knowledge`. Written as a
draft against Cradle's stage A contract (#86 limits, #87 open loops, #88 gap reports); what changed
in the build is under "As built" at the end.
Background: `docs/agents/README.md`, Part 4.

## 1. Job descriptions stop restating permissions (with #86)

Once every agent's turn starts with "What you may do", generated from its delegations, limits
and budget, the job descriptions in `backend/agent/garage_agents.py` (and AGENT.md §3) keep
only the work and the judgment. Proposed cuts (struck), and what stays:

| Agent | Drop | Keep (judgment the limits cannot say) |
|---|---|---|
| Intake | ~~Draft only: never assign, price, or contact the customer.~~ | "never a code that is not on the list" |
| Customer Comms | ~~which goes without asking~~; ~~Send without waiting: a send that needs confirmation goes to your supervisor's inbox automatically.~~ | ready email first, text only without an email; record an approval only for a clear YES |
| Customer Care | ~~Every send goes to your supervisor for confirmation,~~ | "send rather than hold it back" |
| Parts | ~~Sending always goes to your supervisor for confirmation,~~ | "never leave a drafted purchase order unsent"; the case rule (part_request:<id>); "ask about it once" goes once open loops shows the question |
| Receivables | ~~Every send goes to your supervisor for confirmation. Never take payments, give refunds or write off debts.~~ | — (it holds none of those capabilities; §10's hard rules are enforced by the gate, not the prose) |
| Operations Watch | ~~Read only: never change anything or contact anyone.~~ | — |

**The one condition**, Parts' purchase-order limit, reworded for the "What you may do" section:
"Purchase orders up to LKR 50,000; a larger one goes to the Storekeeper." (now: "A purchase order
worth more than LKR 50,000 goes to the Storekeeper.")

## 2. Each agent files its work under the right case (with #87)

Open loops are found by the case they are filed under. What each agent should file, and the
new waits on people outside the system (`wait_for_outside_reply`, which every agent holds):

| Agent | Files under | New: waits for someone outside |
|---|---|---|
| Intake | `job:<id>` (gap reports only; it asks nobody) | — |
| Customer Comms | (approvals the gate raises are filed by Cradle under the record they act on, e.g. `customer:<id>`) | after asking the customer to approve an estimate: wait on `estimate:<id>` for **48 hours** for the reply |
| Customer Care | `job:<id>`, `vehicle:<id>` | — |
| Parts | questions under `part_request:<id>` (Decision 98) or `supplier_bill:<id>`; sends under `purchase_order:<id>` | after sending a purchase order for a part request: wait on `part_request:<id>` (the case it was woken for; a wait must be on that case) for the supplier, **72 hours** |
| Receivables | `invoice:<id>` | after a reminder: wait on `invoice:<id>` for **7 days** before reminding again |
| Operations Watch | its morning summary under `ops_summary:<date>`, so each day's stands alone (without a case it would be filed under its schedule, and tomorrow's would add to today's) | — |

The waits replace being re-woken by the sweep while the case is honestly with the customer or
supplier, so they also cut idle load (stage B).

## 3. Who owns which gap (with #88)

Declared with `declare_gap(topic, description)` in a new `backend/agent/garage_gaps.py` (agreed
with Cradle, 2026-10-18). One open item per topic per owner: two agents under the same owner add to
one item, and its count shows how often it was raised.

**The developer's rule (2026-10-18): a gap goes to whoever is responsible for the agent, its
owner; if they are on leave or do not attend to it in time, it moves up the chart.** The existing
deadline escalation (24 hours, `DEADLINE_HOURS`) covers "not in time". Leave is not in Cradle
yet; Cradle has recorded it for the developer to schedule later (a stand-in, or escalating at once
while the owner is away). An item that reaches a vacant seat is seen by whoever covers it.

| Topic | When an agent reports it | Likely reporter → owner who gets it |
|---|---|---|
| `labour_list` | an operation the work needs is not on the standard labour list | Intake → Service Manager |
| `labour_rate` | a garage has no labour rate, so planned labour cannot be priced | Intake → Service Manager |
| `customer_contact` | a customer has no email or phone for a message that must go | Customer Comms, Customer Care → Service Manager; Receivables → Finance Officer |
| `vehicle_details` | a vehicle lacks the mileage or service date needed to say what is due | Intake, Customer Care → Service Manager |
| `supplier` | a part has no supplier on record to order from | Parts → its garage's Storekeeper |
| `reorder_level` | a stock item has no reorder level, so it is never checked | Parts → its garage's Storekeeper |

Then up the chart after 24 hours: Service Manager, Finance Officer → CEO; Storekeeper → Garage
Manager → CEO. The owner passes on what they cannot fix themselves (the Finance Officer asks an
advisor to add the contact details).

Any other gap an agent finds goes undeclared, to its own supervisor, and Operations Watch's
morning summary counts gaps raised more than once.

## 4. Screens

- The inbox shows a gap as **"Something is missing"** (a new entry in `KIND_WORDS`), with
  "raised N times" when more than one report was added, and the owner answers or closes it.
- An agent's page shows its "What you may do" and "What it is waiting on" as the agent reads
  them, so a manager sees exactly what the agent is told: Cradle's
  `GET /api/org/agents/{seat_id}/briefing` (approved by the developer, in #87), rendered as
  written. Its capability `org_agent:read_briefing` goes into `garage_groups.py` beside every
  `org_agent:read` (`_ORG_BENEATH`, and the group at line 95).
- The manual and course: the advisor's, manager's and Finance Officer's chapters on the inbox.

## Open for the developer

1. The cuts in section 1: **approved 2026-10-18**.
2. The three wait times in section 2 (48 hours, 72 hours, 7 days): **approved 2026-10-18**.
3. The six gap topics in section 3. Routing decided: the agent's owner first, then up the chart.

## As built (2026-10-18)

- Only Receivables' 7-day wait was kept: the estimate and the part request leave their piles once
  asked or ordered, so nothing re-wakes Customer Comms or Parts while they wait (Decision 100).
- Parts' limit reads "…a larger one goes to your supervisor", true at Mitsubishi too.
- Gap topics are declared beside the piles, in `services/workshop/_records.py` and
  `services/parts/_records.py`.
