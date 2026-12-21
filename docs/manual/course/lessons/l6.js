/* Lesson 6: Getting paid, as Kumari. Source: docs/manual/advisor.html (#s-extra to #final)
 * and the verified code paths named in each step's hood. */
COURSE_LESSON("l6", {
  steps: [
    {
      id: "s1",
      title: "Extra work: price it, ask, record the answer",
      body: `
<p>Back at the front desk. Kamal's finding on Ruwan's car (worn pads, scored discs) appears on the job card as a second estimate: <b>extra work found</b>, <b>Not priced yet</b>. This is a <b>supplementary estimate</b>. A mechanic can describe a problem but <b>never sets a price</b>. That's the advisor's job.</p>
<ol>
  <li><b>Price it</b>: Kumari ticks <b>BRK-01 Replace front brake pads</b> on the labour list (1 hour at Colombo's LKR 4,500) and enters LKR 9,700 for parts and disc skimming: LKR 14,200 in all.</li>
  <li><b>Apply a discount</b>, if the garage wants to. Kumari gives 5% goodwill for a first visit (up to 10% is hers to give). The estimate now reads 13,490.00.</li>
  <li><b>Ask the customer.</b> On the job's <b>Messages</b> tab: <b>Text the customer</b>, <b>Email the customer</b>, or simply phone.</li>
  <li>When they answer, press <b>Customer said yes</b> (or no) on the estimate.</li>
</ol>
<p>The money panel now shows LKR 13,490 waiting on the customer, and LKR 31,990 in total if he says yes. Kumari texts Ruwan what was found, what it costs, and exactly how to answer. He replies "Yes please go ahead". She reads it on the <b>Messages</b> page and records the yes. Only then can Kamal record the brake work, choosing it under <b>Under</b>, so the work is tied to the estimate the customer agreed.</p>
<div class="note why"><b>Write the message so the answer is clear</b>Say what was found, what it costs, and exactly how to reply ("Reply YES to go ahead"). A vague answer is not a yes. Phone the customer and confirm before you record it.</div>`,
      tryIt: { as: "kumari@nissan.example", do: `<p>Open your test job from lesson 3, which still has the extra work Kamal reported. <b>Price it</b> with labour from the list plus parts and other, then <b>Apply a discount</b> of 5% and watch the money panel change.</p>
<p>On the <b>Messages</b> tab, <b>Text the customer</b> with the finding, the price and "Reply YES to go ahead". (In this pilot texts are only recorded, never sent to a real phone.) Then, as if they had called you back, press <b>Customer said yes</b>. (Pricing it also woke Customer Comms, as in Lesson 3: its own request to text the customer may be waiting in the Service Manager's inbox. Your yes makes it unnecessary.)</p>
<p>Sign in as <b>kamal@nissan.example</b>: the extra work is now offered under <b>Under</b> in Record work. Record it.</p>` },
      read: [
        { label: "Advisor: 9. Extra work found: price it, ask, record the answer", href: "../advisor.html#s-extra" }
      ],
      hood: [
        { path: "backend/agent/services/workshop/estimates.py", note: "raise_supplementary inserts kind \"supplementary\" with no amount (status draft). price_estimate sets the amount and moves it to awaiting_customer. apply_discount stores discount_pct, refused above 10%." },
        { path: "backend/agent/services/messaging/send.py", note: "sms_customer and email_customer are declared risk=\"external\": anything that leaves the company is the highest-care kind of action. The SMS is a stub: Garage Desk records it and never sends it to a real phone. An exact repeat for the same case is refused by a dedupe key." }
      ],
      keyIdea: `<p>The mechanic finds, the advisor prices, the customer decides. Three people, in that order, every time extra work appears.</p>`,
      checks: [
        { id: "q1", type: "mc", q: "Kamal reports extra work. Who puts the price on it?",
          options: [
            { t: "Kumari, the advisor", ok: true, why: "Right. A mechanic describes the problem but never sets a price. Mechanics don't see prices at all." },
            { t: "Kamal, since he knows the job", ok: false, why: "He knows the work, but prices are hidden from mechanics. Pricing is the advisor's job." },
            { t: "The customer", ok: false, why: "The customer agrees to a price. The garage sets it." }
          ] },
        { id: "q2", type: "mc", q: "An estimate of LKR 14,200 has a 5% discount. What will the customer be asked to approve?",
          options: [
            { t: "LKR 13,490", ok: true, why: "Right. 14,200 less 5% is 13,490, and that is also what the invoice line will be." },
            { t: "LKR 14,200, with the discount taken off at payment", ok: false, why: "The discount is on the estimate, so the customer agrees to the discounted price, and the invoice uses it." },
            { t: "LKR 13,490 plus a separate 710 discount line", ok: false, why: "There's one figure to agree: the price after the discount, shown with the original beside it." }
          ] },
        { id: "q3", type: "mc", q: "Why does Kamal choose the extra work under “Under” when he records it?",
          options: [
            { t: "So the work is tied to the estimate the customer agreed to.", ok: true, why: "Right. Only approved extra work appears in that list, which links the work done to the yes." },
            { t: "So the foreman knows who did it.", ok: false, why: "Who recorded it is kept anyway. Under ties the work to the approved estimate." },
            { t: "So the price is added to the invoice.", ok: false, why: "The invoice is built from approved estimates. Under links Kamal's work record to one." }
          ] },
        { id: "q4", type: "mc", q: "Kumari texts the customer. What does that text actually do in this pilot?",
          options: [
            { t: "It's recorded on the job's messages, but never sent to a real phone.", ok: true, why: "Right. SMS is a stub in the pilot. Email does go out (to the practice mailbox at :8025)." },
            { t: "It goes to the customer's phone.", ok: false, why: "Not in this pilot: SMS is recorded only. That's a pilot limit, not how a live garage would run." },
            { t: "It approves the estimate automatically.", ok: false, why: "Sending a question never approves anything. Only the customer's answer, recorded, does." }
          ] }
      ]
    },
    {
      id: "s2",
      title: "When the customer says no, and what stays decided",
      body: `
<p>Customers don't always say yes. When they say no, press <b>Customer said no</b>. The estimate shows <b>Declined</b>, the money panel moves its amount to <b>Declined</b>, and Kamal's <b>Under</b> list doesn't offer it. Declined work is <b>not done and not invoiced</b>, but it stays on the job, so there's always a record that it was offered.</p>
<p><b>A decision stays decided.</b> Recording the customer's yes or no is permanent. If a customer changes their mind about declined work, add a <b>new estimate</b> for it. Don't try to flip the old one.</p>
<p>This is the same idea as lesson 1's invoices: something that happened is never rewritten. A new record says what happened next.</p>`,
      tryIt: { as: "kamal@nissan.example", do: `<p>As Kamal, report a second piece of extra work on your test job (for example "Cabin filter blocked; replace"). Sign in as Kumari, price it, and record that the customer said <b>no</b>.</p>
<p>Check the money panel: the amount sits under Declined. As Kamal, open Record work: the declined work isn't offered under <b>Under</b>.</p>` },
      read: [
        { label: "Advisor: What cannot be undone", href: "../advisor.html#final" },
        { label: "Advisor: Practise, exercise 5", href: "../advisor.html#practise" }
      ],
      hood: [
        { path: "backend/agent/services/workshop/estimates.py", note: "record_customer_decision only accepts an estimate in awaiting_customer, so a decided estimate (approved or declined) can't be decided again: \"estimate is declined — this needs it awaiting_customer\"." },
        { path: "backend/agent/services/accounts/invoices.py", note: "_lines builds the invoice from estimates that have an amount and are not declined: the booked (initial) estimate plus supplementary estimates that are approved, each less its discount." }
      ],
      keyIdea: `<p>A no is recorded just as carefully as a yes. And neither is ever rewritten: a change of mind is a new estimate.</p>`,
      checks: [
        { id: "q1", type: "mc", q: "The customer declined extra brake work yesterday. Today they phone and say “actually, do it”. What does Kumari do?",
          options: [
            { t: "Add a new estimate for the work, then record their yes on that.", ok: true, why: "Right. A decided estimate stays decided. A change of mind is a new record." },
            { t: "Change the old estimate from Declined to Approved.", ok: false, why: "Recording a decision is permanent, and Garage Desk refuses to decide an estimate twice." },
            { t: "Tell Kamal to go ahead; the old estimate covers it.", ok: false, why: "Declined work is never offered for recording. The yes must be on a live estimate." }
          ] },
        { id: "q2", type: "mc", q: "What happens to declined work at invoicing?",
          options: [
            { t: "It never appears on the invoice.", ok: true, why: "Right. The invoice is for approved work only. Declined work isn't done, so it isn't charged." },
            { t: "It appears at zero cost.", ok: false, why: "It doesn't appear at all." },
            { t: "It appears, marked as declined.", ok: false, why: "The job keeps the record of the offer. The invoice lists only what's charged." }
          ] },
        { id: "q3", type: "mc", q: "Why keep a declined estimate on the job instead of deleting it?",
          options: [
            { t: "So there's always a record that the work was found and offered.", ok: true, why: "Right. If the brakes fail next month, the garage can show it told the customer and they said no." },
            { t: "So it can be invoiced later.", ok: false, why: "Declined work is never invoiced. A new estimate is needed if they change their mind." },
            { t: "It's kept only until the job closes.", ok: false, why: "It stays in the vehicle's history for good, like everything else on the job." }
          ] }
      ]
    },
    {
      id: "s3",
      title: "Ready for collection, and telling the customer",
      body: `
<p><b>10. Ready for collection.</b> When the workshop says the car is finished (at Nissan, after the foreman has checked the work), Kumari presses <b>Work done — ready</b>. The job moves to <b>Ready for collection</b>, and <b>Issue the invoice…</b> becomes available.</p>
<p>Then she tells the customer. On the <b>Messages</b> tab, <b>Tell them it's ready</b> emails a standard "your car is ready" message. Garage Desk <b>won't send the same message twice</b> for the same job, so a double click never spams the customer.</p>
<p>The job's Messages tab now holds the whole conversation: the text about the brakes, Ruwan's reply, and the ready email.</p>
<div class="note"><b>Actions appear only when they make sense</b>Some actions aren't refused, they're just never offered: <b>Issue the invoice…</b> appears only when a job is ready for collection, and <b>Customer said yes</b> only on a priced estimate. The screen follows the job's stage.</div>`,
      tryIt: { as: "kumari@nissan.example", do: `<p>Once your extra work is recorded, press <b>Work done — ready</b> on your test job, and wait half a minute.</p><p><b>Your garage's agent.</b> Marking a job ready wakes <b>Customer Comms</b>. If your test customer has an email address, it sends the ready email itself: that one message is pre-authorized, so it goes without asking anyone. Open the job's <b>Messages</b> tab and find it, then press <b>Tell them it's ready</b>: refused, "this message was already sent for this case — not sending it twice". That rule is what stops you and the agent both emailing the customer. Find the email in the practice mailbox at <b>http://localhost:8025</b>.</p><p>If your test customer has no email address, the agent can only text, and a text needs a person's yes: its request waits in the Service Manager's inbox, and your <b>Tell them it's ready</b> is refused with "this customer has no email address".</p>` },
      read: [
        { label: "Advisor: 10. Ready for collection", href: "../advisor.html#s-ready" }
      ],
      hood: [
        { path: "backend/agent/services/workshop/jobs.py", note: "complete_job (job:complete) moves in_progress to completed. That is \"Ready for collection\" on screen." },
        { path: "backend/agent/services/messaging/send.py", note: "notify_car_ready (customer:notify_ready, risk=\"external\") needs a completed job and uses the dedupe key ready:<job id>. A second send is refused in _outgoing.py: \"this message was already sent for this case — not sending it twice\"." }
      ],
      keyIdea: `<p>Anything that leaves the company (a text, an email) can't be called back, so Garage Desk guards it: once per case, and never on a job that isn't ready.</p>`,
      checks: [
        { id: "q1", type: "mc", q: "Kumari presses Tell them it's ready twice by accident. What does the customer get?",
          options: [
            { t: "One email. The second send is refused.", ok: true, why: "Right. Garage Desk won't send the same message twice for the same job." },
            { t: "Two identical emails.", ok: false, why: "That's what the dedupe prevents: the second is refused." },
            { t: "None. The second press cancels the first.", ok: false, why: "A sent message can't be called back. The first went; the second is refused." }
          ] },
        { id: "q2", type: "mc", q: "Kumari looks for Issue the invoice… on a job still In the workshop. What does she find?",
          options: [
            { t: "It isn't there. It appears only once the job is ready for collection.", ok: true, why: "Right. Some actions aren't refused, they're just not offered until the job is at the right stage." },
            { t: "It's there but greyed out.", ok: false, why: "Garage Desk doesn't show it at all until the job is ready." },
            { t: "It's there, and the invoice covers the work so far.", ok: false, why: "An invoice is for the finished job. It can't be issued mid-work." }
          ] },
        { id: "q3", type: "mc", q: "At Nissan, what normally happens before Kumari presses Work done — ready?",
          options: [
            { t: "The foreman checks the work.", ok: true, why: "Right. Checking the work is part of the foreman's job (lesson 4)." },
            { t: "The customer approves the finished work.", ok: false, why: "The customer approved the price beforehand. Checking the work is the foreman's job." },
            { t: "The invoice is issued.", ok: false, why: "The other way round: the job must be ready before it can be invoiced." }
          ] }
      ]
    },
    {
      id: "s4",
      title: "The invoice: built from the estimates, permanent once issued",
      body: `
<p><b>11. The invoice</b> is the bill. Garage Desk <b>builds it from the job's estimates</b>: the work as booked, plus every piece of extra work the customer approved, each at its price after any discount. Declined work never appears. Kumari doesn't type an invoice; she issues one.</p>
<ol>
  <li>On the job, press <b>Issue the invoice…</b></li>
  <li>Read the warning, then press <b>Issue it — it cannot be changed</b>.</li>
</ol>
<p>Ruwan's invoice is <b>COL-00001</b>: two lines, LKR 31,990.00, due in 14 days. Numbers run per garage (COL- for Colombo, JAF- for Jaffna). <b>PDF</b> downloads a copy to print or send. One job has one invoice; a second is refused.</p>
<div class="note why"><b>Why an invoice can never be edited</b>An invoice is a legal and accounting record. If it could change after the customer received it, nobody could trust either copy. So it becomes permanent the moment it's issued. If something is wrong, the CEO issues a <b>credit note</b>, a second record that reduces what's owed, and both stay on file. If the customer has already paid, the credit note comes first and leaves money to give back; then a refund pays it out (lesson 1).</div>
<div class="note core"><b>Cradle Core or Garage Desk?</b>"Permanent once issued" is <span class="kind own">Garage Desk's own</span> rule, from accounting rather than from the platform. Garage Desk enforces it twice: <code>services/accounts/invoices.py</code> has no update function, and a trigger in its own migration <code>migrations/project/0003_accounts.sql</code> refuses any change in the database. Cradle doesn't know what an invoice is. It does supply the vocabulary Garage Desk used: <code>issue_invoice</code> is declared <code>risk="irreversible"</code>, a Cradle risk class, so Cradle's gate would stop an agent issuing one alone. The PDF and the COL-/JAF- numbering are Garage Desk's own too.</div>`,
      tryIt: { as: "kumari@nissan.example", do: `<p>On your test job, press <b>Issue the invoice…</b>. Read the warning before you confirm. Check the lines: the booked work and the extra work your "customer" approved are there, each after its discount, and the declined work is not.</p>
<p>Note its number (COL-…) and its due date, 14 days on. Press <b>PDF</b>.</p>` },
      read: [
        { label: "Architecture: Three ways a feature arrives", href: "../architecture.html#kinds" },
        { label: "Advisor: 11. The invoice", href: "../advisor.html#s-invoice" },
        { label: "CEO: Credit notes", href: "../ceo.html#b-credit" }
      ],
      hood: [
        { path: "backend/agent/services/accounts/invoices.py", note: "issue_invoice is declared risk=\"irreversible\". It needs a completed job (\"job is … — invoice it once the work is completed\"), refuses a second invoice (\"this job is already invoiced\"), takes its number from invoice_counters per company and garage (COL-00001), and sets due_on to today + PAYMENT_DAYS (14)." },
        { path: "backend/agent/services/accounts/invoices.py", note: "_lines turns each estimate into a line at amount × (100 − discount_pct) / 100. There is no update function for invoices: permanence is enforced by there being nothing to call." }
      ],
      keyIdea: `<p>The invoice isn't written, it's derived: from what the customer agreed to. That's why the estimate step matters so much. Get the estimates right, and the bill can't be wrong.</p>`,
      checks: [
        { id: "q1", type: "mc", q: "Where do the invoice's lines come from?",
          options: [
            { t: "From the job's estimates: the booked work plus approved extra work, after discounts.", ok: true, why: "Right. The advisor issues the invoice; Garage Desk builds it from what was agreed." },
            { t: "The advisor types them in from the job card.", ok: false, why: "Nothing is typed. The lines come from the estimates, so the bill matches what the customer agreed to." },
            { t: "From the work the mechanic recorded.", ok: false, why: "The work records say what was done. The invoice charges the agreed estimate prices." }
          ] },
        { id: "q2", type: "mc", q: "After issuing, Kumari notices a line was priced too high. What can she do?",
          options: [
            { t: "Nothing herself. The CEO corrects it with a credit note.", ok: true, why: "Right. The invoice is permanent. Corrections are new records, and money corrections are for the CEO only." },
            { t: "Edit the invoice line.", ok: false, why: "An issued invoice can never be changed. There isn't even a function for it in the code." },
            { t: "Issue a second, corrected invoice.", ok: false, why: "One job, one invoice: a second is refused (“this job is already invoiced”)." }
          ] },
        { id: "q3", type: "mc", q: "Why are invoices numbered COL-00001 and JAF-00001, not one sequence for the company?",
          options: [
            { t: "Numbers run per garage, so each garage has its own sequence.", ok: true, why: "Right. The prefix is the garage: COL- for Colombo, JAF- for Jaffna." },
            { t: "COL means the invoice was collected and paid.", ok: false, why: "COL is the garage, Colombo, not a payment status." },
            { t: "Each advisor has their own sequence.", ok: false, why: "The sequence is per garage, not per person." }
          ] },
        { id: "q4", type: "mc", q: "When is a new invoice due?",
          options: [
            { t: "14 days after it's issued", ok: true, why: "Right. After that it's overdue, and finance follows it up (lesson 8)." },
            { t: "Immediately, at collection", ok: false, why: "Most customers pay at collection, but the invoice gives them 14 days." },
            { t: "At the end of the month", ok: false, why: "The monthly statement lists unpaid invoices, but each invoice is due 14 days after issue." }
          ] },
        { id: "qc1", type: "mc", q: "A database trigger refuses any change to an issued invoice. Where does that trigger come from?",
          options: [
            { t: "Garage Desk's own migration, migrations/project/0003_accounts.sql.", ok: true, why: "Right. Invoices are Garage Desk's domain, so their tables and the trigger live in Garage Desk's migrations. Cradle runs those migrations after its own, but doesn't write them." },
            { t: "Cradle Core, which makes every irreversible record read-only.", ok: false, why: "Cradle's irreversible risk class controls who may perform the action, mainly whether an agent must ask. It doesn't lock any table; the project's trigger does that." },
            { t: "PostgreSQL itself, which never allows updates to invoices.", ok: false, why: "PostgreSQL knows nothing about invoices. Someone has to write the trigger, and here that's Garage Desk." }
          ] }
      ]
    },
    {
      id: "s5",
      title: "Taking the payment",
      body: `
<p><b>12. Take the payment.</b> On the invoice, press <b>Take a payment</b>. The amount is already filled in with what's still owed. Choose how the customer paid (<b>cash, card or bank transfer</b>) and press <b>Record the payment</b>. Ruwan pays LKR 31,990 by card, and the invoice is <b>settled</b>: balance 0.00.</p>
<ul>
  <li><b>Paying in parts</b> is fine: record each payment as it comes, and the balance goes down each time.</li>
  <li><b>Never more than is owed.</b> An overpayment would need a refund from the CEO, so Garage Desk refuses it.</li>
  <li>A customer who doesn't pay at collection has <b>14 days</b>; after that the invoice is overdue and finance follows it up.</li>
  <li><b>A payment is permanent.</b> It can't be deleted. If one was recorded by mistake, tell finance straight away; corrections such as refunds are made by the CEO.</li>
</ul>
<div class="note why"><b>Why cash payments must be exact, and recorded at once</b>At the end of each day the garage manager <b>cashes up</b>: counts the till and compares it with the cash payments Garage Desk recorded. Any difference has to be explained in writing. And once a garage's day is closed, Garage Desk refuses any more payments or refunds there until tomorrow, because they would belong to no cash-up.</div>`,
      tryIt: { as: "kumari@nissan.example", do: `<p>Open your test invoice and press <b>Take a payment</b>. Change the amount to something <b>more</b> than is owed: it's refused.</p>
<p>Now take part of it in cash. <b>If Colombo's cash-up for today is already closed</b> (Priya closes it when the garage shuts, and you will close it yourself in Lesson 7), you'll see <em>"today's cash-up for colombo is already closed — no more payments or refunds there until tomorrow"</em>. That's the rule from the box above, live. Come back on a day whose cash-up is still open to finish.</p>
<p>On an open day: take part in cash, check the balance went down, then take the rest by card.</p>` },
      read: [
        { label: "Advisor: 12. Take the payment", href: "../advisor.html#s-pay" },
        { label: "Garage manager: Why a cash-up", href: "../garage-manager.html#c-why" }
      ],
      hood: [
        { path: "backend/agent/services/accounts/payments.py", note: "take_payment (payment:take) checks _till_open first, then the method (\"method is cash, card or bank\"), then refuses more than is owed: \"that is more than the LKR … still owed\". _till_open asks cashup._is_closed for the garage's business day." },
        { path: "backend/agent/services/accounts/payments.py", note: "In the same file, issue_credit_note, issue_refund and write_off_debt are risk=\"irreversible\"; AGENT.md §10 reserves them for the CEO/Owner. issue_refund refuses more than has been overpaid, which is why a refund almost always follows a credit note." }
      ],
      keyIdea: `<p>Money in is recorded the moment it's taken, exactly, against a day that is still open. The cash-up depends on it, and a closed day stays closed.</p>`,
      checks: [
        { id: "q1", type: "mc", q: "A customer hands over LKR 35,000 on an invoice of LKR 31,990. What does Kumari record?",
          options: [
            { t: "31,990. Garage Desk refuses a payment above what is owed.", ok: true, why: "Right. She records what's owed and gives change. An overpayment would need a refund from the CEO." },
            { t: "35,000, and the extra is held as credit.", ok: false, why: "Garage Desk refuses more than is owed: “that is more than the LKR … still owed”." },
            { t: "35,000, then she refunds the difference herself.", ok: false, why: "Only the CEO refunds, and the payment above what's owed is refused in the first place." }
          ] },
        { id: "q2", type: "mc", q: "It's 7 pm, Priya has closed Colombo's cash-up, and a customer arrives to pay. What happens?",
          options: [
            { t: "The payment is refused until tomorrow: it would belong to no cash-up.", ok: true, why: "Right. “today's cash-up for colombo is already closed — no more payments or refunds there until tomorrow”." },
            { t: "It's recorded and added to yesterday's cash-up.", ok: false, why: "A closed day is final. Nothing is added to it." },
            { t: "It's accepted, but only by card.", ok: false, why: "The refusal covers every method: the day is closed for money in and out." }
          ] },
        { id: "q3", type: "mc", q: "Kumari records a cash payment twice by mistake. What should she do?",
          options: [
            { t: "Tell finance straight away. A payment can't be deleted, and corrections such as refunds are made by the CEO.", ok: true, why: "Right. Payments are permanent records. The fix is a new record, made by the people allowed to move money out." },
            { t: "Delete the duplicate payment.", ok: false, why: "A payment can never be deleted, just like an invoice can't be edited." },
            { t: "Leave it. The cash-up will sort it out.", ok: false, why: "The cash-up would show a difference that has to be explained in writing. Tell finance at once." }
          ] },
        { id: "q4", type: "mc", q: "Which ways of paying can Kumari record?",
          options: [
            { t: "Cash, card or bank transfer", ok: true, why: "Right. Those three are the only methods Garage Desk accepts." },
            { t: "Cash only. Cards go through finance.", ok: false, why: "Advisors record all three methods at the counter." },
            { t: "Cash, card, bank transfer or store credit", ok: false, why: "There's no store credit: money is taken as cash, card or bank." }
          ] }
      ]
    },
    {
      id: "s6",
      title: "Closing the job, finding it again, and what can't be undone",
      body: `
<p><b>13. Close the job.</b> When the customer has paid and driven away, press <b>Close the job</b>. It's <b>Closed</b>, leaves the job board, and stays in the vehicle's history for good.</p>
<p>Garage Desk won't close a job that hasn't been invoiced, or whose invoice isn't <b>settled</b>. Settled means paid in full, or the rest covered by a credit note or written off by the CEO.</p>
<p><b>14. Finding it again.</b> Type a plate, name or phone number into the top-bar search from any screen, or open <b>Customers &amp; vehicles</b>, which lists every customer by name; typing narrows the list. <b>Invoices &amp; receivables</b> lists invoices in three tabs: <b>Owed</b>, <b>Overdue</b> and <b>All</b>.</p>
<p><b>What can't be undone.</b> Four things are permanent the moment you save them, and the button says so:</p>
<div class="tbl"><table>
  <thead><tr><th>Permanent</th><th>The fix, if it was wrong</th></tr></thead>
  <tbody>
    <tr><td>Issuing an invoice</td><td>A credit note, by the CEO</td></tr>
    <tr><td>Recording a payment</td><td>Tell finance; corrections such as refunds are made by the CEO</td></tr>
    <tr><td>Sending a message</td><td>None: a text or email can't be called back</td></tr>
    <tr><td>Recording the customer's yes or no</td><td>A new estimate</td></tr>
  </tbody>
</table></div>
<p>And everything you do goes into the company's <b>audit log</b>: who did what, and when, kept for seven years.</p>`,
      tryIt: { as: "kumari@nissan.example", do: `<p>Try <b>Close the job</b> on your test job before the invoice is fully paid: it's refused with <em>"the invoice is not settled yet — take the payment first"</em>. Once it's settled (on a day the till is open), close it. Closing wakes <b>Customer Care</b>, which asks the Service Manager to approve a short follow-up to the customer; you'll meet that inbox in Lesson 11.</p>
<p>Then find it again three ways: search your test plate from the top bar, open <b>Customers &amp; vehicles</b>, and look in <b>Invoices &amp; receivables</b> under <b>All</b>.</p>` },
      read: [
        { label: "Advisor: 13. Close the job", href: "../advisor.html#s-close" },
        { label: "Advisor: 14. Finding it again", href: "../advisor.html#s-after" },
        { label: "Advisor: What cannot be undone", href: "../advisor.html#final" },
        { label: "Advisor: Rules Garage Desk enforces", href: "../advisor.html#rules" }
      ],
      hood: [
        { path: "backend/agent/services/workshop/jobs.py", note: "close_job runs _require_settled before allowing completed to closed: \"invoice the job before closing it\" if there's no invoice, \"the invoice is not settled yet — take the payment first\" if the ledger balance is above zero. The balance comes from accounts/_ledger.py balances(), so credit notes and write-offs count towards settling." }
      ],
      keyIdea: `<p>A job ends only when the money story ends: invoiced, then settled. Every step before it left a permanent record, and together they answer "what really happened to this car?" for seven years.</p>`,
      checks: [
        { id: "q1", type: "mc", q: "The customer paid LKR 20,000 of a LKR 31,990 invoice and drove off. Can Kumari close the job?",
          options: [
            { t: "No. The invoice isn't settled, so closing is refused.", ok: true, why: "Right. “the invoice is not settled yet — take the payment first”. The rest is followed up by finance if it goes overdue." },
            { t: "Yes. The car has gone, so the job is done.", ok: false, why: "Closed means collected and settled. The balance still stands." },
            { t: "Yes, and the balance is written off automatically.", ok: false, why: "Nothing is written off automatically. A write-off is a CEO decision." }
          ] },
        { id: "q2", type: "mc", q: "Which of these does “settled” include?",
          options: [
            { t: "Paid in full, or the rest covered by a credit note or a CEO write-off.", ok: true, why: "Right. Settled means nothing is left to pay, however it got there." },
            { t: "Only paid in full, in cash or card.", ok: false, why: "A credit note or a write-off can also cover the rest." },
            { t: "Invoiced, whether or not it's paid.", ok: false, why: "Invoiced isn't settled. Settled means nothing left to pay." }
          ] },
        { id: "q3", type: "mc", q: "Which of these can be undone?",
          options: [
            { t: "None of them: an issued invoice, a payment, a sent message and a recorded yes are all permanent.", ok: true, why: "Right. Each is fixed by a new record (a credit note, a refund, a new estimate), or for a message, not at all." },
            { t: "A recorded yes: just press Customer said no.", ok: false, why: "A decided estimate stays decided. A change of mind is a new estimate." },
            { t: "A payment: delete it and record the right one.", ok: false, why: "A payment can't be deleted. Tell finance; the CEO makes corrections." }
          ] },
        { id: "q4", type: "mc", q: "Where does Kumari see every invoice still owed by customers of her garage?",
          options: [
            { t: "Invoices & receivables, Owed tab", ok: true, why: "Right. There are three tabs: Owed, Overdue and All." },
            { t: "The job board", ok: false, why: "The job board shows open jobs by stage. Invoices live under Invoices & receivables." },
            { t: "The cash-up page", ok: false, why: "The cash-up is the garage manager's end-of-day count of payments taken, not what's owed." }
          ] }
      ]
    }
  ]
});
