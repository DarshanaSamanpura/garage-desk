/* Garage Desk developer course: all lesson content as data.
 *
 * To add a lesson, fill in its entry in COURSE.lessons (set ready: true and give it steps).
 * The shape of one step:
 *   {
 *     id: "s1",                       // unique within the lesson; progress is keyed on it
 *     title: "…",
 *     body: `<p>…</p>`,               // trusted HTML: prose, .tbl tables, .note boxes
 *     tryIt: { as: "kumari@nissan.example", do: `<p>…</p>` },   // optional
 *     read: [{ label: "…", href: "../foundations.html#car" }],   // optional manual links
 *     hood: [{ path: "backend/agent/…", note: "…" }],           // optional; verified paths only
 *     keyIdea: `<p>…</p>`,            // optional; a callout at the end of the reading
 *     checks: [                       // at least one; asked one at a time after "Continue"
 *       { id: "q1", type: "mc", q: "…",
 *         options: [{ t: "…", ok: true|false, why: "…" }, …] }   // exactly one ok; a why for each
 *     ]
 *   }
 * A step is complete when every check in it has been answered correctly; that unlocks the next
 * step. A wrong answer explains itself and the learner tries again: learning, not an exam.
 * Every fact must come from the manual or verified code; nothing invented.
 */
window.COURSE = {
  stages: {
    A: "The ideas",
    B: "One car, one role at a time",
    C: "Managers and money",
    D: "Running the organisation",
    E: "Agents",
    F: "Under the hood"
  },
  lessons: [
    {
      id: "l1", number: 1, stage: "A", minutes: 30, ready: true,
      title: "The business behind the software",
      summary: "How a car-service garage works as a business, before any software. Every screen later follows these flows.",
      steps: [
        {
          id: "s1",
          title: "What a garage does, and how it earns money",
          body: `
<p>A service station looks after cars that are already on the road. It does two kinds of work:</p>
<ul>
  <li><b>Servicing</b> is planned maintenance at fixed intervals, for example every 10,000 km or every six months, whichever comes first. The car's maker publishes a known list for each interval: oil and filter, brakes, tyres, fluids, lights. It is predictable.</li>
  <li><b>Repair</b> starts from a symptom the customer notices ("the brakes squeal", "the air conditioning blows warm"), and the mechanic finds the cause. It is unpredictable.</li>
</ul>
<p>Most visits are a bit of both: a car comes in for its service, and the mechanic finds something else. Remember that <em>something else</em>; it matters a lot later.</p>
<p>The garages here are <b>dealer service stations</b>: they belong to a company that sells and services one make of car. The practice company is <b>Nissan</b>, with two garages in Sri Lanka, <b>Colombo</b> and <b>Jaffna</b>. All money is in Sri Lankan rupees (LKR).</p>
<p>A garage sells two things:</p>
<div class="tbl"><table>
  <thead><tr><th>What it sells</th><th>How it is priced</th><th>Where the profit is</th></tr></thead>
  <tbody>
    <tr><td><b>Labour</b>: the mechanics' time</td><td>Each job has a usual time ("front brake pads: 1.2 hours"). The customer pays that time at the hourly rate, however long it really took.</td><td>A mechanic is paid for the day. Hours at work but not on a paying job earn nothing.</td></tr>
    <tr><td><b>Parts</b>: oil, filters, brake pads, bulbs…</td><td>Bought from a supplier at its <b>cost price</b>, sold at a higher <b>selling price</b>.</td><td>The difference is the <b>margin</b>.</td></tr>
  </tbody>
</table></div>
<p>A garage manager watches two numbers most: how many of the mechanics' hours at work are sold to customers, and the margin on parts. Both are sensitive. A customer who learns a part's cost price will argue over the price, and a competitor would value the margins.</p>
<div class="note why"><b>The pattern to remember</b>That is why Garage Desk shows cost prices and margins only to the few people who need them. Who may see what is decided by thinking about the real business, and you will see this everywhere.</div>`,
          read: [
            { label: "Foundations: What a service station is", href: "../foundations.html#station" },
            { label: "Foundations: How a garage earns money", href: "../foundations.html#earns" }
          ],
          hood: [
            { path: "backend/agent/garage_groups.py", note: "GROUPS defines what each kind of person may do, plus a hidden map of columns they cannot see. The advisors group hides stock.cost_price and supplier.terms. The foremen group hides the estimate's amount and discount and the stock prices." }
          ],
          keyIdea: `<p>Because the mechanic is paid for the whole day, but the garage only earns on hours it can sell to customers. Unsold hours are pure cost, so the share of hours sold is one of the two numbers a manager watches most.</p>`,
          checks: [
            { id: "q1", type: "mc", q: "A mechanic spends 3 hours on a job whose usual time is 2 hours. What does the customer pay for, and who loses out on the extra hour?",
              options: [
                { t: "The customer pays 3 hours; the work really took that long.", ok: false, why: "Labour is priced at the job's usual time, however long it really took." },
                { t: "The customer pays 2 hours; the garage absorbs the extra hour.", ok: true, why: "Right. The customer pays the usual time, and the garage pays the mechanic for the day, so the unsold hour is the garage's loss." },
                { t: "The customer pays 2 hours; the mechanic loses an hour's pay.", ok: false, why: "A mechanic is paid for the day, not per job. The loss is the garage's." }
              ] },
            { id: "q2", type: "mc", q: "What is the margin on a part?",
              options: [
                { t: "The selling price minus the cost price.", ok: true, why: "Right. The garage buys at cost price and sells higher; the difference is its profit on parts." },
                { t: "The hourly rate charged for fitting it.", ok: false, why: "That is labour, the other thing a garage sells." },
                { t: "The discount an advisor may give.", ok: false, why: "A discount reduces a price; the margin is selling price minus cost price." }
              ] },
            { id: "q3", type: "mc", q: "A customer says \"the air conditioning blows warm\". Which kind of work is this?",
              options: [
                { t: "Servicing", ok: false, why: "Servicing is a planned, known list at fixed intervals. This starts from a symptom." },
                { t: "Repair", ok: true, why: "Right. Repair starts from what the customer notices, and the mechanic finds the cause." }
              ] },
            { id: "q4", type: "mc", q: "Why does Garage Desk hide cost prices from most people?",
              options: [
                { t: "A customer who learns the cost price will argue over the price, and margins are valuable to competitors.", ok: true, why: "Right. The rule comes straight from the business, not from the software." },
                { t: "Cost prices change too often to show.", ok: false, why: "The manual gives no such reason. The reason is that cost prices and margins are sensitive." },
                { t: "Only the CEO is allowed to know any price.", ok: false, why: "Selling prices are shown to customers. Only cost prices and margins are restricted, to the few who need them." }
              ] }
          ]
        },
        {
          id: "s2",
          title: "The people",
          body: `
<p>A garage has three areas, plus the company's head office above them. These are the people you will sign in as later. All are in Nissan's Colombo garage unless noted.</p>
<div class="tbl"><table>
  <thead><tr><th>Area</th><th>Person</th><th>Position</th><th>What they do</th></tr></thead>
  <tbody>
    <tr><td>Front office</td><td><b>Kumari</b></td><td>Service advisor</td><td>Speaks to customers: bookings, check-in, estimates, the customer's approval, invoices and payment at collection. The customer's one point of contact.</td></tr>
    <tr><td>Workshop</td><td><b>Nuwan</b></td><td>Foreman</td><td>Runs the workshop floor: decides which mechanic does which job, checks the work is done properly.</td></tr>
    <tr><td>Workshop</td><td><b>Kamal</b></td><td>Mechanic</td><td>Inspects and repairs cars. Records what he did, asks for parts, reports extra work he finds. Rarely speaks to customers.</td></tr>
    <tr><td>Stores</td><td><b>Sunil</b></td><td>Storekeeper</td><td>Keeps the stock of parts, orders from suppliers, receives deliveries, files suppliers' bills.</td></tr>
    <tr><td>The garage</td><td><b>Priya</b></td><td>Garage manager</td><td>Runs one garage: its people, its daily money (the cash-up) and decisions above the staff's limits, such as large discounts.</td></tr>
    <tr><td>Head office</td><td><b>Anoma</b></td><td>Finance officer</td><td>Invoices, payments, money owed by customers and to suppliers, across all garages.</td></tr>
    <tr><td>Head office</td><td><b>The CEO</b></td><td>CEO</td><td>Runs the company. The only person who can give money back (refunds, credit notes) or write off a debt.</td></tr>
  </tbody>
</table></div>
<p>Head office also has a <b>service manager</b>, who looks after service quality across all the company's garages.</p>
<p>Two things to notice:</p>
<ul>
  <li><b>The advisor stands between the customer and the workshop.</b> Kamal finds a problem, but he does not phone the customer; it goes through Kumari.</li>
  <li><b>Some people work in one garage, others across the company.</b> Priya runs Colombo; Anoma and the CEO work across every garage. That difference shapes what each one sees on screen.</li>
</ul>
<div class="note"><b>Small companies merge jobs</b>Mitsubishi, the other company in the system, has one garage and no foreman. Its advisor hands jobs straight to the mechanics, and its Owner is also the garage manager, storekeeper and finance officer.</div>`,
          read: [{ label: "Foundations: The people", href: "../foundations.html#people" }],
          hood: [
            { path: "backend/agent/garage_groups.py", note: "Each kind of person becomes a group: advisors, foremen, mechanics, garage_managers, finance, company_managers, tenant_admins. Each group's description reads like this table. Compare what advisors may do with what mechanics may do." }
          ],
          checks: [
            { id: "q1", type: "mc", q: "Kamal is fixing a car and notices the brake discs are badly worn, which wasn't on the job card. What should happen next?",
              options: [
                { t: "He replaces them; he is the expert and it is clearly needed.", ok: false, why: "No agreement, no work. The customer pays only for work they agreed to, at a price they were told first." },
                { t: "He phones the customer and asks.", ok: false, why: "The advisor is the customer's one point of contact; mechanics rarely speak to customers." },
                { t: "He reports it. Kumari prices it and asks the customer, and nobody touches the discs until the customer says yes.", ok: true, why: "Right. Extra work goes back to the advisor to price and to the customer to approve before anyone touches it." }
              ] },
            { id: "q2", type: "mc", q: "Who may give money back to a customer or write off a debt?",
              options: [
                { t: "The garage manager", ok: false, why: "Priya handles decisions above the staff's limits, such as large discounts, but not money going back." },
                { t: "The finance officer", ok: false, why: "Anoma handles invoices and payments, but giving money back is reserved for the head of the company." },
                { t: "The CEO (the Owner at Mitsubishi)", ok: true, why: "Right. Refunds, credit notes and write-offs move money out of the company, so only its head may make them." }
              ] },
            { id: "q3", type: "mc", q: "Which of these people works across all of Nissan's garages rather than one?",
              options: [
                { t: "Priya, the garage manager", ok: false, why: "A garage manager runs one garage." },
                { t: "Anoma, the finance officer", ok: true, why: "Right. Finance covers invoices and payments across all garages." },
                { t: "Sunil, the storekeeper", ok: false, why: "The storekeeper keeps one garage's stock." }
              ] },
            { id: "q4", type: "mc", q: "Mitsubishi has no foreman. Who gives its jobs to the mechanics?",
              options: [
                { t: "The advisor", ok: true, why: "Right. The jobs still exist; a smaller company merges them into fewer people." },
                { t: "Nobody; mechanics pick their own jobs", ok: false, why: "The manual says the advisor hands jobs straight to the mechanics." },
                { t: "The storekeeper", ok: false, why: "At Mitsubishi the Owner is the storekeeper; the advisor hands out the jobs." }
              ] }
          ]
        },
        {
          id: "s3",
          title: "How a car, its parts and the money flow",
          body: `
<h3>The flow of a car</h3>
<p>Every visit follows the same path:</p>
<ol class="steps">
  <li><b>Booking.</b> The customer is given a day and time; the advisor notes what the car is coming in for.</li>
  <li><b>Check-in.</b> The car arrives. The advisor opens a <b>job</b> and writes the <b>job card</b>, and tells the customer when it will be ready: the <b>promise</b>.</li>
  <li><b>Estimate and approval.</b> The advisor prices the work and the customer agrees. No agreement, no work.</li>
  <li><b>Into the workshop.</b> The foreman gives the job to a mechanic, who does the work and records it.</li>
  <li><b>Parts.</b> The mechanic asks for parts; the storekeeper reserves them from stock, or orders them.</li>
  <li><b>Extra work.</b> Anything else found goes back to the advisor to price and to the customer to approve.</li>
  <li><b>Ready.</b> The advisor tells the customer the car can be collected.</li>
  <li><b>Invoice and payment.</b> The advisor issues the invoice for the approved work and takes the payment.</li>
  <li><b>Closed.</b> The car has gone and the invoice is settled.</li>
  <li><b>After the visit.</b> Follow-up, and a reminder when the next service falls due.</li>
</ol>
<h3>The flow of parts</h3>
<p>Each stock item has a <b>quantity on hand</b> and a <b>reorder level</b>; below it, it is time to order. A mechanic makes a <b>part request</b>. If the part is in stock, it is <b>reserved</b> for that job. If not, the storekeeper sends a <b>purchase order (PO)</b> to a supplier. The parts are <b>received</b> against the PO. The supplier's <b>bill</b> is checked against the PO and recorded. Until the company pays it, the bill is a <b>payable</b>.</p>
<h3>The flow of money</h3>
<p><b>In:</b> most customers pay at collection, by cash, card or bank transfer. One who doesn't has 14 days; after that the invoice is <b>overdue</b> and reminders go out. All money customers owe is the <b>receivables</b>, and each month every customer who owes anything gets a <b>statement</b>. <b>Out:</b> suppliers' bills.</p>
<p><b>The cash-up.</b> At the end of each day, each garage adds up what it took, by method, and counts the cash in the drawer. Counted cash should equal the cash payments recorded. Any difference must be explained in writing, and a closed day is final.</p>
<p><b>Correcting money already taken.</b> An invoice is never edited. A new document corrects it:</p>
<div class="tbl"><table>
  <thead><tr><th>Correction</th><th>When</th></tr></thead>
  <tbody>
    <tr><td><b>Credit note</b></td><td>The invoice charged too much. It reduces what the customer owes.</td></tr>
    <tr><td><b>Refund</b></td><td>The customer paid too much; money goes back to them. A refund gives back only what was overpaid, so it almost always follows a credit note.</td></tr>
    <tr><td><b>Write-off</b></td><td>The customer will never pay; the company stops expecting the money.</td></tr>
  </tbody>
</table></div>
<p>All three move money out of the company, so only its head may make them.</p>`,
          read: [
            { label: "Foundations: The flow of a car", href: "../foundations.html#car" },
            { label: "Foundations: The flow of parts", href: "../foundations.html#parts" },
            { label: "Foundations: The flow of money", href: "../foundations.html#money" },
            { label: "CEO: Credit notes and refunds, a worked example", href: "../ceo.html#b-credit" }
          ],
          hood: [
            { path: "backend/agent/migrations/project/0001_workshop.sql", note: "The flows are status columns. A booking is booked, checked_in or cancelled. A job is open, in_progress, completed or closed. A part request is requested, reserved, on_order, issued or cancelled. A purchase order is draft, sent, received or cancelled." },
            { path: "backend/agent/services/workshop/jobs.py", note: "close_job refuses with \"invoice the job before closing it\" and \"the invoice is not settled yet\". That is step 9 enforced in code." },
            { path: "backend/agent/services/accounts/cashup.py", note: "close_day: once a garage's day is closed, it takes no more payments or refunds that day." },
            { path: "backend/agent/services/accounts/payments.py", note: "issue_credit_note, issue_refund and write_off_debt are declared risk=\"irreversible\"." }
          ],
          keyIdea: `<p>All three move money out of the company after it has been invoiced or taken, and an invoice is permanent. A discount is given before the customer agrees to a price. Money going out after the fact is the riskiest kind of action, so only the head of the company may do it.</p>`,
          checks: [
            { id: "q1", type: "mc", q: "Which order is right?",
              options: [
                { t: "Check-in → estimate and approval → into the workshop → invoice", ok: true, why: "Right. The customer agrees to the price before the workshop starts, and the invoice comes at the end." },
                { t: "Check-in → into the workshop → estimate → invoice", ok: false, why: "No agreement, no work. The estimate is approved before the work begins." },
                { t: "Booking → invoice → into the workshop → payment", ok: false, why: "The invoice is issued for work that was approved and done, when the car is ready." }
              ] },
            { id: "q2", type: "mc", q: "A mechanic asks for a part the garage doesn't have on its shelves. What happens?",
              options: [
                { t: "The storekeeper sends a purchase order to a supplier.", ok: true, why: "Right. When it is received, the part goes into stock against the PO and can be reserved for the job." },
                { t: "The mechanic orders it from the supplier.", ok: false, why: "Ordering from suppliers is the storekeeper's job." },
                { t: "The job is closed and the customer comes back later.", ok: false, why: "The job waits for the part; it isn't closed until the invoice is settled." }
              ] },
            { id: "q3", type: "mc", q: "An invoice charged the customer too much, and they haven't paid yet. What fixes it?",
              options: [
                { t: "Edit the invoice.", ok: false, why: "An invoice is never edited once issued." },
                { t: "A credit note.", ok: true, why: "Right. A credit note reduces what the customer owes. If they had already paid, the credit note would come first and leave money to give back; then a refund pays it out." },
                { t: "A write-off.", ok: false, why: "A write-off is for a customer who will never pay." }
              ] },
            { id: "q3b", type: "mc", q: "A customer was charged 5,000 rupees too much on an invoice they have already paid. What does the garage do?",
              options: [
                { t: "Edit the invoice down by 5,000.", ok: false, why: "An invoice is never edited once issued. It keeps the whole story: the payment, the correction and the refund, each with its reason." },
                { t: "Issue a refund of 5,000.", ok: false, why: "Close, but a refund pays back only what the customer has overpaid. Until the invoice is reduced, they haven't overpaid anything: they paid exactly what it said." },
                { t: "Issue a credit note for 5,000, then a refund of the 5,000 now overpaid. Both are made by the CEO.", ok: true, why: "Right. The credit note lowers the invoice, so the paid invoice now shows 5,000 to refund, and the refund pays it out. Both move money out of the company, so only the CEO may make them." }
              ] },
            { id: "q4", type: "mc", q: "At the cash-up, the cash counted is less than the cash payments recorded. What then?",
              options: [
                { t: "The difference must be explained in writing, and once closed the day is final.", ok: true, why: "Right." },
                { t: "Adjust the recorded payments to match the drawer.", ok: false, why: "The count is compared with the recorded payments, and any difference is explained, not hidden." },
                { t: "Leave the day open until the cash turns up.", ok: false, why: "The manual says any difference must be explained in writing; the day is then closed, and final." }
              ] },
            { id: "q5", type: "mc", q: "A customer doesn't pay when collecting the car. When does the invoice become overdue?",
              options: [
                { t: "Immediately", ok: false, why: "A customer who doesn't pay at once has 14 days." },
                { t: "After 14 days", ok: true, why: "Right. After that, reminders go out, and a monthly statement lists unpaid invoices." },
                { t: "At the end of the month", ok: false, why: "The monthly statement lists what is owed, but the invoice is overdue after 14 days." }
              ] }
          ]
        },
        {
          id: "s4",
          title: "Trust, and the documents",
          body: `
<p>A garage's reputation rests on one rule: <b>the customer pays only for work they agreed to, at a price they were told first.</b> Customers cannot see inside their engine, so they must trust what the garage tells them. A garage that works first and asks later loses that trust, and often the argument about the bill.</p>
<p>So each piece of work has an <b>estimate</b>, a description and a price that the customer agrees to before the work is done. They can agree in person, by phone, or by replying YES to a text message. Whoever records the agreement records <em>how</em> it was given, so there is always an answer to <b>"who said we could do this?"</b></p>
<div class="tbl"><table>
  <thead><tr><th>Document</th><th>What it is</th><th>Who sees it</th></tr></thead>
  <tbody>
    <tr><td>Booking</td><td>A car expected on a day and at a time, and why.</td><td>Front office</td></tr>
    <tr><td>Job card</td><td>The instructions for the workshop, and the record of what was done.</td><td>Everyone working on the job</td></tr>
    <tr><td>Estimate</td><td>The price of a piece of work, for the customer to approve.</td><td>Customer, front office</td></tr>
    <tr><td>Supplementary estimate</td><td>An estimate for extra work found during the job.</td><td>Customer, front office</td></tr>
    <tr><td>Invoice</td><td>What the customer owes for the approved work. Permanent once issued.</td><td>Customer, front office, finance</td></tr>
    <tr><td>Credit note</td><td>A reduction of an invoice.</td><td>Customer, finance</td></tr>
    <tr><td>Statement</td><td>A monthly list of a customer's unpaid invoices.</td><td>Customer, finance</td></tr>
    <tr><td>Purchase order</td><td>An order for parts, sent to a supplier.</td><td>Stores, supplier</td></tr>
    <tr><td>Supplier bill</td><td>What a supplier charges for parts delivered.</td><td>Stores, finance</td></tr>
    <tr><td>Cash-up</td><td>A garage's day of takings, closed and final.</td><td>Garage manager, finance</td></tr>
  </tbody>
</table></div>
<div class="note ok"><b>Lesson 1 done</b>You now know the business. Lesson 2 shows how Garage Desk organises the people and rules you have just met.</div>`,
          read: [
            { label: "Foundations: Trust, the customer's yes", href: "../foundations.html#trust" },
            { label: "Foundations: The documents", href: "../foundations.html#papers" }
          ],
          hood: [
            { path: "backend/agent/services/workshop/estimates.py", note: "record_customer_decision records approved or declined, and how it came: source is \"sms\" (a reply the reply classifier read the same way) or \"advisor\" (recorded after a call or in person). It is stored as approval_source. The classifier itself is backend/agent/reply_classifier.py: reply text in, yes / no / unclear out, read by a language model rather than by keywords." },
            { path: "backend/agent/services/workshop/jobs.py", note: "record_work calls _require_approved. Work under a supplementary estimate is refused with \"the customer has not approved this extra work yet\"." },
            { path: "backend/agent/migrations/project/0003_accounts.sql", note: "A database trigger, garage_desk_invoice_is_immutable, refuses every UPDATE and DELETE on invoices, invoice lines and invoice entries. \"Permanent once issued\" is enforced in the database itself." }
          ],
          keyIdea: `<p>He sees the job card, since everyone working on the job does. Estimates, invoices and the money documents belong to the customer, the front office and finance. A mechanic works from the job card. Hiding prices from him follows the same reasoning as hiding cost prices: people see what their work needs.</p>`,
          checks: [
            { id: "q1", type: "mc", q: "Which of these is NOT a way the customer's yes can be given?",
              options: [
                { t: "In person", ok: false, why: "In person is one of the three ways." },
                { t: "Replying YES to a text message", ok: false, why: "A YES reply to a text is one of the three ways." },
                { t: "The mechanic decides the work is obviously needed", ok: true, why: "Right. Only the customer can agree; that is the whole point of the rule." }
              ] },
            { id: "q2", type: "mc", q: "Why record how the customer's agreement was given?",
              options: [
                { t: "So there is always an answer to \"who said we could do this?\"", ok: true, why: "Right. It settles arguments about the bill before they start." },
                { t: "To bill the customer for the phone call.", ok: false, why: "Nothing in the manual charges for contact." },
                { t: "So the mechanic can phone the customer back.", ok: false, why: "The advisor stays the customer's one point of contact." }
              ] },
            { id: "q3", type: "mc", q: "Which document is permanent once issued?",
              options: [
                { t: "The estimate", ok: false, why: "An estimate is approved or declined; the permanent one is the invoice." },
                { t: "The invoice", ok: true, why: "Right. Mistakes are corrected with a credit note, refund or write-off, never by editing." },
                { t: "The job card", ok: false, why: "The job card is the workshop's instructions and its record of the work." }
              ] },
            { id: "q4", type: "mc", q: "Kamal finds worn brake discs during a service. Which document carries that extra work to the customer?",
              options: [
                { t: "A supplementary estimate", ok: true, why: "Right: an estimate for extra work found during the job." },
                { t: "A purchase order", ok: false, why: "A purchase order goes to a supplier, for parts." },
                { t: "A credit note", ok: false, why: "A credit note reduces an invoice." }
              ] }
          ]
        }
      ]
    },
    { id: "l2", number: 2, stage: "A", minutes: 45, ready: false, title: "How Garage Desk is organised",
      summary: "Companies and garages, the chart, positions, groups, what each person sees, the four kinds of action, and the audit trail." },
    { id: "l3", number: 3, stage: "B", minutes: 60, ready: false, title: "The front desk, as Kumari",
      summary: "Customer, vehicle, booking, check-in, job card, estimate and the customer's yes, done yourself." },
    { id: "l4", number: 4, stage: "B", minutes: 60, ready: false, title: "The workshop, as Nuwan and Kamal",
      summary: "Assigning the job, promises, clocking on, asking for parts and reporting extra work." },
    { id: "l5", number: 5, stage: "B", minutes: 45, ready: false, title: "Parts, as Sunil",
      summary: "Reserving stock, running short, drafting and sending a purchase order, receiving it, supplier bills." },
    { id: "l6", number: 6, stage: "B", minutes: 45, ready: false, title: "Getting paid, as Kumari",
      summary: "Pricing extra work, ready for collection, the invoice, the payment, closing the job." },
    { id: "l7", number: 7, stage: "C", minutes: 45, ready: false, title: "The garage manager, Priya",
      summary: "Approving a large discount and closing the day's cash-up." },
    { id: "l8", number: 8, stage: "C", minutes: 60, ready: false, title: "Finance and the CEO",
      summary: "Receivables, paying suppliers, the company's numbers, and giving money back." },
    { id: "l9", number: 9, stage: "C", minutes: 90, ready: false, title: "Put it all together",
      summary: "Run the full story yourself: one car through seven people over two days." },
    { id: "l10", number: 10, stage: "D", minutes: 60, ready: false, title: "Administration",
      summary: "A new post from start to finish: group, position, garage, person, and checking what they see." },
    { id: "l11", number: 11, stage: "E", minutes: null, ready: false, title: "Agents as virtual employees",
      summary: "Agent seats on the chart, delegation, limits and budgets, the inbox and approvals." },
    { id: "l14", number: 12, stage: "E", minutes: null, ready: false, title: "A week with the agents",
      summary: "A whole week of agent work in a company of your own, and what reached people and why." },
    { id: "l12", number: 13, stage: "F", minutes: 75, ready: false, title: "How it works: capabilities, events and agents",
      summary: "The one gate, capabilities and @requires, entitlements, tools, business events, the event bus, agents and HippoDb, in Garage Desk's own code." },
    { id: "l13", number: 14, stage: "F", minutes: 50, ready: false, title: "Architecture: Cradle Core and Garage Desk",
      summary: "What the platform owns, what the application owns, how they fit, and how Cradle's changes arrive." }
  ]
};

/* Lessons 2 onwards live in lessons/lN.js, one file per lesson, each calling
 * COURSE_LESSON("lN", { minutes?, summary?, steps: [...] }). This marks the lesson ready. */
window.COURSE_LESSON = function (id, data) {
  var l = window.COURSE.lessons.filter(function (x) { return x.id === id; })[0];
  if (!l) { return; }
  for (var k in data) { if (Object.prototype.hasOwnProperty.call(data, k)) { l[k] = data[k]; } }
  l.ready = !!(l.steps && l.steps.length);
};
