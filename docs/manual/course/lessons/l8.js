/* Lesson 8: Finance and the CEO. Sources: docs/manual/finance.html, docs/manual/ceo.html. */
COURSE_LESSON("l8", {
  steps: [
    {
      id: "s1",
      title: "The finance officer's job",
      body: `
<p>So far every lesson has been inside one garage. Now we go up to <b>head office</b>. <b>Anoma</b>, the finance officer, looks after the company's money across <b>every garage</b>: what customers owe, what the company owes its suppliers, and whether each day's cash adds up.</p>
<p>Notice the shape of her access, compared with Priya's in Lesson 7:</p>
<ul>
  <li>Priya sees <b>everything in one garage</b>.</li>
  <li>Anoma sees <b>the money in every garage</b>, but <b>not the workshop</b>: jobs, the job board and stock aren't hers.</li>
</ul>
<p>It's the rule you keep meeting: people see what their work needs, not what their title might suggest.</p>
<p>Her job has four parts:</p>
<ul>
  <li><b>Receivables:</b> know who owes the company money, chase what is overdue, and send monthly statements.</li>
  <li><b>Payables:</b> pay suppliers' bills once they are recorded against their orders.</li>
  <li><b>Cash-ups:</b> check each garage's days, and close a day for a garage when needed.</li>
  <li><b>Numbers:</b> the company's week: invoiced, collected, overdue.</li>
</ul>
<div class="note why"><b>Why chase so carefully</b>A garage has already paid for the parts and the mechanics' time on every job it invoices. An unpaid invoice is the garage's own money, lent to a customer for nothing. Fourteen days is the agreed credit; after that, a polite and prompt reminder is part of good service.</div>
<p>Her home page shows a <b>Money</b> card, for example LKR 64,000 overdue in red and LKR 33,600 to pay on a supplier bill. Her menu is mostly <b>Money</b>: invoices and receivables, cash-up, supplier bills and reports. <b>Customers &amp; vehicles</b> is there so she can look a customer up.</p>`,
      tryIt: { as: "anoma@nissan.example", do: `<p>Sign in as Anoma and look at her home page and menu. Then look for the job board and stock. They aren't there: the workshop belongs to the garages. Compare her menu with Priya's from Lesson 7. Looking is safe.</p>` },
      read: [
        { label: "Finance Officer: The finance officer's job", href: "../finance.html#role" },
        { label: "Finance Officer: Your screen", href: "../finance.html#screen" }
      ],
      hood: [
        { path: "backend/agent/garage_groups.py", note: "The finance group: \"Invoices, payments, receivables, supplier bills and cash-ups across the company.\" It holds invoice:*, payment:take, cashup:*, supplier_bill:*, payable:pay and customer:send_statement, but no job:* and no stock:*. It doesn't hold credit_note:issue, refund:issue or debt:write_off either." }
      ],
      keyIdea: `<p>Finance's reach is <b>wide across garages but narrow in subject</b>: all the money, none of the workshop. Compare Priya: every subject, one garage.</p>`,
      checks: [
        { id: "q1", type: "mc", q: "Anoma wants to see which mechanic is working on a car in Colombo. Can she?",
          options: [
            { t: "No. Jobs, the job board and stock aren't finance's", ok: true, why: "Right. Finance sees the money in every garage, but not the workshop. People see what their work needs." },
            { t: "Yes, because head office sees everything", ok: false, why: "Being at head office widens which garages she sees, not which subjects. The CEO sees everything; finance sees the money." },
            { t: "Only for the Colombo garage", ok: false, why: "Finance isn't tied to a garage at all. She sees money in every garage and the workshop in none." }
          ] },
        { id: "q2", type: "mc", q: "Why does an unpaid invoice matter so much to the garage?",
          options: [
            { t: "The garage has already paid for the parts and the mechanics' time; an unpaid invoice is its own money lent to the customer for nothing", ok: true, why: "Right. The cost has already been paid out; only the income is missing." },
            { t: "Because unpaid invoices are deleted after 14 days", ok: false, why: "Nothing is ever deleted. An unpaid invoice becomes overdue after 14 days, and stays until it's settled." },
            { t: "Because the mechanic isn't paid until the customer pays", ok: false, why: "Mechanics are paid for the day (Lesson 1). The problem is the garage's money, already spent, not yet returned." }
          ] },
        { id: "q3", type: "mc", q: "Which of these is finance's job?",
          options: [
            { t: "Paying a supplier's bill that the storekeeper recorded", ok: true, why: "Right. The storekeeper records the bill against its order; finance pays it." },
            { t: "Issuing a credit note to an overcharged customer", ok: false, why: "Finance often prepares the case, but only the CEO issues credit notes, refunds and write-offs." },
            { t: "Assigning a job to a mechanic", ok: false, why: "That's the foreman's job, in the workshop that finance doesn't see." }
          ] }
      ]
    },
    {
      id: "s2",
      title: "Money in: who owes what, reminders and statements",
      body: `
<p><b>Invoices &amp; receivables</b> has three tabs:</p>
<ul>
  <li><b>Owed:</b> anything not yet settled.</li>
  <li><b>Overdue:</b> owed and past its due date.</li>
  <li><b>All.</b></li>
</ul>
<p>An invoice is due <b>14 days</b> after it's issued, and overdue the day after that, counted in Colombo's calendar.</p>
<p><b>Changing when it's due.</b> Sometimes other terms are agreed: thirty days for a regular customer, or another week for a customer who phoned with a good reason. On the invoice, <b>Change due date…</b> takes the new date and a <b>reason</b>. Only finance and the CEO have it, and only while something is owed. It's the one thing about an issued invoice that can change: the lines and the total never do. The Overdue tab and reminders follow at once, and every change stays on the invoice under <b>Due date changes</b>, so an overdue debt can't quietly disappear. No agent is given it: terms are a person's decision.</p>
<p><b>Chasing an overdue invoice.</b> Open the invoice: it shows the lines, what has been paid, the balance, and every payment or correction so far. Under <b>The customer</b>, tap <b>Remind them…</b>. Garage Desk shows what will happen and asks first, <b>because an email can't be unsent</b>. The reminder goes straight away. Two rules apply:</p>
<ul>
  <li>Only an <b>overdue</b> invoice with something still owed gets a reminder.</li>
  <li><b>At most one reminder a day</b> per invoice: "this message was already sent for this case — not sending it twice".</li>
</ul>
<p><b>Statements.</b> <b>Send a statement…</b> emails the customer a list of every invoice they still owe on, with the total. It goes <b>once a month</b> per customer, and never to a customer who owes nothing ("this customer owes nothing — no statement to send").</p>
<p>When the customer phones to pay, finance takes the payment on the invoice, as the advisor does. The closed-till rule from Lesson 7 still applies.</p>
<p>Why the "once a day" and "once a month" limits? They protect the customer relationship. Being reminded twice in an hour about the same invoice feels like harassment, not service.</p>
<p><b>Reminders that go on their own.</b> Receivables, the agent beneath the finance officer, normally asks before each reminder. Once an invoice is <b>more than 14 days overdue</b> and <b>no reminder went in the last 7 days</b>, it sends one <b>without asking</b>, under a <b>rule</b> the CEO keeps. Each one shows in the invoice's history as sent "without asking, under the rule … set by …". An earlier reminder still asks, and statements always do. The request's <b>Why this is asking you</b> says which: "It reaches outside Garage Desk, so a person confirms it".</p>`,
      tryIt: { as: "anoma@nissan.example", do: `<p>Open <b>Invoices &amp; receivables</b> and look at the three tabs. Open COL-00003 (Dinesh Wickramasinghe, LKR 64,000) and tap <b>Remind them…</b>. If a reminder already went today, you'll see "this message was already sent for this case — not sending it twice". Any reminder that does go lands in the practice mailbox at <a href="http://localhost:8025">localhost:8025</a>. Then open COL-00001 on the <b>All</b> tab (paid by card) and notice there's no <b>Remind them…</b>: nothing to chase. Safe to repeat; a second reminder the same day is simply refused.</p><p>Then, on COL-00003, read <b>Due date changes</b>: your company's starting data moved its date into the past, which is why it's overdue. Move it to a day next month with a reason and watch it leave the Overdue tab. Then move it back to a day before today, with a reason, because other steps chase it.</p><p><b>Your company's agent.</b> Open Anoma's <b>Inbox</b>. Receivables has asked to send Dinesh a reminder about COL-00003: check the invoice it names and approve it, so it goes as Anoma. (If you already reminded him today, it is refused as a second reminder.) It may also have asked her about COL-00003 itself: an invoice issued today but due ten days ago looks odd to it, and it is right to ask.</p>` },
      read: [
        { label: "Finance Officer: Your agent, Receivables", href: "../finance.html#agent" },
        { label: "Finance Officer: Who owes what", href: "../finance.html#r-list" },
        { label: "Finance Officer: Chasing an overdue invoice", href: "../finance.html#r-chase" },
        { label: "Finance Officer: Statements", href: "../finance.html#r-statement" }
      ],
      hood: [
        { path: "backend/agent/services/accounts/receivables.py", note: "send_reminder (invoice:send_reminder) and send_statement (customer:send_statement) are both declared risk=\"external\": they send something outside the company. Each email carries a key, reminder:<invoice>:<day> or statement:<customer>:<month>. That key is how \"once a day\" and \"once a month\" are enforced." },
        { path: "backend/agent/services/accounts/invoices.py", note: "set_due_date (invoice:set_due, risk write) refuses once nothing is owed and keeps each change, with its reason, in invoice_due_changes. Migration project/0009 lets the database pass an update to due_on alone; any other change to an issued invoice is still refused, whoever tries (Decision 92)." },
        { path: "backend/agent/garage_day.py", note: "Due and overdue dates use garage_day.today(), so an invoice turns overdue at midnight in Colombo, not at midnight on the server's clock." }
      ],
      keyIdea: `<p>Anything that leaves the company, such as an email, is treated with care. It is <b>confirmed before it is sent</b> and <b>never sent twice</b>, because it can't be taken back.</p>`,
      checks: [
        { id: "qrule", type: "mc", q: "COL-00003 is 12 days overdue and has never been reminded. Will Receivables send a reminder without asking?",
          options: [
            { t: "No: the rule needs more than 14 days overdue, so it asks the finance officer.", ok: true, why: "Right. Both parts of the rule must hold. At 12 days the first doesn't, so a person decides." },
            { t: "Yes: no reminder went in the last 7 days.", ok: false, why: "That's only half the rule. It must also be more than 14 days overdue." },
            { t: "Yes: Receivables never asks about reminders.", ok: false, why: "It asks for every reminder outside the rule. Only the rule lets one go on its own." }
          ] },
        { id: "q1", type: "mc", q: "An invoice was issued 10 days ago and hasn't been paid. Can Anoma send a reminder?",
          options: [
            { t: "No. Only an overdue invoice gets a reminder, and it isn't due until day 14", ok: true, why: "Right. Garage Desk refuses: \"only an overdue invoice with something still owed gets a reminder\"." },
            { t: "Yes, any unpaid invoice can be reminded", ok: false, why: "Unpaid isn't enough. The customer has 14 days of agreed credit, and reminding them early would break that agreement." },
            { t: "Yes, but only by statement", ok: false, why: "A statement is a different thing: a monthly list of everything owed. The reminder rule is about overdue invoices." }
          ] },
        { id: "q2", type: "mc", q: "Anoma sends a reminder for COL-00003 in the morning and tries again in the afternoon. What happens?",
          options: [
            { t: "Refused: at most one reminder a day per invoice", ok: true, why: "Right. \"this message was already sent for this case — not sending it twice\". Tomorrow it would go, or she can phone the customer." },
            { t: "It sends, because it's a different time of day", ok: false, why: "The limit is per calendar day in Colombo, not per hour." },
            { t: "It sends, but marked as urgent", ok: false, why: "There's no urgent reminder. The second one the same day is refused." }
          ] },
        { id: "q3", type: "mc", q: "Why does Garage Desk ask Anoma to confirm before sending a reminder?",
          options: [
            { t: "Because an email can't be unsent", ok: true, why: "Right. Anything that goes outside the company is confirmed first, because it can't be taken back." },
            { t: "Because reminders cost money to send", ok: false, why: "The manual's reason is that an email can't be unsent, not its cost." },
            { t: "Because the CEO has to approve every reminder", ok: false, why: "Finance sends reminders herself. The confirmation is just her own check before something irreversible leaves the building." }
          ] },
        { id: "q4", type: "mc", q: "A customer owes nothing. Anoma tries to send them a statement. What happens?",
          options: [
            { t: "Refused: \"this customer owes nothing — no statement to send\"", ok: true, why: "Right. A statement lists unpaid invoices, so a customer who owes nothing gets none." },
            { t: "A statement saying \"balance zero\" is sent", ok: false, why: "Garage Desk doesn't send empty statements. There is nothing to chase." },
            { t: "It's sent next month instead", ok: false, why: "Nothing is queued. The request is simply refused." }
          ] },
        { id: "q5", type: "mc", q: "After COL-00007 was issued, the customer agreed 30-day terms with Anoma. What does she do?",
          options: [
            { t: "Change due date… on the invoice, with the reason", ok: true, why: "Right. The new date counts at once, and the change and its reason stay on the invoice." },
            { t: "Ask the CEO for a credit note and a new invoice", ok: false, why: "A credit note is for money the customer shouldn't pay. The amount is right; only the date changed." },
            { t: "Nothing: ignore the Overdue tab for that customer", ok: false, why: "Then the reminders and Operations Watch would chase a customer who is keeping to the agreed terms. Change the date, with the reason." }
          ] }
      ]
    },
    {
      id: "s3",
      title: "Money out: paying suppliers",
      body: `
<p>Remember the flow of parts from Lessons 1 and 5. The storekeeper sends a purchase order, receives the parts, and <b>records the supplier's bill against its order</b>. That bill is now a <b>payable</b>: money the company owes.</p>
<p><b>Finance pays it.</b> <b>Supplier bills</b> lists the recorded bills still to pay. Tap <b>Pay…</b> and check the amount: it defaults to what is still owed, and a part payment is allowed. Choose how it was paid and confirm. The button says paying is <b>permanent</b>.</p>
<p>Pay more than the bill still owes and you're refused, for example "that is more than the LKR 3,500.00 outstanding". Untick <b>Only bills still to pay</b> to see paid bills too.</p>
<div class="note why"><b>Why the storekeeper records and finance pays</b>Two people, two checks. The storekeeper confirms the bill matches what was ordered and delivered, and finance decides when the money leaves. Neither alone can both approve a bill and pay it.</div>
<p>This is called <b>separation of duties</b>, and it's deliberate. If one person could both say "this bill is right" and send the money, a fake bill would need only one dishonest or careless person. With two, it needs two.</p>
<p>A limit of the pilot: there's no payment run. Suppliers are paid bill by bill; there's no "pay everything due this week".</p>`,
      tryIt: { as: "anoma@nissan.example", do: `<p>Open <b>Supplier bills</b> and see what's still to pay. Untick <b>Only bills still to pay</b> to see paid ones too (LAP-20417 shows 0.00 still to pay). <b>Paying is permanent</b>, so pay only a bill you recorded yourself as Sunil in Lesson 5, never one another learner is using. On such a bill, pay part of it, then try to pay more than what's left: Garage Desk refuses with "that is more than the LKR … outstanding".</p>` },
      read: [
        { label: "Finance Officer: Money out, paying suppliers", href: "../finance.html#out" },
        { label: "Foundations: The flow of parts", href: "../foundations.html#parts" }
      ],
      hood: [
        { path: "backend/agent/services/payables/bills.py", note: "pay_supplier is declared @requires(\"payable:pay\", risk=\"irreversible\"). It refuses more than the bill's outstanding amount, which is the total minus the sum of supplier_payments. Each payment is a new row, never an edit." },
        { path: "backend/agent/garage_groups.py", note: "storekeepers hold supplier_bill:record but not payable:pay; finance holds payable:pay. The separation of duties is just two groups holding different capabilities." }
      ],
      keyIdea: `<p><b>Two people, two checks.</b> The person who confirms a bill is right is never the person who sends the money.</p>`,
      checks: [
        { id: "q1", type: "mc", q: "Sunil, the storekeeper, has recorded a supplier's bill. Can he also pay it?",
          options: [
            { t: "No. Recording is the storekeeper's; paying is finance's", ok: true, why: "Right. Two people, two checks: neither alone can both approve a bill and pay it." },
            { t: "Yes, since he knows the bill is correct", ok: false, why: "Knowing it's correct is exactly why he records it. The money leaving is a separate decision, by finance." },
            { t: "Yes, if the bill is small", ok: false, why: "There's no small-bill exception. Paying is finance's whatever the amount." }
          ] },
        { id: "q2", type: "mc", q: "A bill is for LKR 8,500. Anoma pays LKR 5,000, then tries to pay LKR 5,000 again. What happens?",
          options: [
            { t: "Refused: \"that is more than the LKR 3,500.00 outstanding\"", ok: true, why: "Right. Part payments are allowed, but never more than is still owed. She pays 3,500 to settle it." },
            { t: "It goes through, and the supplier owes the company LKR 1,500", ok: false, why: "Garage Desk never lets you overpay a supplier. The second payment is refused." },
            { t: "Refused, because part payments aren't allowed", ok: false, why: "Part payments are allowed; the first 5,000 went through. Only paying more than what's left is refused." }
          ] },
        { id: "q3", type: "mc", q: "Why split recording a bill and paying it between two people?",
          options: [
            { t: "So a wrong or fake bill needs two people to miss it, not one", ok: true, why: "Right. The storekeeper checks the bill against what was ordered and delivered; finance decides when money leaves." },
            { t: "Because the storekeeper is too busy to pay bills", ok: false, why: "It's a control, not a workload decision." },
            { t: "Because suppliers insist on it", ok: false, why: "The reason is internal: two checks before money leaves the company." }
          ] }
      ]
    },
    {
      id: "s4",
      title: "Cash-ups across garages, and the company's numbers",
      body: `
<p>In Lesson 7, Priya closed her own garage's day. Finance sees <b>every garage's closed days</b> on <b>Cash-up</b>, and can close a day for <b>any</b> garage by choosing the <b>Garage</b> first. Everything else works the same: the takings and expected cash are shown before the count, closing asks first, and a closed day takes no more money.</p>
<p>The manual gives finance one habit worth copying: <b>read the Why column of every closed day with a difference.</b> The same explanation week after week from the same garage deserves a question. That written reason (Lesson 7) is only useful because someone at head office reads it.</p>
<p><b>Reports</b> shows the same weekly figures a garage manager sees, but for <b>every garage together</b>. Finance can export <b>Invoices</b> and <b>Customers</b> as CSV; the workshop's lists aren't finance's.</p>
<p>A limit of the pilot: there's no supplier statement or ageing report. Overdue customers are listed, but there's no 30/60/90-day breakdown.</p>`,
      tryIt: { as: "anoma@nissan.example", do: `<p>Open <b>Cash-up</b>, choose the <b>Garage</b>, and read the closed days for Colombo, including any <b>Why</b> written for a difference. Then open <b>Reports</b> and compare the company's week with what Priya saw for Colombo alone. <b>Don't close a day</b> just to try it. Closing is final and stops that garage taking money for the rest of the day; in the shared company, that is for every learner.</p>` },
      read: [
        { label: "Finance Officer: Cash-ups across garages", href: "../finance.html#cash" },
        { label: "Finance Officer: The company's numbers", href: "../finance.html#numbers" },
        { label: "Garage Manager: The cash-up", href: "../garage-manager.html#cashup" }
      ],
      hood: [
        { path: "backend/agent/services/accounts/cashup.py", note: "close_day and preview_day take an optional garage. garage_for (services/workshop/_scope.py) uses the caller's own garage for a garage seat, and requires head office to name one: \"say which garage this is for\"." },
        { path: "backend/agent/services/documents/reports.py", note: "garage_summary and export_csv are the same functions Priya uses. What differs is the caller's row filter: one garage for Priya, all of them for finance." }
      ],
      keyIdea: `<p>The <b>same screen and the same code</b> serve Priya and Anoma. Only <b>what each may see</b> differs. Access is data about the person, not a separate screen per role.</p>`,
      checks: [
        { id: "q1", type: "mc", q: "What's the difference between Priya's Cash-up screen and Anoma's?",
          options: [
            { t: "Anoma chooses which garage; Priya's is always her own", ok: true, why: "Right. The same form, but head office covers every garage, so it asks which one." },
            { t: "Anoma can reopen closed days; Priya can't", ok: false, why: "Nobody can reopen a closed day, not even head office." },
            { t: "Anoma doesn't need to count the drawer", ok: false, why: "Closing a day always needs a count, whoever closes it." }
          ] },
        { id: "q2", type: "mc", q: "The Jaffna garage writes \"miscounted change\" as the reason for a shortfall every Friday for a month. What does the manual suggest?",
          options: [
            { t: "It deserves a question; the same explanation week after week is a pattern", ok: true, why: "Right. The written reason exists so head office can read it and notice patterns." },
            { t: "Nothing; a reason was given, so the day closed correctly", ok: false, why: "The day did close correctly, but a reason only helps if someone reads it. Repeated reasons are worth asking about." },
            { t: "Reopen those days and correct the counts", ok: false, why: "Closed days can never be reopened. The response is to ask questions, not to rewrite the record." }
          ] },
        { id: "q3", type: "mc", q: "Which CSV exports does finance get from Reports?",
          options: [
            { t: "Invoices and customers, not the workshop's lists", ok: true, why: "Right. Only the lists your position may read are offered, and jobs and stock aren't finance's." },
            { t: "Everything: jobs, invoices, stock and customers", ok: false, why: "Exports follow what you may read. Finance doesn't read jobs or stock." },
            { t: "None; exports are the garage manager's", ok: false, why: "Finance can export too, limited to what finance may read." }
          ] }
      ]
    },
    {
      id: "s5",
      title: "The CEO: the inbox, and putting people in charge",
      body: `
<p>The <b>CEO</b> sits at the top of the chart. Every garage, person and agent is beneath them, so they see everything in the company. (At Mitsubishi, the <b>Owner</b> does all of this.) The CEO does three things nobody else does:</p>
<ul>
  <li><b>Decides what the agents may not settle alone</b>, through the inbox.</li>
  <li><b>Gives money back</b> to customers (next step).</li>
  <li><b>Puts people in charge</b> by appointing them to seats.</li>
</ul>
<p><b>The inbox, briefly.</b> Lesson 11 covers agents properly; here is just enough to follow along. An agent does only what it has been given, within its limits. When it wants to do something it may not do alone, such as email a customer or go over a limit, Garage Desk stops it and puts the request in its supervisor's inbox. <b>Nothing happens until a person decides.</b> The CEO can <b>Approve</b>, <b>Correct…</b> (change it, then it runs as them), <b>Reject…</b> (with a reason), or <b>Take over</b>.</p>
<p><b>Why requests reach the CEO.</b> A request goes to the seat the agent reports to. It reaches the CEO in two ways:</p>
<ul>
  <li><b>The seat is vacant.</b> On the chart a vacant seat says "requests go to CEO". This is Lesson 7's vacancy rule again.</li>
  <li><b>Nobody decided in time.</b> A request waits 24 hours, then moves one step up the chart. At the top, with the CEO, it stays, marked overdue.</li>
</ul>
<p><b>Appointing a manager</b> takes two steps, because someone must have joined the company before they can hold a seat:</p>
<ol>
  <li><b>Access → Invitations</b>: type their work email and tap <b>Invite</b>. They register with that address and confirm through the emailed link.</li>
  <li><b>Org chart</b>: select the vacant seat, tap <b>Appoint someone…</b>, find them and <b>Appoint</b>.</li>
</ol>
<p>From then on, the agents beneath that seat ask the new person instead of the CEO. <b>What someone may do comes from the seat, not the person.</b></p>
<div class="note"><b>In your practice company</b>The agents are working. Most of their requests go to the person each reports to (Dilani, Anoma, Sunil, Ruwan), so the CEO's inbox holds only what reaches the top: requests from seats that are vacant, or that waited 24 hours.</div>
<div class="note core"><b>Cradle Core or Garage Desk?</b>Almost everything in this step is <span class="kind inh">Inherited from Cradle</span>. The inbox, the four decisions, a vacant seat's requests going up, and the job that moves an undecided item up the chart all live in Cradle's <code>backend/agent/services/inbox/</code> and <code>org_chart/</code>, and every Cradle project gets them. Garage Desk's part is two kinds of thing. The <b>numbers</b> are <span class="kind own">Garage Desk's own</span>: the 24 hours is <code>DEADLINE_HOURS = 24</code> in <code>backend/agent/garage_agents.py</code>, set on each agent seat through Cradle's endpoint. The <b>screens</b>, Inbox and Org chart, are <span class="kind built">Built to Cradle's instructions</span>, from Cradle's virtual-employees frontend guide and its building blocks (<code>lib/inbox.ts</code>, <code>CaseRef</code>). A new Cradle project for a hotel would get the same inbox behaviour, set its own deadlines and build its own screens.</div>`,
      tryIt: { as: "ceo@nissan.example", do: `<p>Open <b>Org chart</b> and select <b>Service Manager</b>, then <b>Garage Manager — Jaffna</b>. Service Manager is held by Dilani, so its agents ask her. Garage Manager — Jaffna is vacant: "requests go to CEO". Then open <b>Inbox</b> and look at whatever is there: anything from a Jaffna agent, or anything that waited a day. Looking is safe; don't appoint anyone just to try it.</p>` },
      read: [
        { label: "Architecture: Three ways a feature arrives", href: "../architecture.html#kinds" },
        { label: "CEO: The CEO's job", href: "../ceo.html#role" },
        { label: "CEO: Approving a request", href: "../ceo.html#i-approve" },
        { label: "CEO: Correct, reject or take over", href: "../ceo.html#i-other" },
        { label: "CEO: Why requests reach you", href: "../ceo.html#i-up" },
        { label: "CEO: Appointing a manager", href: "../ceo.html#appoint" }
      ],
      hood: [
        { path: "backend/agent/services/inbox/_deadlines.py", note: "escalate_overdue is \"the job that moves undecided items up the chart\". No person asks for it, time does: \"An item moves to the seat directly above the one it is addressed to, even if that seat is vacant … At the top of the chart the item is marked overdue, once.\"" },
        { path: "backend/agent/services/org_chart/holders.py", note: "Appointing is org_holder:appoint, and ending a holder is org_holder:end. Both are risk=\"write\" and scoped by the chart: you change only what's beneath your seat." }
      ],
      keyIdea: `<p>Every request always has <b>someone with the authority to decide it</b>. It goes to the supervisor's seat; if that seat is empty or slow, it moves up, and at the top the CEO sees what's overdue.</p>`,
      checks: [
        { id: "q1", type: "mc", q: "An agent wants to email a customer, and its supervisor's seat is vacant. Where does the request go?",
          options: [
            { t: "Up the chart: to the CEO in the manual's example, where the vacant seat says \"requests go to CEO\"", ok: true, why: "Right. Work for an empty seat goes to the nearest person above it, the same rule as in Lesson 7." },
            { t: "The email is sent, since nobody is there to stop it", ok: false, why: "Nothing happens until a person decides. An empty seat sends the request up; it never lets it through." },
            { t: "It's deleted", ok: false, why: "Nothing is lost. It goes up the chart to someone with authority." }
          ] },
        { id: "q2", type: "mc", q: "A request sits in a manager's inbox for over 24 hours with no decision. What happens?",
          options: [
            { t: "It moves one step up the chart; at the top it stays with the CEO, marked overdue", ok: true, why: "Right. A customer shouldn't wait because a manager is on leave, so time moves it up to someone who can decide." },
            { t: "It's approved automatically", ok: false, why: "Time never approves anything. It only moves the request to another person." },
            { t: "It's rejected automatically", ok: false, why: "Time doesn't decide either way. It moves the request up the chart." }
          ] },
        { id: "q3", type: "mc", q: "Dilani is newly appointed Service Manager. What may she now do?",
          options: [
            { t: "What a Service Manager does, and nothing more", ok: true, why: "Right. What someone may do comes from the seat, not the person." },
            { t: "Whatever the CEO grants her personally", ok: false, why: "Permissions come from the seat's groups, not from personal grants. To change what she can do, change the seat or move her to another." },
            { t: "Everything, until her groups are set up", ok: false, why: "A new holder gets exactly the seat's permissions straight away; nothing is wide open in between." }
          ] },
        { id: "q4", type: "mc", q: "Why does appointing someone take two steps, invite and then appoint?",
          options: [
            { t: "A person must have joined the company before they can hold a seat", ok: true, why: "Right. The invitation (and their confirmed registration) joins them to the company; appointing puts them in a seat." },
            { t: "So the CEO can change their mind in between", ok: false, why: "The manual's reason is about joining: you can only appoint someone who is already in the company." },
            { t: "Because the invitation email has to be approved by an agent", ok: false, why: "The invitation itself sends nothing. The person registers and confirms with the link Garage Desk emails them." }
          ] },
        { id: "qc1", type: "mc", q: "An undecided request moves up the chart after 24 hours. Which part is Cradle's and which is Garage Desk's?",
          options: [
            { t: "Moving undecided items up the chart is Cradle's; the 24 hours is Garage Desk's setting on each agent seat.", ok: true, why: "Right. Cradle's inbox service does the escalation for any project. Garage Desk chose 24 hours (DEADLINE_HOURS in garage_agents.py) and set it through Cradle's endpoint." },
            { t: "Both are Garage Desk's: it wrote an escalation job for its inbox.", ok: false, why: "Garage Desk wrote no inbox code. The escalation job is in Cradle's services/inbox/_deadlines.py." },
            { t: "Both are Cradle's: every Cradle project waits exactly 24 hours.", ok: false, why: "The wait is set per agent seat by the project. Another project could choose 4 hours or 3 days." }
          ] }
      ]
    },
    {
      id: "s6",
      title: "Giving money back: credit note, refund, write-off",
      body: `
<p>All three corrections are made on the invoice, under <b>Payments and corrections</b>. Each asks for a <b>reason</b>, which stays on the invoice for good, and each button says it <b>can't be undone</b>. Only the CEO makes them (the Owner at Mitsubishi).</p>
<div class="tbl"><table>
  <thead><tr><th>Correction</th><th>What it does</th><th>Limit</th></tr></thead>
  <tbody>
    <tr><td><b>Credit note</b></td><td>Says the invoice was too much (wrong price, work not done, goodwill) and lowers what is owed.</td><td>Up to the invoice total, less any credit notes and write-offs already made.</td></tr>
    <tr><td><b>Refund</b></td><td>Gives money back to the customer.</td><td><b>Only what they have overpaid.</b></td></tr>
    <tr><td><b>Write-off</b></td><td>Gives up what is still owed: the customer won't pay, and chasing costs more than it brings in.</td><td>Always the whole balance.</td></tr>
  </tbody>
</table></div>
<p><b>The trap from Lesson 1, now on screen.</b> A customer paid an invoice in full, and was overcharged. A refund alone is <b>not</b> possible: they paid exactly what the invoice said, so nothing is overpaid yet. It takes two steps:</p>
<ol>
  <li>A <b>credit note</b> lowers the invoice. The paid invoice now shows money <b>to refund</b>, and <b>Refund…</b> appears.</li>
  <li>A <b>refund</b> pays that amount back, in cash, by card or by bank.</li>
</ol>
<p>The manual's example: Thanuja Sivakumar paid LKR 9,500 in cash for a battery in Jaffna, but the right price was LKR 8,000. The CEO issues a credit note for LKR 1,500. The invoice now shows 1,500.00 to refund, and the CEO refunds it. <b>The invoice keeps the whole story</b>: the payment, the credit note and the refund, each with its reason.</p>
<p><b>A refund needs the till open.</b> A refund is money out of the garage on the day it's made, so it counts in that day's cash-up (Lesson 7). It's refused once the garage's day is closed: "today's cash-up for colombo is already closed — no more payments or refunds there until tomorrow". That applies to a refund by bank or card too.</p>
<p><b>Before a write-off</b>, check with finance that reminders and a statement were sent. The reason should say what was tried.</p>
<div class="note why"><b>Why only the CEO</b>A refund, a credit note or a write-off can't be undone, and each is money the company won't see again. Keeping them with one person makes each one a deliberate decision, by someone who sees the whole company, with a written reason that stays on the invoice.</div>
<div class="note"><b>A note on the practice copy</b>The manual lists one limit of the pilot here. The <b>System Administrator</b> can also give money back, because as company administrator they hold every action. By company policy these stay with the CEO.</div>`,
      tryIt: { as: "ceo@nissan.example", do: `<p><b>Read this first: credit notes and refunds can't be undone.</b> Use only an invoice you created yourself in Lesson 6, never one that other steps rely on (COL-00001 to COL-00003, JAF-00001).</p><p>1. Open Chaminda Rathnayake's paid invoice COL-00002 and look under <b>Payments and corrections</b>. Is there a <b>Refund…</b> button? Only if something is overpaid. Looking is safe.</p><p>2. On <b>your own</b> paid test invoice, issue a credit note of LKR 500 with a reason ("goodwill: kept waiting an hour"). The invoice now shows 500.00 to refund, and <b>Refund…</b> appears.</p><p>3. Try the refund. If that garage's cash-up for today is already closed, you're refused with "today's cash-up for colombo is already closed — no more payments or refunds there until tomorrow". On a day whose cash-up is still open, it goes through.</p><p>4. On any invoice, try to credit more than it can still be credited. You're refused with "only LKR … of this invoice can still be credited". Cancel it.</p>` },
      read: [
        { label: "CEO: Credit notes", href: "../ceo.html#b-credit" },
        { label: "CEO: Refunds", href: "../ceo.html#b-refund" },
        { label: "CEO: Write-offs", href: "../ceo.html#b-writeoff" },
        { label: "Finance Officer: Giving money back", href: "../finance.html#back" },
        { label: "Foundations: The flow of money", href: "../foundations.html#money" }
      ],
      hood: [
        { path: "backend/agent/services/accounts/payments.py", note: "issue_credit_note, issue_refund and write_off_debt are all risk=\"irreversible\". issue_refund refuses more than overpaid = −owed (\"only LKR … has been overpaid on this invoice\"), and calls _till_open first. write_off_debt always takes the whole owed amount." },
        { path: "backend/agent/services/accounts/payments.py", note: "_owed = total − payments − credit notes − write-offs + refunds. Each correction is a new row in invoice_entries (_entry); the invoice row itself is never changed. That's why a refund needs a credit note first: until one exists, owed is 0, not negative." },
        { path: "backend/agent/garage_groups.py", note: "No group except tenant_admins (which holds \"*\") grants credit_note:issue, refund:issue or debt:write_off. The CEO holds tenant_admins, and so does the System Administrator: that's the practice-copy note above." }
      ],
      keyIdea: `<p>An overpaid customer gets their money back in <b>two steps</b>: a <b>credit note</b> lowers the invoice, then a <b>refund</b> returns what is now overpaid. Nothing is edited; each step is a new, permanent entry with its reason.</p>`,
      checks: [
        { id: "q1", type: "mc", q: "A customer paid an LKR 12,000 invoice in full, but should only have been charged LKR 10,000. What does the CEO do?",
          options: [
            { t: "A credit note for LKR 2,000, then a refund of the LKR 2,000 now overpaid", ok: true, why: "Right. The credit note lowers the invoice to 10,000, so the 12,000 paid is 2,000 too much; the refund pays that back." },
            { t: "A refund of LKR 2,000", ok: false, why: "Tempting, but a refund gives back only what was overpaid, and right now nothing is: they paid exactly what the invoice said. Garage Desk refuses it (\"only LKR … has been overpaid on this invoice\"). The credit note has to come first." },
            { t: "Edit the invoice to LKR 10,000", ok: false, why: "Invoices are never edited. The database itself refuses changes to them. Corrections are new documents." },
            { t: "A write-off of LKR 2,000", ok: false, why: "A write-off gives up money still owed, and always the whole balance. Here nothing is owed; the customer overpaid." }
          ] },
        { id: "q2", type: "mc", q: "A customer still owes an LKR 8,000 invoice, and part of it was overcharged by LKR 1,000. What's needed?",
          options: [
            { t: "A credit note for LKR 1,000; they now simply owe 7,000", ok: true, why: "Right. On an invoice still owed, a credit note just lowers what is owed. No refund, because no money has to go back." },
            { t: "A credit note and then a refund", ok: false, why: "A refund is for money already paid. This customer hasn't paid, so the credit note alone fixes it." },
            { t: "A write-off of LKR 1,000", ok: false, why: "A write-off is for a customer who won't pay, and it always takes the whole balance. This is an overcharge, which a credit note fixes." }
          ] },
        { id: "q3", type: "mc", q: "The CEO tries a cash refund on a Colombo invoice after Colombo's day has been closed. What happens?",
          options: [
            { t: "Refused: the refund has to wait until tomorrow", ok: true, why: "Right. A refund is money out of the garage on the day it's made, so it belongs in that day's cash-up. Once the day is closed, no more payments or refunds." },
            { t: "It goes through, because the CEO can override the cash-up", ok: false, why: "Nobody overrides a closed day, not even the CEO. That's what keeps every movement of money inside some cash-up." },
            { t: "It goes through if paid by bank instead of cash", ok: false, why: "A bank or card refund doesn't touch the drawer, but it still needs the day open." }
          ] },
        { id: "q4", type: "mc", q: "Why are credit notes, refunds and write-offs kept for the CEO alone?",
          options: [
            { t: "They can't be undone, and each is money the company won't see again, so each should be a deliberate decision by someone who sees the whole company", ok: true, why: "Right. Compare the garage manager's 15% discount: that's given before the customer agrees to a price. These move money out after the fact." },
            { t: "Because finance doesn't understand invoices", ok: false, why: "Finance often prepares the case. The decision stays with the CEO because of the risk, not because of skill." },
            { t: "Because they're rare, so it doesn't matter who does them", ok: false, why: "It matters a great deal: they're irreversible money out. That's exactly why they sit with one accountable person." }
          ] },
        { id: "q5", type: "mc", q: "Before writing off Dinesh's overdue LKR 64,000, what should the CEO check with finance?",
          options: [
            { t: "That reminders and a statement were sent, so the reason can say what was tried", ok: true, why: "Right. A write-off gives up the whole balance for good; it should come after chasing has failed." },
            { t: "That the cash-up for today is still open", ok: false, why: "A write-off moves no cash through the drawer. The till rule applies to payments and refunds." },
            { t: "Nothing; the CEO can write off any invoice at any time", ok: false, why: "The CEO can, but the manual asks them to check first that chasing was tried, and to say so in the reason." }
          ] }
      ]
    }
  ]
});
