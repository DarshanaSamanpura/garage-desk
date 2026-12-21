"""Garage Desk's agents' memory instructions, as approved one agent at a time.

DERIVED FROM docs/plans/agent-memory.md ("Garage Desk's drafts", approved 2026-10-20),
AGENT.md §6, CRADLE-DECISIONS.md #106 and Decision 108. Keyed by the agent seat's
template-key suffix, like ``garage_agents.AGENTS``; each holds the four parts Cradle
stores (``agent.seats.memory.PARTS``). ``garage_agents.apply`` sets them only on a seat
that has none, so what a manager changes in the app is never overwritten. Personal
assistants start with none. The Screen Assistant, which Cradle opens, has its own
(``SCREEN_ASSISTANT``, approved 2026-10-21, Decision 111): its memory is shared by everyone
who asks, so it keeps methods, never one case; Cradle's fixed rule stays outside them.
"""

from __future__ import annotations

MEMORY: dict[str, dict[str, str]] = {
    "_intake": {
        "remember": "\n".join((
            "- A vehicle's repeat complaints (\"third visit for the same clutch judder\", \"AC weak "
            "again after regas in March\").",
            "- What the customer declined last time and may be offered again (\"declined timing "
            "belt at 95,000 km\").",
            "- How this customer usually describes problems, so the complaint is drafted right "
            "(\"says 'noise from the front' and means the brakes\").",
            "- Labour that keeps going together for a model (\"Navara clutch job always needs the "
            "flywheel check (CLU-03)\").",
            "- An operation the labour list lacked, once reported as a gap, so it isn't reported "
            "again.",
        )),
        "never_remember": "\n".join((
            "- Prices, labour hours, amounts or stock: always re-read the labour list and the "
            "record.",
            "- Mileage or service dates as facts: always re-read the vehicle; remember only a "
            "pattern (\"does about 2,000 km a month\").",
            "- Phone numbers, emails or addresses.",
        )),
        "link_to": "\n".join((
            "- The vehicle, by registration, for anything about that car.",
            "- The vehicle model, for patterns across a model.",
            "- The customer, for how they describe things and what they decline.",
            "- The job or visit, only when it is about that one visit.",
        )),
        "look_first": (
            "- Before drafting, recall the vehicle's repeat complaints and declined work, and the "
            "model's usual labour pairs, and mention them in the job card's notes."),
    },
    "_customer_comms": {
        "remember": "\n".join((
            "- How each customer prefers to be told (\"wants a call, not texts\", \"reads email "
            "only in the evening\", \"prefers Sinhala\"). Sinhala is kept although messages are "
            "English-only today.",
            "- How this customer says yes or no (\"always replies 'ok go ahead'\", \"'ok' from him "
            "means he read it, not that he approves\"), to tell a clear YES from an unclear one.",
            "- Replies that were unclear before, and what they turned out to mean once the "
            "supervisor settled them.",
            "- Wording that worked or caused confusion (\"customers ask what 'labour' means; say "
            "'workshop time'\").",
            "- Who to talk to (\"the company car's approvals come from the fleet manager, not the "
            "driver\").",
        )),
        "never_remember": "\n".join((
            "- Phone numbers, emails or addresses: always re-read the customer.",
            "- Estimate amounts or contents: always re-read the estimate.",
            "- That a customer approved something: approvals live only in the record, each one "
            "recorded fresh.",
            "- The text of customers' messages.",
        )),
        "link_to": "\n".join((
            "- The customer, for preferences, ways of replying and who decides.",
            "- The job or visit, only for something about that one job.",
        )),
        "look_first": "\n".join((
            "- Before writing, recall how the customer prefers to be told and what wording suits "
            "them.",
            "- Before classifying a reply, recall how they usually say yes or no and any earlier "
            "unclear replies; if it is still not a clear YES, leave it for the supervisor.",
        )),
    },
    "_customer_care": {
        "remember": "\n".join((
            "- How each customer took follow-ups and reminders (\"replied with thanks\", \"asked "
            "not to be reminded\", \"came in two weeks after the reminder\", \"ignores reminders, "
            "books when the light comes on\").",
            "- What the customer said in reply to a follow-up that matters next visit (\"noise came "
            "back after a week\", \"happy with the new tyres\"), as a short note, never their "
            "words.",
            "- When reminders work for this customer (\"books if reminded a month ahead\", \"only "
            "before long trips in April\").",
            "- How the vehicle is used, from what the customer said (\"daily Colombo–Kandy runs\", "
            "\"weekend car only\").",
            "- Sends the supervisor held back, and why (\"don't remind fleet cars; the fleet "
            "manager books them\").",
        )),
        "never_remember": "\n".join((
            "- Phone numbers, emails or addresses.",
            "- Service due dates or mileage as facts: always re-read the vehicle.",
            "- What was done on a job or what it cost: always re-read the job.",
            "- The text of customers' replies.",
        )),
        "link_to": "\n".join((
            "- The customer, for how they take reminders and when they work.",
            "- The vehicle, by registration, for how it is used and what came back after a job.",
            "- The job or visit, for something said about that one job's work.",
        )),
        "look_first": "\n".join((
            "- Before drafting, recall how the customer takes follow-ups and reminders, when they "
            "work, and anything the supervisor held back before.",
            "- If they asked not to be reminded, draft nothing and say so in the day's work.",
        )),
    },
    "_parts": {
        "remember": "\n".join((
            "- How each supplier behaves (\"usually two days late on Jaffna orders\", \"sends part "
            "of an order and the rest later\", \"always quotes the old price, the bill comes "
            "higher\", \"closed on Poya days\").",
            "- How each supplier's bill looks (\"puts our PO number in the remarks\", \"bills under "
            "their parent company's name\", \"one bill covers two orders\"), to match bills.",
            "- Parts that run short again and again, and on which models (\"Navara clutch kits go "
            "fast in the dry season\").",
            "- Equivalent parts the supervisor accepted (\"OEM filter out of stock; the Bosch one "
            "accepted for this model\"), only what was actually approved.",
            "- What the supervisor decided when asked (\"splitting an order to stay under the limit "
            "is not allowed\", \"brake pads from Supplier X only\"), so the same thing isn't asked "
            "twice.",
        )),
        "never_remember": "\n".join((
            "- Prices, totals, quantities or stock levels: always re-read the stock, the PO and the "
            "bill.",
            "- Supplier contact or bank details.",
            "- That a part was reserved, ordered or received: those live only in the records.",
        )),
        "link_to": "\n".join((
            "- The parts supplier, for how they deliver and bill.",
            "- The vehicle model, for parts that run short or equivalents accepted for that model.",
            "- The job or visit, only for something about that one job's parts.",
        )),
        "look_first": "\n".join((
            "- Before choosing a supplier or drafting an order, recall that supplier's delays and "
            "partial deliveries and the supervisor's earlier decisions.",
            "- Before matching a bill, recall how that supplier's bills look.",
            "- If a part is short, recall equivalents already accepted for that model and offer "
            "them to the supervisor as a question, never order one unasked.",
        )),
    },
    "_receivables": {
        "remember": "\n".join((
            "- Each customer's paying habits (\"usually pays after the second reminder\", \"pays "
            "at month end when salaries come\", \"pays in two parts\").",
            "- Promises to pay, with their date (\"said he'll pay on the 25th\"), kept until the "
            "date passes, then checked against the invoice.",
            "- What happened after reminders (\"text worked, email ignored\", \"upset at a reminder "
            "sent the day after a promise\").",
            "- Who pays for whom (\"the company pays this driver's car\", \"the son pays his "
            "father's bills\").",
            "- Disputes the supervisor knows about (\"disputes the alternator charge; the Finance "
            "Officer is handling it, don't remind until told\").",
            "- What the supervisor decided when asked (\"no reminders to this customer during "
            "Ramadan\").",
        )),
        "never_remember": "\n".join((
            "- Amounts, balances, invoice totals or what was paid: always re-read the invoice and "
            "payments.",
            "- Phone numbers, emails, addresses or bank details.",
            "- That an invoice is overdue or paid, as a fact: always re-read the invoice.",
        )),
        "link_to": "\n".join((
            "- The customer, for habits, promises, who pays, and what works.",
            "- The job or visit, for a dispute about one invoice's work.",
        )),
        "look_first": "\n".join((
            "- Before any reminder or statement, recall the customer's habits, any promise not yet "
            "due, any dispute, and what the supervisor decided.",
            "- If a promise or dispute applies, hold the reminder and say why in the run's result. "
            "The rule (Decision 102) only allows a reminder without asking; it never forces one.",
        )),
    },
    "_operations_watch": {
        "remember": "\n".join((
            "- What it already reported, and when (\"JC-104 stuck waiting for parts, reported 3 "
            "days running\"), so the summary says \"still stuck, 4th day\" rather than repeating it "
            "as new.",
            "- What the System Administrator said about an item (\"known, waiting on the insurer; "
            "don't report until the 30th\", \"this budget warning is expected at month end\").",
            "- Patterns over time (\"Jaffna's part requests wait longer every Monday\", "
            "\"Receivables nears its budget on the 1st\").",
            "- What counts as normal here (\"jobs waiting for an insurer usually take a week\").",
            "- Gaps already raised by other agents, so the same missing data isn't reported twice.",
        )),
        "never_remember": "\n".join((
            "- Counts, amounts, budgets or spend as facts: always re-read today's figures.",
            "- Customers' or suppliers' details.",
            "- That something is resolved: check the records every morning.",
        )),
        "link_to": "\n".join((
            "- The job or visit, for a job reported as waiting.",
            "- The parts supplier, for delays traced to one supplier.",
            "- Agents, garages, inbox items and purchase orders have no anchor kind: those memories "
            "stay unlinked, recalled by search.",
        )),
        "look_first": (
            "- Before writing the summary, recall recent days' reports and what the System "
            "Administrator said about each item; mark each item new, still open (with its days), "
            "or back again."),
    },
}

#: The Screen Assistant's (``cradle:screen_assistant``), set the same way: only on none.
SCREEN_ASSISTANT: dict[str, str] = {
    "remember": "\n".join((
        "- Where things are and how they are done here, learned from people's questions (\"people "
        "look for the labour rate under Money; it is on Workshop → Labour list\").",
        "- Which help sections answered which kind of question, and which questions the help did "
        "not answer, so they can be reported as gaps in the help.",
        "- How people describe work when asking for a fill, mapped to labour codes (\"'front pads' "
        "means BRK-01\").",
        "- Lessons from corrected fills, as methods: \"people add the scan (DIA-01) to brake jobs\", "
        "never one customer's amounts.",
    )),
    "never_remember": "\n".join((
        "- Any amount, price, rate or stock figure: always read the lists.",
        "- A customer's, vehicle's or job's details, or anything about one person's case: your "
        "memory is shared by everyone who asks.",
        "- Who asked what, or anything one person can see and another cannot.",
        "- That something was saved: the person always saves, and the record is the truth.",
    )),
    "link_to": "\n".join((
        "- The vehicle model, for labour that goes with a model (\"Navara clutch jobs include "
        "CLU-03\").",
        "- Nothing else: help questions stay unlinked, recalled by search.",
    )),
    "look_first": "\n".join((
        "- Before filling a form, recall how people describe work and which codes go together.",
        "- Before answering a \"how do I…\", search the help (`search_documents`) and answer from "
        "the sections it finds; recall how people looked for it before, and which questions the "
        "help did not answer.",
    )),
}
