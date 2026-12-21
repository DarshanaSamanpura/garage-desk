# Simulated weeks — Garage Desk

Item 8 of `docs/agents/README.md` Part 4 ("rehearsing the organization"), taken out of Cradle's
stage D on 2026-10-19: the developer sees it as Garage Desk's own, for its learning
organization, so Garage Desk builds it without Cradle Core (cradle-6d confirmed; any generic
piece is raised later as a separate proposal). Screen awareness (Feature 1) waits until this is
done.


## Decisions with the developer

1. **What it is for** (2026-10-19): **A — for learners on the course.** A learner runs a
   simulated week in fast time: scripted events (cars booked in, parts running short, a customer
   not paying) handled by the real agents, then the learner works through what happened — the
   inbox, what was stopped and why, what was reported missing. **B** — the CEO rehearsing a
   change to an agent on a copy and comparing before and after — is kept for later; A's
   end-of-week summary reports the numbers B would compare, so B is a small step after.
2. **Where it runs** (2026-10-19, option B): a separate week company per learner, "Nissan ·
   <learner> · week", beside their practice company, with the same chart, agents and starting data
   and the same sign-ins with a suffix; the lesson company is never touched. Running again asks
   whether to keep the week company or start a fresh one (2–3 minutes, like a practice company).
   The course switches between "My practice company" and "My simulated week"; the away monitor
   puts it to sleep like any other.
3. **What drives the agents** (2026-10-19, option C): scripted agent actions, no AI. The script
   plays the events and what each agent does about them; the agents' calls go through the real
   gate (as `provision.py` already does with `agent_call.py`), so limits, rules, approvals,
   moving up, gaps, budgets and activity are all real. Free, a minute or two, the same week for
   every learner. A "real AI week" switch with a token cap is kept for later, once a real week's
   cost is measured (about 50,000 tokens per agent run in the practice copy, so roughly
   5–7 million tokens a week).
4. **The week's script** (2026-10-19, agreed as proposed):
   - Mon — 6 bookings; Intake drafts the job cards; wheel alignment is not on the labour list →
     a Missing report to the Service Manager.
   - Tue — 4 part requests: 2 reserved from stock, 2 short → orders of LKR 32,000 (asks the
     Storekeeper to send) and LKR 68,000 (beyond its limit).
   - Wed — estimates priced; Customer Comms texts 3 customers; a clear YES is recorded, "how much
     for just the pads?" waits for the Service Manager.
   - Thu — 4 jobs completed; "car ready" emails go without asking; a customer with no email →
     a ready text that asks, and a Missing report for the contact.
   - Fri — 3 invoices issued; 2 supplier bills: one matches and is recorded, one LKR 2,700 over
     → a question to the Storekeeper.
   - Sat — 8 walk-in check-ins; Customer Care's follow-ups for the week's closed jobs, one with
     spelling mistakes for the learner to correct and teach.
   - Sun — Receivables: a reminder 20 days overdue goes without asking under the rule; one 10
     days overdue asks the Finance Officer.
   - Next Mon — Operations Watch's summary; a request undecided for 24 hours has moved up to the
     CEO, marked overdue.
   - Then an end-of-week summary: requests and who raised them, what went without asking and
     why, what waits and what moved up, gaps reported. Stopping an agent is left to lesson 11.
5. **How time works** (2026-10-19, option A): everything happens today, told by day in the
   summary and the course. Where a date changes the outcome it is set through Garage Desk's own
   controls: overdue invoices by Change due date with the reason "simulated week"; the request
   that moves up is raised with that agent seat's waiting time at 1 hour (the app's minimum, put
   back to 24 straight after), so Garage Desk itself moves it to the CEO an hour later and the
   summary says to come back for it. No dates are written into the database directly.
6. **Where it sits in the course** (2026-10-19, option A): a new lesson 12, "A week with the
   agents", in stage E "Agents" straight after lesson 11; the under-the-hood lessons become 13 and
   14, and every mention of them is renumbered. First step: **Run a simulated week** (the course
   server builds the week company and plays the script, with progress, then shows its
   sign-ins); a step per day of the script, saying where to look and as whom, with questions and
   explained wrong answers; a last step with the end-of-week summary and the request that moves
   up an hour later.
7. **The end-of-week summary** (2026-10-19, option A): on the course page, the new lesson's last
   step, built by the course server from Garage Desk's own records read through the API as the
   week company's CEO — requests raised (by agent, and who they waited on, linked into the app),
   what went without asking and why, what was stopped and why, questions and gaps, what still
   waits and what moved up, and the agents' activity numbers for the week. Garage Desk itself is
   unchanged; the summary moves into the app as a report when the CEO's rehearsal (B) is built.
8. **Running it** (2026-10-19, agreed as proposed): one week company per learner; running again
   offers Look at my week or Start a new week (a new one, the old kept unused); one build at a
   time on the course server's worker, with the learner's place in the queue; it sleeps under the
   away monitor; the script refuses any database but the practice one (`garage_desk_manual`).
   Written down as Decision 103, a paragraph in AGENT.md §8, the practice README and this plan.
   Not now: the real-AI week, the CEO's rehearsal, several scenarios.
9. **The agents in a week company are off duty** (2026-10-19, option A): the practice backend
   runs with the real AI, so before the week plays the CEO removes the week company's agents'
   event subscriptions and schedules through the app (a recorded set-up change), and the script
   does their work through the real gate. Nothing real happens afterwards, the week stays as
   scripted and costs nothing; the agents are not stopped, so "Why this is asking you" gives the
   real reason. Their pages show no work picked up and no schedules, and the lesson says why.
   Reading a customer's text reply (normally a small model) is supplied by the script through
   Garage Desk's installable reply reader.

**Status:** 🟢 merged to main 2026-10-19 (the developer skipped the full suite: nothing under backend/ or frontend/ changed).

## As built

- **`docs/manual/practice/week.py`** — `Week(provision.Practice)`: the week company's name and
  addresses; `off_duty()` (subscriptions and schedules removed as the CEO, after the people step
  so Ruwan's assistant's schedule goes too); `play()`, a method per day, notes each outcome; prints
  `WEEK-RESULT`. Refuses any database but `garage_desk_manual`.
- **`docs/manual/practice/week_agents.py`** — the agents' calls in one process through
  `AgentAdapter`, with `reply_classifier` and `bill_reader` installed with the script's readings.
- **The course server** — `week_*` columns; `GET/POST /api/course/week`,
  `GET /api/course/week/summary`; the worker takes week jobs beside practice ones; the away
  monitor sleeps and wakes week companies too. Start a new week always makes a fresh company.
- **The course page** — steps marked `week: "run" | "day" | "summary"` show the week company's
  sign-ins, the Run a simulated week panel and the summary. Lesson 12 is `lessons/l14.js`;
  `lessons.js` renumbers 12 and 13 to 13 and 14 without changing their ids.
- **One change to the agreed script:** wheel alignment is on the practice labour list (TYR-01),
  so Monday's missing operation is headlight restoration.
- **Found while building:** the practice copy's real AI would act beside the script, which led to
  decision 9 (agents off duty).
- **Found while testing:** events raised in the first seconds after the agents go off duty still
  woke them, because the seat runtime routes from a cache reloaded every 5 seconds
  (`agent/seats/routing.py`); in week company 4 about 20 real runs (roughly 800,000 tokens) ran on
  the starting data, and one of them raised the COL-00003 reminder request with a 24-hour wait.
  `week.py` now waits 15 seconds after taking the agents off duty; week company 5 had no agent
  runs at all, and its reminder request has its one-hour wait.
- **Checked** end to end through the course server for darshana: the week company made and
  played (34 events, each as intended: the limit, the rule, the readings, the refused bill), the
  summary read live, the lesson's steps rendered in a browser with the week's sign-ins.
