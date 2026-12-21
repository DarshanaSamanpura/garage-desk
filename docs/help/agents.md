# Agents

## What the agents are

An agent is an AI that holds a seat on the company's chart, beneath the person who supervises
it. It does only what its supervisor gave it, within its limits, and anything it may not do
alone goes to a person first. Agents never talk to each other: they work through the records,
and one agent's work wakes the next.

- **Intake:** drafts the job card when a car is booked or checked in (see Jobs).
- **Customer Comms:** asks customers to approve estimates, sends the "your car is ready" email,
  and reads customers' text replies (see Estimates).
- **Customer Care:** follow-ups after a visit and service reminders when a vehicle is due.
- **Parts,** one per garage: reserves parts, drafts purchase orders and records supplier bills
  (see Parts).
- **Receivables:** reminders for overdue invoices and monthly statements (see Money).
- **Operations Watch:** each morning, one summary of what is stuck, in the System
  Administrator's inbox. It only reads.
- **The Screen Assistant:** answers in the Assistant panel (see The Assistant panel below).
- **Personal assistants:** agents people create for themselves (see below).

## The inbox: what the agents ask

Where: Inbox, in the top bar, with the number waiting.

When an agent wants to do something it may not do alone (email a customer, go over a limit,
anything that cannot be undone, or anything it is unsure of), Garage Desk stops it and puts the
request in its supervisor's inbox, with exactly what it wants to do. Nothing happens until a
person decides.

Needs you lists what is waiting, most urgent first, with the time left before it moves up the
chart. Select a request to read it. Its heading is Garage Desk's own reason, such as
"customer:email is external and not pre-authorized": this sends something outside the company,
so a person confirms it. Why this is asking you says the same in plain words, and who decides.
Read the body: that is what will happen.

## Approving, correcting, rejecting, taking over

- **Approve:** it runs straight away, as you, and the request moves to Decided. You can also
  write "yes, go ahead" in the request's conversation: only a clear yes or no counts; anything
  else stays a message and nothing runs.
- **Correct…:** change the details (the wording of an email, say). Your version runs as you
  straight away, and the agent learns from what you changed.
- **Reject…:** runs nothing. Say why, so the agent learns what you want instead.
- **Take over:** closes the request; you deal with it yourself, outside the agent.
- **A question:** when an agent asks rather than proposes, answer under Your reply, or press
  I'll handle it or No — reject….

If the agent changes its proposal while you are reading, the old version will not run: "the
proposal is now version 2 — review it before deciding".

## Teaching an agent by correcting it

When you correct a proposal, the change is kept and the agent is taught it: next time it writes
it your way. Change only what is wrong; the agent learns from exactly what you changed, so
deleting a line teaches it to leave that line out. Would the agent be allowed this? checks your
version as the agent, without doing anything. Untick Teach the agent this for a one-off ("this
customer asked for Tuesday"). After it runs, the request says Learned from your edit, or kept,
not taught.

Some corrections are never taught: purchase orders, payment reminders and statements. A change
there is a figure or a record, true only that once, so the change is kept and the box is not
shown.

## Why a request reached you

A request goes to the seat the agent reports to. It moves on in two cases:

- The seat is vacant: on the chart it says where its requests go instead (the CEO, at the top).
  Appoint someone and the agent's requests go to them.
- Nobody decided in time: a request waits 24 hours, then moves one step up the chart. At the
  top (the CEO, or the Owner at Mitsubishi) it stays and is marked overdue.

A customer waiting for an answer should not wait because a manager is on leave.

## My agents, Bottlenecks and Spend

Who: whoever supervises an agent sees it, and everyone above them; the CEO and the System
Administrator see every agent.

- **Organisation → My agents:** every agent beneath you, its job in a sentence and what it may
  do. Details opens its page.
- **Organisation → Bottlenecks:** the work waiting for each agent and the requests waiting on
  people, with the oldest.
- **Organisation → Spend:** what each agent used today, this week and this month against its
  budget: 200 calls a day each at the start, Operations Watch 50. Near the budget its supervisor
  is warned; at it, the agent stops and asks.
- **Organisation → How work moves:** which business events wake which agents.

## An agent's page

Read it top to bottom: it is the agent's whole contract.

- **Working, or Stopped,** and its job in a sentence.
- **Its job:** the standing instruction it works from. Edit to change it.
- **What it remembers:** its memory instructions (see below).
- **What it is told:** exactly what the agent reads at the start of every run, never reworded:
  what it may do with each limit and whether it asks first, what it is waiting on, and the five
  newest lessons it was taught.
- **What it may do:** each action and any limit ("orders up to LKR 50,000"). Give it more…,
  Add a limit, Take away.
- **Work it picks up:** the business events that wake it. Wake it when….
- **Schedules:** when it works on its own, in Colombo time. Add a schedule…, Delete….
- **Budget and waiting:** calls per day, week or month, and how long its requests wait before
  moving up.
- **Activity:** the last 7 days, a line a day: how often it ran, what woke it, what failed and
  how much AI it used, then its latest runs.
- **What people corrected:** each change a person made before approving, before and after, who
  made it and whether it is taught. Withdraw stops the agent being told a lesson that turned out
  wrong.

Who changes it: the person it reports to, and those above them. You can only give an agent what
your own position may do, and anything external or irreversible it tries still comes to your
inbox. Move beneath another seat… hands it to another supervisor (Garage Desk first shows what
it would lose); Retire this agent… stops it for good, and what it did stays in the records.

## What an agent remembers

Each agent has its own memory instructions, in four parts:

- **Remember:** what it keeps to do its job better ("this customer prefers a call").
- **Never remember:** what it must always re-read instead, such as prices, amounts, stock,
  contact details and whether something was approved.
- **Link it to:** what it ties a memory to: a vehicle by registration or model, a customer, a
  job or visit, or a parts supplier.
- **Look first:** what it recalls before acting.

They change nothing the agent may do. Intake, Customer Comms, Customer Care, Parts, Receivables
and Operations Watch start with instructions agreed for each. Whoever manages the agent changes
them under What it remembers on its page and presses Save; Suggest asks the setup assistant to
draft them from what the agent does, for you to check and edit before saving. Nothing is saved
until you save it. A new agent starts with none, and until some are agreed it remembers only
what its job plainly needs and asks.

## Stopping an agent

Who: the person it reports to and those above them, for the agents beneath them; everyone, for
their own assistant. Only the CEO and the System Administrator stop every agent at once.

If an agent is doing something wrong (sending duplicate messages, say), press Stop… on its page
and write why. It stops at once: nothing wakes it, its schedules wait, and its page and the
chart say who stopped it, when and why. Resume starts it again; schedules it missed run once.
Garage Desk also stops an agent by itself if it raises more than 60 events a minute three times
in an hour, and tells its supervisor.

## Rules: letting an agent act without asking

Who: only the CEO (the Owner at Mitsubishi). The System Administrator can too, but by company
policy leaves rules to the CEO.

Under What it may do, each line says how the agent asks: on its own (within its limit), "asks a
person first", "always asks a person: it can't be undone", or "always asks a person: Garage
Desk's rule". Where an action may go without asking, the CEO sees Set a rule….

A rule is a sentence and the condition behind it: when the condition holds, the agent goes
ahead without asking; otherwise it asks as before. Garage Desk starts with one: Receivables
sends a payment reminder without asking when the invoice is more than 14 days overdue and no
reminder went in the last 7 days. The "your car is ready" email also goes without asking.

A rule never lifts a limit. Refunds, credit notes, write-offs, supplier payments and sending
purchase orders never go without asking. Each step done under a rule shows in the case's
history: "without asking, under the rule … set by …".

## When an agent cannot act

An agent that cannot do something never does it another way: it stops and says so where a
person will see it.

- **It needs a person's yes:** a request in its supervisor's inbox. Approve, correct, reject or
  take over.
- **It is unsure, or something does not add up:** a question in its supervisor's inbox, in its
  own words. Answer it or take it over.
- **Something it needs is missing** (a customer's email, an operation on the labour list):
  "Missing: …" in the inbox of whoever looks after it, with how often it was reported. Add what
  is missing and the report closes.
- **Someone stopped it:** its page and the chart say "Stopped by … on …: why". Resume once the
  reason is dealt with.
- **Near its budget:** "<agent> has used 80% of its daily calls budget" in its supervisor's
  inbox. Raise the budget, or let it stop for the day.
- **Budget spent:** "the daily budget for calls is spent (200 of 200) — no new work until it is
  raised". Its work waits until tomorrow or until the budget is raised.
- **Work waited too long:** "<case> has waited over 4 hours for <agent>" in its supervisor's
  inbox. Do the work yourself, or find out why.
- **A chat took too long:** "Sorry — that's taking longer than expected. Please try again."
- **Set up wrongly, or the AI is not available:** in chat, "This agent cannot act right now: …".
  Tell the System Administrator.

## A personal assistant

Who: everyone except Vendor Support, beneath their own seat.

A personal assistant is an agent of your own: a short list each weekday of cars waiting for
collection, say. It holds part of your position's authority, its requests come to your inbox,
and it stays with the seat if you leave. It coordinates other agents only through the records.

Where: Organisation → My agents → New agent….

- **By conversation:** Change by conversation on its page. The setup assistant proposes its job,
  what it may do, its schedule and its budget, and nothing changes until you apply each
  proposal.
- **By hand:** name it (leave system agent unticked for garage business), write Its job,
  including what it must never do, Give it more… once per action, Add a schedule…, and Add a
  budget….

Give every new agent a budget: one created on My agents starts with none, unlike the starting
agents. Calls per day, warn at 80%, before it starts work. Talk to it opens a chat with any agent
you manage.

## The Assistant panel

Where: Assistant, in the top bar, beside every screen.

Who: everyone who works in the system; not Vendor Support.

Ask it about the screen you are on: how to get something done here, which screen or report
answers a question, and who can do what you cannot. It sees only what you may see.

On a form it knows (adding an estimate, or pricing one), it can fill the form from what you tell
it. The filled fields are tinted, it says where each value came from, Undo fill puts the form
back, and you always check and save it yourself: it never saves anything for you. What you
change before saving teaches it, except amounts, which are kept but never taught. If an
administrator stops it, the panel says so and every form works by hand.
