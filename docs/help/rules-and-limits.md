# Rules and limits

## How Garage Desk refuses

When you try something the rules do not allow, Garage Desk refuses and says why, in a red
message under the button. It never half-does an action: a refused one changes nothing. Some
actions are not refused but simply not offered: Issue the invoice… appears only on a job ready
for collection, and Customer said yes only on a priced estimate.

A refusal like "Not permitted: this needs estimate:apply_large_discount." means your position
does not include that action; the end is the action's technical name. Ask whoever may do it, or
ask your garage manager or the System Administrator whether your position should. Garage Desk
checks every action again whatever the screen shows, for people and agents alike.

## The garage's main rules

- **No work without the customer's yes.** Extra work cannot be recorded until the customer has
  approved its price (see Estimates).
- **A customer agrees only to a price.** An estimate must be priced before the customer's answer
  is recorded.
- **Discounts above 10% are a manager's decision** (see Estimates).
- **One job, one invoice, and a job closes only when its invoice is settled** (see Money).
- **Mechanics and foremen never see prices,** and storekeepers and mechanics never see customers'
  contact details. Hidden fields are absent from every screen, not greyed out.
- **Each garage sees only its own records;** head office sees every garage; no company ever sees
  another's (see People and access).
- **A closed day takes no more money:** no payments or refunds at that garage until tomorrow
  (see Money).
- **Anything that leaves the company or cannot be undone, an agent asks a person first.**
  Refunds, credit notes, write-offs, supplier payments and sending purchase orders always ask,
  whatever any rule says (see Agents).
- **Giving money back is the CEO's** (the Owner at Mitsubishi), by company policy.

## What cannot be undone

These are permanent the moment you confirm them. Garage Desk asks you to confirm each one, and
the button says so.

- **Issuing an invoice.** Corrections are credit notes, issued by the CEO.
- **Recording a payment.** It cannot be deleted; tell Finance straight away if one was wrong.
- **Sending a message.** A text or email cannot be called back.
- **Recording the customer's yes or no.** If they change their mind about declined work, add a
  new estimate.
- **Sending a purchase order** to a supplier.
- **Recording a supplier bill, and paying it.**
- **Closing a day's cash-up.** It can never be reopened.
- **Credit notes, refunds and write-offs.**
- **A line of work recorded on a job.** Correct it with a note.

Everything anyone does, people and agents, is recorded in the company's audit log: who did what,
and when. That record is kept for seven years.

## What the pilot does not do yet

Garage Desk is in its first phase. You will notice these:

- **Texts never leave the system.** There is no real SMS service yet: a sent text is stored and
  marked SMS stub. Emails do go out. Customer replied… on Messages records a text as if the
  customer had sent it; it is a tester's tool.
- **Names and references:** jobs show the advisor by email address, not by name; purchase orders
  are numbered by the first eight characters of an internal reference (347759b7), not a running
  number; inbox requests show the job and customer by internal id, so read the body.
- **Refusals use the system's words:** a garage's key ("colombo"), ISO dates (2026-10-12),
  amounts without thousands separators, and stage names: open means Checked in, in_progress In
  the workshop, completed Ready for collection.
- **Mechanics are assigned by typing a name,** not chosen from a list, so agree one spelling per
  person: "Kamal" and "kamal" are two names on the board's filter.
- **No sign-off step:** the foreman checks the work in person; Garage Desk records only the
  advisor marking the job ready.
- **No "on the clock" sign:** after Clock on, nothing changes until Clock off.
- **Stores:** an order is received whole, never in part; a part fitted does not change stock;
  the Issued tab on Part requests stays empty, since nothing records a part leaving the stores.
- **Finance:** suppliers are paid bill by bill, with no payment run; there is no ageing report
  (30/60/90 days).
- **Access:** grants are one at a time; a position moved to another garage keeps its old
  garage's restrictions until an administrator changes them.
- **Agents:** an agent created on My agents starts with no budget; a rule's condition is written
  in Garage Desk's own terms, and a new kind of rule may need the developers; "Would the agent be
  allowed this?" is offered on requests only; a lesson repeats the whole field a person changed.

## Words used in Garage Desk

- **Appoint / end:** put a person in a position / take them out of it.
- **Booking:** a day and time reserved for a car, with what the customer wants done.
- **Cash-up:** the end-of-day count of the till against the cash payments recorded.
- **Check-in:** receiving the car and opening its job.
- **Complaint:** what the customer says is wrong, in their words. Not a complaint about the
  garage.
- **Correction, lesson:** what a person changed in an agent's proposal before approving it.
  Taught, it becomes a lesson the agent reads every run; withdrawn, it stops.
- **Credit note:** a record that lowers what a customer owes, correcting an invoice. CEO only.
- **Dry run:** Garage Desk asking itself whether an agent would be allowed something, without
  doing it. "Why this is asking you" is a dry run.
- **Due date:** the day an invoice must be paid by: 14 days after issue, unless Finance or the
  CEO changed it, with a reason.
- **Estimate:** a piece of work with a price, for the customer to agree to. As booked is the work
  the car came in for; extra work found is anything found on the way.
- **Fill:** the Assistant panel entering values into a form for you to check and save.
- **Foreman:** the senior mechanic who assigns jobs and checks the work.
- **Free:** on hand less reserved: what can still be promised.
- **Grant / revoke:** add an action to a group / take it away.
- **Group:** what a kind of position may do and may not see. Positions hold groups.
- **Invitation:** permission for one email address to join the company, valid for a week.
- **Invoice:** the bill, built from the approved estimates. Permanent once issued.
- **Job:** everything done to one car on one visit, from check-in to collection.
- **Job card:** the workshop's written instructions for a job.
- **Join:** become part of the company after confirming an invited email. It gives no access by
  itself.
- **LKR:** Sri Lankan rupees. Every amount is in rupees.
- **Memory instructions:** what an agent remembers, never remembers, links its memories to, and
  recalls first.
- **Missing (gap report):** an agent's report that something it needs does not exist, sent once
  to whoever looks after it.
- **On hand:** how many are physically on the shelf.
- **Overdue:** owed and past its due date.
- **Payables:** money the company owes suppliers: recorded bills not yet paid.
- **Personal assistant:** an agent beneath your own seat, doing work you give it.
- **Position (seat):** a place on the chart, held by a person or an agent.
- **Promise:** the time the customer was told the car would be ready.
- **Purchase order:** an order to a supplier: parts, quantities, cost. Draft, then sent, then
  received.
- **Receivables:** money customers owe: every invoice not yet settled.
- **Receive:** take a delivered order into stock.
- **Refund:** money given back to a customer: only what they overpaid.
- **Reminder:** an email to the customer about one overdue invoice. At most once a day.
- **Reorder level:** when free stock falls to this, order more.
- **Request (inbox item):** what an agent wants to do, or asks, held for a person to decide.
- **Reserved:** on hand, but set aside for a job.
- **Restriction:** a limit on one kind of record: columns hidden, or only rows matching one
  condition, such as garage is colombo.
- **Retire:** take a position or an agent off the chart for good. Its history stays.
- **Rule:** a condition under which an agent goes ahead without asking. Never lifts a limit.
- **Settled:** nothing more owed: paid, credited or written off.
- **Statement:** an email listing everything a customer owes. At most once a month.
- **Stopped:** an agent nothing wakes until a person resumes it.
- **Supplier bill:** what a supplier charges for an order, recorded against it, then paid by
  Finance.
- **System agent:** an agent that looks after the system, such as Operations Watch, rather than
  the garages' business.
- **Terms:** when a supplier expects to be paid, such as 30 days.
- **Vacant seat:** a position nobody holds. Its agents' requests go to the seat above.
- **Version:** one form of a request. A correction makes a new version; only the version you saw
  is approved.
- **Walk-in:** a customer who arrives without a booking.
- **Write-off:** giving up the whole of what is still owed on an invoice. CEO only.
