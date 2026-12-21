# Memory instructions, per agent

Started with the developer on 2026-10-20. While looking at how agents, prompts and memory are built,
we found that AGENT.md §6's memory rules ("remember vehicle history, customer preferences, supplier
patterns; never contact details, payment details, amounts or stock levels") reach no agent's prompt.
Every agent gets only `role.py`'s fixed deduplication and anchoring sections, and only the Screen
Assistant has rules of its own.

The developer chose not to have a company-wide memory policy, since some agents will need to differ
from it. Instead, everything is at agent level: each agent has its own memory instructions, covering
what to remember, what never to remember, how to link what it keeps, and when to look first. The AI
suggests them from what the agent does, so the person doesn't type everything; the person approves or
changes them. This is the same path the job description already takes (`CRADLE-DECISIONS.md` #66).

## Decisions with the developer

1. **Where it lives** (2026-10-20, option A): a separate "Memory" field on each agent seat, beside its
   job. It has its own section in the agent's prompt, shows on the agent's page and Briefing, and is
   editable by whoever manages the seat. Because it is not part of the job text, rewriting the job
   never drops it. Needs Cradle Core. (Option B, a section inside the job description, was set aside.)
2. **How they are written** (2026-10-20, option A): the AI drafts them from what it knows of the seat
   (its job, delegations and limits, subscriptions and schedules, open loops, gap topics, and the seed
   concepts it can link to). There are two places to get a draft: a proposal in the setup conversation,
   like `describe`, and a **Suggest** button on the Memory field that drafts in place for editing before
   saving. Nothing is applied without a person's OK. When the job changes, an updated draft is offered,
   never applied. A new agent starts with none; until some are accepted, its prompt says nothing has
   been agreed yet: remember only what the job plainly needs, and ask the manager. (Options B, setup
   conversation only, and C, applied automatically, were set aside.)
3. **What they contain** (2026-10-20, option A): one text in four short parts, always under the same
   headings: **Remember**, **Never remember**, **Link it to** and **Look first**. The AI drafts each part
   and the person may edit any of them. Links are suggested only to the kinds the project's anchors
   declare (Garage Desk's are a vehicle by registration or model, a customer, a job or visit, and a
   parts supplier). If another kind is needed, such as an invoice, the draft says so instead of
   inventing one; adding that kind is a separate project change. (Option B, free text, was set aside.)
4. **Today's shared memory text** (2026-10-20, agreed):
   - `role.py`'s deduplication section ("search before you write, reuse an existing label") stays for
     every agent. It is about how to use the memory tools, not what to keep, and it is a Cradle rule.
   - The anchoring section stays as the "how" to link. Each agent's **Link it to** part says which
     links matter for its work.
   - AGENT.md §6's remember and never-remember rules stop being company policy. They become the starting
     point the AI drafts Garage Desk's agents from, and §6 is rewritten to say so.
   - The Screen Assistant's "methods, never one person's values" stays fixed, outside the editable
     field, because its memory is shared by everyone who asks. Its own memory instructions add to that
     rule and never remove it.
5. **Garage Desk's starting set** (2026-10-20, agreed):
   - I draft memory instructions for Intake, Customer Comms, Customer Care, Parts, Receivables and
     Operations Watch, and the developer approves them one agent at a time.
   - They are set by `garage_agents.py` like job descriptions, and editable in the app afterwards.
   - Personal assistants start with none.
   - The Screen Assistant's are settled with screen awareness (approved 2026-10-21, below).
   - The order: drafts recorded here now; the plan goes to Cradle after screen awareness, on the
     developer's OK; then, after the pick, `garage_agents.py`, AGENT.md §3 and §6, the manual, the
     course, and a practice refresh.

## Garage Desk's drafts

### Intake (approved 2026-10-20)

**Remember**
- A vehicle's repeat complaints ("third visit for the same clutch judder", "AC weak again after regas
  in March").
- What the customer declined last time and may be offered again ("declined timing belt at 95,000 km").
- How this customer usually describes problems, so the complaint is drafted right ("says 'noise from
  the front' and means the brakes").
- Labour that keeps going together for a model ("Navara clutch job always needs the flywheel check
  (CLU-03)").
- An operation the labour list lacked, once reported as a gap, so it isn't reported again.

**Never remember**
- Prices, labour hours, amounts or stock: always re-read the labour list and the record.
- Mileage or service dates as facts: always re-read the vehicle; remember only a pattern ("does about
  2,000 km a month").
- Phone numbers, emails or addresses.

**Link it to**
- The vehicle, by registration, for anything about that car.
- The vehicle model, for patterns across a model.
- The customer, for how they describe things and what they decline.
- The job or visit, only when it is about that one visit.

**Look first**
- Before drafting, recall the vehicle's repeat complaints and declined work, and the model's usual
  labour pairs, and mention them in the job card's notes.


### Customer Comms (approved 2026-10-20)

**Remember**
- How each customer prefers to be told ("wants a call, not texts", "reads email only in the evening",
  "prefers Sinhala"). Sinhala is kept although messages are English-only today.
- How this customer says yes or no ("always replies 'ok go ahead'", "'ok' from him means he read it,
  not that he approves"), to tell a clear YES from an unclear one.
- Replies that were unclear before, and what they turned out to mean once the supervisor settled them.
- Wording that worked or caused confusion ("customers ask what 'labour' means; say 'workshop time'").
- Who to talk to ("the company car's approvals come from the fleet manager, not the driver").

**Never remember**
- Phone numbers, emails or addresses: always re-read the customer.
- Estimate amounts or contents: always re-read the estimate.
- That a customer approved something: approvals live only in the record, each one recorded fresh.
- The text of customers' messages.

**Link it to**
- The customer, for preferences, ways of replying and who decides.
- The job or visit, only for something about that one job.

**Look first**
- Before writing, recall how the customer prefers to be told and what wording suits them.
- Before classifying a reply, recall how they usually say yes or no and any earlier unclear replies;
  if it is still not a clear YES, leave it for the supervisor.

### Customer Care (approved 2026-10-20)

**Remember**
- How each customer took follow-ups and reminders ("replied with thanks", "asked not to be reminded",
  "came in two weeks after the reminder", "ignores reminders, books when the light comes on").
- What the customer said in reply to a follow-up that matters next visit ("noise came back after a
  week", "happy with the new tyres"), as a short note, never their words.
- When reminders work for this customer ("books if reminded a month ahead", "only before long trips in
  April").
- How the vehicle is used, from what the customer said ("daily Colombo–Kandy runs", "weekend car
  only").
- Sends the supervisor held back, and why ("don't remind fleet cars; the fleet manager books them").

**Never remember**
- Phone numbers, emails or addresses.
- Service due dates or mileage as facts: always re-read the vehicle.
- What was done on a job or what it cost: always re-read the job.
- The text of customers' replies.

**Link it to**
- The customer, for how they take reminders and when they work.
- The vehicle, by registration, for how it is used and what came back after a job.
- The job or visit, for something said about that one job's work.

**Look first**
- Before drafting, recall how the customer takes follow-ups and reminders, when they work, and anything
  the supervisor held back before.
- If they asked not to be reminded, draft nothing and say so in the day's work.

Noted for later: "asked not to be reminded" lives only in this agent's memory. Making it a setting on
the customer that Customer Comms and the front desk can see would be a separate Garage Desk change.

### Parts (approved 2026-10-20)

**Remember**
- How each supplier behaves ("usually two days late on Jaffna orders", "sends part of an order and the
  rest later", "always quotes the old price, the bill comes higher", "closed on Poya days").
- How each supplier's bill looks ("puts our PO number in the remarks", "bills under their parent
  company's name", "one bill covers two orders"), to match bills.
- Parts that run short again and again, and on which models ("Navara clutch kits go fast in the dry
  season").
- Equivalent parts the supervisor accepted ("OEM filter out of stock; the Bosch one accepted for this
  model"), only what was actually approved.
- What the supervisor decided when asked ("splitting an order to stay under the limit is not allowed",
  "brake pads from Supplier X only"), so the same thing isn't asked twice.

**Never remember**
- Prices, totals, quantities or stock levels: always re-read the stock, the PO and the bill.
- Supplier contact or bank details.
- That a part was reserved, ordered or received: those live only in the records.

**Link it to**
- The parts supplier, for how they deliver and bill.
- The vehicle model, for parts that run short or equivalents accepted for that model.
- The job or visit, only for something about that one job's parts.

**Look first**
- Before choosing a supplier or drafting an order, recall that supplier's delays and partial deliveries
  and the supervisor's earlier decisions.
- Before matching a bill, recall how that supplier's bills look.
- If a part is short, recall equivalents already accepted for that model and offer them to the
  supervisor as a question, never order one unasked.

Memory is per garage: Colombo's and Jaffna's Parts agents each learn their own suppliers and shortages.

### Receivables (approved 2026-10-20)

**Remember**
- Each customer's paying habits ("usually pays after the second reminder", "pays at month end when
  salaries come", "pays in two parts").
- Promises to pay, with their date ("said he'll pay on the 25th"), kept until the date passes, then
  checked against the invoice.
- What happened after reminders ("text worked, email ignored", "upset at a reminder sent the day after a
  promise").
- Who pays for whom ("the company pays this driver's car", "the son pays his father's bills").
- Disputes the supervisor knows about ("disputes the alternator charge; the Finance Officer is handling
  it, don't remind until told").
- What the supervisor decided when asked ("no reminders to this customer during Ramadan").

**Never remember**
- Amounts, balances, invoice totals or what was paid: always re-read the invoice and payments.
- Phone numbers, emails, addresses or bank details.
- That an invoice is overdue or paid, as a fact: always re-read the invoice.

**Link it to**
- The customer, for habits, promises, who pays, and what works.
- The job or visit, for a dispute about one invoice's work.

**Look first**
- Before any reminder or statement, recall the customer's habits, any promise not yet due, any dispute,
  and what the supervisor decided.
- If a promise or dispute applies, hold the reminder and say why in the run's result. The rule
  (Decision 102) only allows a reminder without asking; it never forces one.

### Operations Watch (approved 2026-10-20)

**Remember**
- What it already reported, and when ("JC-104 stuck waiting for parts, reported 3 days running"), so
  the summary says "still stuck, 4th day" rather than repeating it as new.
- What the System Administrator said about an item ("known, waiting on the insurer; don't report until
  the 30th", "this budget warning is expected at month end").
- Patterns over time ("Jaffna's part requests wait longer every Monday", "Receivables nears its budget
  on the 1st").
- What counts as normal here ("jobs waiting for an insurer usually take a week").
- Gaps already raised by other agents, so the same missing data isn't reported twice.

**Never remember**
- Counts, amounts, budgets or spend as facts: always re-read today's figures.
- Customers' or suppliers' details.
- That something is resolved: check the records every morning.

**Link it to**
- The job or visit, for a job reported as waiting.
- The parts supplier, for delays traced to one supplier.
- Agents, garages, inbox items and purchase orders have no anchor kind: those memories stay unlinked,
  recalled by search.

**Look first**
- Before writing the summary, recall recent days' reports and what the System Administrator said about
  each item; mark each item new, still open (with its days), or back again.

### Screen Assistant (approved 2026-10-21)

Its memory is shared by everyone who asks, so it keeps methods, never one case. Cradle's fixed
rule (methods, never one person's values) stays outside these parts.

**Remember**
- Where things are and how they are done here, learned from people's questions ("people look for
  the labour rate under Money; it is on Workshop → Labour list").
- Which help sections answered which kind of question, and which questions the help did not
  answer, so they can be reported as gaps in the help.
- How people describe work when asking for a fill, mapped to labour codes ("'front pads' means
  BRK-01").
- Lessons from corrected fills, as methods: "people add the scan (DIA-01) to brake jobs", never one
  customer's amounts.

**Never remember**
- Any amount, price, rate or stock figure: always read the lists.
- A customer's, vehicle's or job's details, or anything about one person's case: its memory is
  shared by everyone who asks.
- Who asked what, or anything one person can see and another cannot.
- That something was saved: the person always saves, and the record is the truth.

**Link it to**
- The vehicle model, for labour that goes with a model ("Navara clutch jobs include CLU-03").
- Nothing else: help questions stay unlinked, recalled by search.

**Look first**
- Before filling a form, recall how people describe work and which codes go together.
- Before answering a "how do I…", recall the help section, and how people looked for it before.

## Noted for later (Garage Desk changes, not part of this plan)

- More anchor kinds: an invoice, a purchase order, an agent, a garage, an inbox item.
- "Asked not to be reminded" as a setting on the customer, seen by Customer Comms and the front desk.

**Status:** all six drafts approved 2026-10-20, and the Screen Assistant's on 2026-10-21. Built:
Cradle #106 picked, Garage Desk's share in Decisions 108 and 111.
