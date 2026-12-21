/* Lesson 9: Put it all together. Source: docs/manual/full-story.html (Part 4). */
COURSE_LESSON("l9", {
  steps: [
    {
      id: "s1",
      title: "A relay, not a solo. Day 1: the car comes in",
      body: `
<p>So far you have seen each person's side of the work. This lesson follows <b>one car through all of them</b>, over two days, and looks at the moment the job passes from one person to the next: the <b>hand-off</b>.</p>
<p>No one person repairs a car. The advisor takes it in, the foreman hands it out, the mechanic finds the fault, the storekeeper gets the part, the manager agrees the price, the customer pays, and head office pays the supplier. Each hand-off is a moment when the job can stall: a part nobody ordered, a price nobody asked the customer about.</p>
<div class="note why"><b>The question to ask at every hand-off</b>How does the next person know? Sometimes a screen tells them. Sometimes, in this pilot, a person has to.</div>
<p><b>The car.</b> Chaminda Rathnayake drives his Nissan Navara, CBK-5520, into the Colombo garage one evening without a booking. The clutch slips going up hills, worse with a load. He needs the truck back by five o'clock the next day.</p>
<div class="tbl"><table>
  <thead><tr><th>#</th><th>Who</th><th>What happens</th><th>How the next person knows</th></tr></thead>
  <tbody>
    <tr><td>1</td><td><b>Kumari</b> (advisor)</td><td>Finds no customer or truck for the plate, adds both, and checks the truck in as a walk-in: his words, the mileage, and the promise, 17:00 tomorrow. Writes the job card ("report before replacing anything") and a first estimate, the inspection, LKR 3,500. Chaminda agrees at the counter: <b>Customer said yes</b>.</td><td>The job appears on the <b>Job board</b> under <b>Checked in</b>, marked <b>Not assigned</b>.</td></tr>
    <tr><td>2</td><td><b>Nuwan</b> (foreman)</td><td>Opens the job and assigns Kamal. The job moves to <b>In the workshop</b>.</td><td>It is on Kamal's <b>Workshop</b> tablet.</td></tr>
    <tr><td>3</td><td><b>Kamal</b> (mechanic)</td><td>Clocks on, road-tests, and records the test under the inspection. He reports the extra work (a clutch kit, about four hours), then clocks off. He does <b>not</b> start on the clutch: the customer hasn't agreed to it.</td><td><b>In person.</b> Kamal walks over and tells Kumari. Her home page says "Nothing needs you".</td></tr>
    <tr><td>4</td><td><b>Kumari</b></td><td>Prices the extra work at LKR 62,000 and offers 15%, because Chaminda has a fleet. Garage Desk refuses: more than 10% is the garage manager's decision.</td><td><b>In person.</b> Kumari phones Priya. Nothing in Garage Desk asks Priya.</td></tr>
    <tr><td>5</td><td><b>Priya</b> (garage manager)</td><td>Opens the job, taps <b>Apply a discount</b> and enters 15. The price becomes LKR 52,700.</td><td>Kumari sees the new price on the job.</td></tr>
  </tbody>
</table></div>
<p>Notice two things that connect back to earlier lessons. Step 3 is the customer's yes from Lesson 1 in action: Kamal stops at the edge of what was agreed. Step 4 is a limit enforced by the system, not by trust: an advisor <em>can</em> discount, but only up to 10%.</p>`,
      tryIt: {
        do: `<p>Run the relay yourself with a car of your own. Use a separate browser window (or a private window) for each person, so you can watch each hand-off arrive. Make up a customer (your own name works) and a plate nobody uses. Search for the plate first, and if it is found, pick another.</p>
<ol>
  <li><b>kumari@nissan.example:</b> add your customer and car. Check it in as a walk-in, promised for tomorrow at noon. Job card: "Inspect front wheel bearings and CV joints; report before replacing anything." Estimate 1: "Inspection and road test", LKR 2,500. The customer says yes.<br><i>Check:</i> the job is on the job board under Checked in, not assigned.</li>
  <li><b>nuwan@nissan.example:</b> assign Kamal.<br><i>Check:</i> the job moves to In the workshop and is on Kamal's tablet.</li>
  <li><b>kamal@nissan.example:</b> clock on and record "Road test: grinding from front left under load in turns". Report extra work: "Front left wheel bearing worn. Replace the bearing." Clock off.<br><i>Check:</i> estimate 2 reads extra work found, Not priced yet. Now look at Kumari's home page: it does not mention it.</li>
  <li><b>kumari@nissan.example:</b> price estimate 2 at LKR 18,000. First try 15% off and read the refusal, then give 10% instead, which needs no manager.<br><i>Check:</i> estimate 2 shows 16,200.</li>
</ol>`
      },
      read: [
        { label: "The Full Story: A relay, not a solo", href: "../full-story.html#relay" },
        { label: "The Full Story: The cast and the car", href: "../full-story.html#cast" },
        { label: "Steps 1–5, with screens", href: "../full-story.html#d1-in" },
        { label: "Now run it yourself", href: "../full-story.html#yours" }
      ],
      hood: [
        { path: "backend/agent/services/workshop/estimates.py", note: "apply_discount (estimate:apply_discount) refuses anything above 10% and names estimate:apply_large_discount. That is a separate capability, apply_large_discount, which the module docstring says only Garage Managers and the Owner hold. The 10% line is a rule in the service, not in the screen." },
        { path: "backend/agent/services/workshop/jobs.py", note: "assign_job is declared @requires(\"job:assign\", …) with audit_fields (\"id\", \"assigned_to\"), so every assignment is recorded with who got the job." }
      ],
      keyIdea: `<p>A job is a relay, and the risk is at the hand-offs. Two of the first four hand-offs happen in person: the extra work to price, and the discount for the manager. Garage Desk enforces the rules (no work without a yes, no discount over 10% without the manager), but in this pilot it does not tell the next person that something is waiting.</p>`,
      checks: [
        { id: "q1", type: "mc", q: "Kumari has just checked the Navara in and recorded the customer's yes to the inspection. How does Nuwan find out there is a job for the workshop?",
          options: [
            { t: "It appears on his Job board under Checked in, marked Not assigned.", ok: true, why: "Right. This hand-off is on screen: the job board is the foreman's view of everything waiting for a mechanic." },
            { t: "Kumari phones him.", ok: false, why: "Not needed here. A checked-in job appears on the foreman's job board by itself. The phone calls in this story come later, at hand-offs the screens don't show." },
            { t: "Kamal sees it on his tablet and tells Nuwan.", ok: false, why: "The other way round. A job reaches Kamal's tablet only after the foreman assigns it to him." }
          ] },
        { id: "q2", type: "mc", q: "Kamal reports that the clutch kit needs replacing. Whose screen shows it next?",
          options: [
            { t: "Kumari's home page, under Waiting on you.", ok: false, why: "That's what you'd expect, but in the pilot it doesn't: her home page says \"Nothing needs you\". This is one of the in-person hand-offs." },
            { t: "Nobody's home page points to it. Kamal walks over and tells Kumari, and the extra work waits on the job as an estimate not priced yet.", ok: true, why: "Right. The extra work is recorded on the job, but nothing alerts the advisor. Kamal has to tell her himself." },
            { t: "The customer's, because Garage Desk texts him.", ok: false, why: "Nothing goes to the customer until it has a price. The advisor prices extra work first, then asks." }
          ] },
        { id: "q3", type: "mc", q: "Why doesn't Kamal start replacing the clutch while he waits?",
          options: [
            { t: "The part isn't in stock yet.", ok: false, why: "True, but not the reason. Even with the kit on the shelf he wouldn't start: the customer hasn't agreed to the work." },
            { t: "The customer hasn't agreed to that work or its price yet.", ok: true, why: "Right. No agreement, no work: the rule from Lesson 1. The job card even says \"report before replacing anything\"." },
            { t: "Only the foreman may approve extra work.", ok: false, why: "The customer approves work. The foreman hands out jobs and checks them, but doesn't say yes on the customer's behalf." }
          ] },
        { id: "q4", type: "mc", q: "Kumari tries to give 15% off and Garage Desk refuses. What actually happens next in the story?",
          options: [
            { t: "Kumari phones Priya, and Priya opens the job herself and applies the 15%.", ok: true, why: "Right. More than 10% is the garage manager's decision, and in the pilot no request lands in her inbox. The advisor has to tell her." },
            { t: "A request goes to Priya's inbox to approve.", ok: false, why: "That's how agents' requests work. A person's refused action doesn't create a request; Kumari has to ask Priya directly." },
            { t: "Kumari gives 10% now and adds 5% later on the invoice.", ok: false, why: "That would get around the rule. Invoices aren't edited, and the limit exists so the manager makes this decision." }
          ] }
      ]
    },
    {
      id: "s2",
      title: "The yes, and the part nobody stocks",
      body: `
<p>The clutch is priced at LKR 52,700 after Priya's discount. Now two things must happen before Kamal can work: the customer must agree, and the part must be found.</p>
<div class="tbl"><table>
  <thead><tr><th>#</th><th>Who</th><th>What happens</th><th>How the next person knows</th></tr></thead>
  <tbody>
    <tr><td>6</td><td><b>Kumari</b></td><td>Phones Chaminda with the price; he agrees, and she taps <b>Customer said yes</b>. Both estimates are approved: <b>Invoice if approved</b> is LKR 56,200 (3,500 + 52,700).</td><td>Kamal sees the clutch estimate <b>Approved</b> on the job.</td></tr>
    <tr><td>7</td><td><b>Sunil</b>, then <b>Kamal</b></td><td>A mechanic can ask only for a part the garage stocks, and Colombo has never kept a Navara clutch kit. So Sunil first adds it to <b>Stock</b>: part number, cost LKR 38,000, none on hand. Then Kamal can <b>Ask for parts</b>: the kit, one.</td><td>The request is on Sunil's <b>Part requests</b> under <b>Asked for</b>, and his home page counts it.</td></tr>
    <tr><td>8</td><td><b>Sunil</b></td><td>Tries <b>Reserve from stock</b> and is refused: "not enough free stock — draft a purchase order for it". He drafts an order to Lanka Auto Parts for one kit at LKR 38,000 from <b>Purchase orders</b>, and sends it.</td><td><b>In person.</b> The job's Parts tab still says Asked for, so he tells Kumari and Kamal it's on order.</td></tr>
  </tbody>
</table></div>
<p>Step 8 shows how the <em>way</em> you do something decides how the next person learns about it. Sunil drafted the order from <b>Purchase orders</b>, so it isn't linked to Kamal's request. There is a better route:</p>
<div class="note ok"><b>Order from the request instead</b>On <b>Part requests</b>, <b>Order it…</b> opens the same order form with the part already filled in, <em>linked</em> to the mechanic's request. The job's Parts tab then says <b>On order</b>, and when the order arrives the part is reserved for the job automatically.</div>`,
      tryIt: {
        do: `<p>Continue with your own car.</p>
<ol>
  <li><b>kumari@nissan.example:</b> the customer says yes to estimate 2.<br><i>Check:</i> Invoice if approved is LKR 18,700 (2,500 + 16,200).</li>
  <li><b>sunil@nissan.example:</b> add a stock item, "Front wheel bearing, Sunny N17", cost 6,800 and sell 11,500. Give it a part number of your own, such as 40210-SUN17 with your initials on the end, so it can't clash with earlier runs.</li>
  <li><b>kamal@nissan.example:</b> ask for one of that bearing for your job.</li>
  <li><b>sunil@nissan.example:</b> try <b>Reserve from stock</b>. Then open your <b>Inbox</b>: within seconds of Kamal's request the Parts agent drafted an order to Lanka Auto Parts for the bearing (LKR 6,800, within its limit), linked to the request, and asks you to send it. Read it and approve it: it goes as you. (Use <b>Order it…</b> on <b>Part requests</b> only if no such request is there, so the bearing is never ordered twice.)<br><i>Check:</i> reserving is refused with "not enough free stock — draft a purchase order for it". The order is Sent for LKR 6,800 and appears in the mailbox at <a href="http://localhost:8025" target="_blank" rel="noopener">localhost:8025</a>. The job's Parts tab says On order.</li>
</ol>`
      },
      read: [
        { label: "Steps 6–8, with screens", href: "../full-story.html#d1-yes" },
        { label: "The part nobody stocks", href: "../full-story.html#d1-part" },
        { label: "Sunil orders it", href: "../full-story.html#d1-order" }
      ],
      hood: [
        { path: "backend/agent/services/parts/stock.py", note: "reserve_part (stock:reserve) refuses with \"not enough free stock — draft a purchase order for it\". That is the exact message Sunil sees." },
        { path: "backend/agent/services/parts/orders.py", note: "Each purchase order line can carry an optional part_request_id. That one column is the difference between the two routes: Order it… fills it in, and an order drafted from Purchase orders leaves it empty." }
      ],
      keyIdea: `<p>The same outcome (a part ordered) can leave very different trails. When the order is linked to the request, the job's Parts tab shows On order and the part is reserved for the job when it arrives. When it isn't linked, the people waiting see nothing change and have to be told.</p>`,
      checks: [
        { id: "q1", type: "mc", q: "Kumari records Chaminda's yes to the clutch. How does Kamal find out he may go ahead?",
          options: [
            { t: "Kumari walks over and tells him.", ok: false, why: "Not needed at this hand-off. The estimate's status changes on the job, and Kamal sees it." },
            { t: "The clutch estimate shows Approved on the job.", ok: true, why: "Right. This hand-off is on screen: the customer's yes is recorded on the estimate, which everyone on the job can see." },
            { t: "Nuwan reassigns the job to him.", ok: false, why: "The job is still assigned to Kamal. Approval doesn't change who has the job." }
          ] },
        { id: "q2", type: "mc", q: "Kamal wants to ask for a Navara clutch kit, but Colombo has never stocked one. What has to happen first?",
          options: [
            { t: "Sunil adds the kit to Stock (with none on hand), and then Kamal can ask for it.", ok: true, why: "Right. A mechanic can only ask for a part the garage stocks, so the storekeeper creates the stock item first." },
            { t: "Kamal types the part name into a free-text request.", ok: false, why: "Requests are for stock items, not free text. That's why Sunil had to add the kit first." },
            { t: "Kumari orders it from the supplier.", ok: false, why: "Ordering from suppliers is the storekeeper's job, not the advisor's." }
          ] },
        { id: "q3", type: "mc", q: "Kamal has asked for the kit. Whose screen shows it?",
          options: [
            { t: "Sunil's: Part requests, under Asked for, and his home page counts it.", ok: true, why: "Right. This hand-off is on screen: the storekeeper's part requests list and home page." },
            { t: "Nobody's; Kamal has to tell Sunil in person.", ok: false, why: "This one is on screen. The in-person hand-offs are extra work to price, a large discount, and work finished." },
            { t: "Kumari's, because she must approve the part.", ok: false, why: "The customer already approved the clutch work and its price. A part request goes to the stores." }
          ] },
        { id: "q4", type: "mc", q: "Sunil drafted the clutch kit's order from Purchase orders. What does the job's Parts tab show Kumari and Kamal?",
          options: [
            { t: "On order.", ok: false, why: "That's what it shows when the order is drafted with Order it… on the request. An order drafted on Purchase orders isn't linked to the request." },
            { t: "Still Asked for, so Sunil has to tell them the kit is on order.", ok: true, why: "Right. The order isn't linked to Kamal's request, so the request doesn't change. Order it… would have avoided this." },
            { t: "Reserved.", ok: false, why: "Nothing can be reserved yet: there is none in stock until the order arrives." }
          ] }
      ]
    },
    {
      id: "s3",
      title: "Day 2: the part arrives, the work is done, the car goes home",
      body: `
<div class="tbl"><table>
  <thead><tr><th>#</th><th>Who</th><th>What happens</th><th>How the next person knows</th></tr></thead>
  <tbody>
    <tr><td>9</td><td><b>Sunil</b></td><td>Checks the delivery against the order and taps <b>The parts arrived…</b>. Receiving puts the kit in <em>stock</em>, but not on the <em>job</em>, because the order wasn't linked. So he goes back to Part requests and taps <b>Reserve from stock</b>. He also enters the supplier's bill (LAP-20662, LKR 38,000) against the order.</td><td>The job's Parts tab shows the kit <b>Reserved</b>. The bill waits on Anoma's <b>Supplier bills</b>.</td></tr>
    <tr><td>10</td><td><b>Kamal</b></td><td>Clocks on, fits the kit, and records the work <b>under the clutch estimate</b>, the one Chaminda approved, so the invoice and the work agree. Clocks off.</td><td>The work shows under <b>Work done</b> on the job.</td></tr>
    <tr><td>11</td><td><b>Nuwan</b></td><td>Drives the truck with a load, reads Work done, and confirms both estimates' work is recorded.</td><td><b>In person.</b> Nuwan tells Kumari it's done. Garage Desk keeps no record that the foreman checked it.</td></tr>
    <tr><td>12</td><td><b>Kumari</b></td><td>Taps <b>Work done — ready</b>, then on Messages, <b>Tell them it's ready</b>. Chaminda gets the "your car is ready" email. When he arrives she issues the invoice, LKR 56,200. He pays 20,000 in cash and 36,200 by card, two payments on one invoice, and she closes the job.</td><td>The customer gets the email. The day's payments show on Priya's cash-up.</td></tr>
  </tbody>
</table></div>
<p>Connect this to Lesson 1. The invoice is for the <b>approved</b> work: both estimates, 56,200. Kamal records his work under the estimate it belongs to, which is how the work done and the money charged stay in step. And the job can't be closed until the invoice is settled.</p>`,
      tryIt: {
        do: `<p>Continue with your own car. The till steps need today's Colombo cash-up to be still open: if you closed it in Lesson 7 today, continue tomorrow.</p>
<ol>
  <li><b>sunil@nissan.example:</b> receive your order. Then enter the supplier's bill against it, with a bill number of your own (for example LAP- and a number with your initials) for LKR 6,800.<br><i>Check:</i> because the order is linked to the request (the agent drafted it from the request, as Order it… does), receiving reserves the bearing for the job by itself. Stock shows 1 on hand, 1 reserved, 0 free, and the job's Parts tab says Reserved.</li>
  <li><b>kamal@nissan.example:</b> clock on, record "Front left wheel bearing replaced; road test quiet" under estimate 2, and clock off.</li>
  <li><b>nuwan@nissan.example:</b> read Work done on the job. Then "tell Kumari", since in the pilot that is a person's job.<br><i>Check:</i> Work done lists both pieces of work, each under its estimate, and the time clocked.</li>
  <li><b>kumari@nissan.example:</b> mark it ready. Customer Comms tells the customer: by the ready email if you gave them an email address (then <b>Tell them it's ready</b> is refused as already sent), otherwise by a text that waits for Dilani's yes. Issue the invoice, take LKR 5,000 in cash and the rest by card, and close the job.<br><i>Check:</i> the invoice is LKR 18,700. After both payments it is Settled, and the job can be closed. If today's Colombo cash-up is already closed, the payments are refused until tomorrow.</li>
</ol>`
      },
      read: [
        { label: "Day 2, with screens", href: "../full-story.html#d2-arrive" },
        { label: "Kamal fits it", href: "../full-story.html#d2-fit" },
        { label: "Nuwan checks it", href: "../full-story.html#d2-check" },
        { label: "Chaminda collects and pays", href: "../full-story.html#d2-collect" }
      ],
      hood: [
        { path: "backend/agent/services/parts/orders.py", note: "receive_purchase_order adds each line to stock, and for a line with a part_request_id also reserves it and moves that request from on_order to reserved. That's why Order it… saves the storekeeper a step." },
        { path: "backend/agent/services/accounts/payments.py", note: "Taking a payment is refused once the garage's day is closed: \"today's cash-up for <garage> is already closed — …\"." },
        { path: "backend/agent/services/workshop/jobs.py", note: "complete_job (job:complete) and close_job (job:close) are separate capabilities. Ready for collection and closed are two different moments." }
      ],
      keyIdea: `<p>Day 2 shows why the details of day 1 matter. An unlinked order cost Sunil an extra step. Work recorded under the right estimate keeps the invoice honest. The foreman's check is real work that leaves no trace in the system, so it must be passed on in person.</p>`,
      checks: [
        { id: "q1", type: "mc", q: "The clutch kit arrives and Sunil receives the order (drafted from Purchase orders). Is it now reserved for Chaminda's job?",
          options: [
            { t: "Yes, receiving always reserves the part for the job.", ok: false, why: "Only for an order linked to the request, drafted with Order it…. This one wasn't, so the kit only went into stock." },
            { t: "No. It's in stock, and Sunil still has to tap Reserve from stock on the request.", ok: true, why: "Right. Receiving an unlinked order puts the part on the shelf, not on the job. Sunil reserves it by hand." },
            { t: "No. Kamal has to ask for it again.", ok: false, why: "Kamal's request is still there, waiting. The storekeeper reserves stock against it; the mechanic doesn't ask twice." }
          ] },
        { id: "q2", type: "mc", q: "Why does Kamal record the clutch work under the clutch estimate rather than anywhere on the job?",
          options: [
            { t: "So the work done matches the work the customer approved, and the invoice and the work agree.", ok: true, why: "Right. Each piece of work belongs to the estimate the customer said yes to. That keeps what was done and what is charged in step." },
            { t: "Because the mechanic sees the estimate's price.", ok: false, why: "Mechanics don't see prices: estimates and invoices are for the front office, finance and the customer. Kamal records work against an estimate without needing its price." },
            { t: "So the foreman can assign it.", ok: false, why: "The job is already assigned. Recording under the estimate is about matching work to what was approved." }
          ] },
        { id: "q3", type: "mc", q: "Nuwan has checked the truck. How does Kumari learn it's ready to hand back?",
          options: [
            { t: "Garage Desk records the foreman's check and moves the job to ready.", ok: false, why: "In the pilot, Garage Desk keeps no record that the foreman checked it, and the advisor is the one who marks the job ready." },
            { t: "Nuwan tells her in person.", ok: true, why: "Right. Work finished is one of the in-person hand-offs. Kumari then taps Work done — ready." },
            { t: "The customer gets an email and tells her.", ok: false, why: "The \"your car is ready\" email is sent by Kumari after she marks it ready, not before." }
          ] },
        { id: "q4", type: "mc", q: "Chaminda pays 20,000 in cash and 36,200 by card. How does Garage Desk record that?",
          options: [
            { t: "Two payments on the same invoice, after which it is settled and the job can be closed.", ok: true, why: "Right. One invoice can take several payments by different methods, and the job closes once the invoice is settled." },
            { t: "Kumari splits the invoice into a cash invoice and a card invoice.", ok: false, why: "Invoices aren't split or edited. The single invoice of 56,200 takes two payments." },
            { t: "Only the larger card payment is recorded; the cash goes into the cash-up.", ok: false, why: "Every payment is recorded on the invoice. The cash-up then counts the cash ones against the drawer." }
          ] }
      ]
    },
    {
      id: "s4",
      title: "Closing the day, paying the supplier, and the record",
      body: `
<p>The car has gone, but the relay isn't over. The money still has to be accounted for on both sides.</p>
<div class="tbl"><table>
  <thead><tr><th>#</th><th>Who</th><th>What happens</th></tr></thead>
  <tbody>
    <tr><td>13</td><td><b>Priya</b></td><td>At closing time she opens <b>Cash-up</b>. Garage Desk expects LKR 20,000 in the drawer, Chaminda's cash. His card payment is listed, but it isn't in the drawer. She counts four 5,000 notes; it matches, and she closes the day.</td></tr>
    <tr><td>14</td><td><b>Anoma</b> (finance, head office)</td><td>Sees Lanka Auto Parts' bill under <b>Supplier bills</b>, LKR 38,000 still to pay, and pays it by bank.</td></tr>
    <tr><td>15</td><td><b>The CEO</b></td><td>Finds the truck by its plate. The Navara's history shows one closed job. Next time Chaminda comes in, the advisor sees the clutch was replaced, at what mileage and when.</td></tr>
  </tbody>
</table></div>
<p>For the garage, the job brought in LKR 56,200 for a part that cost 38,000, plus about four and a half hours of Kamal's time in a real workshop. That is the labour-and-margin sum from Lesson 1, and the kind of figure the garage manager's weekly report adds up.</p>
<p>Two things from Lesson 1 come back here. The cash-up compares the counted cash with the cash <em>payments recorded</em>, so card payments are listed but not expected in the drawer. And a closed day is final: after Priya closes it, Colombo takes no more payments or refunds that day.</p>`,
      tryIt: {
        do: `<ol>
  <li><b>priya@nissan.example:</b> open <b>Cash-up</b> for today. Find your customer's LKR 5,000 among the day's cash. You can look without closing the day.</li>
  <li><b>anoma@nissan.example:</b> find your supplier bill under Supplier bills and pay it.<br><i>Check:</i> it goes to 0.00 still to pay.</li>
  <li><b>ceo@nissan.example:</b> search for your plate.<br><i>Check:</i> the car's history shows the closed job.</li>
</ol>`
      },
      read: [
        { label: "Priya closes the day", href: "../full-story.html#d2-cash" },
        { label: "Anoma pays the supplier", href: "../full-story.html#d2-supplier" },
        { label: "The record", href: "../full-story.html#d2-ceo" }
      ],
      hood: [
        { path: "backend/agent/services/accounts/cashup.py", note: "close_day is @requires(\"cashup:close\", …) with \"difference\" among its audit_fields: the gap between counted and expected cash is part of the permanent record. Closing a day twice raises a Conflict: \"… is already closed for <day>\"." },
        { path: "backend/agent/services/payables/bills.py", note: "Paying a supplier is @requires(\"payable:pay\", risk=\"irreversible\", …). Money leaving the company is one of the four kinds of action that can't be undone." }
      ],
      keyIdea: `<p>A job isn't finished when the car leaves. The day's cash is counted and closed, the supplier is paid, and everything the relay did stays on the car's record for the next visit.</p>`,
      checks: [
        { id: "q1", type: "mc", q: "At Priya's cash-up, how much cash does Garage Desk expect in the drawer from Chaminda?",
          options: [
            { t: "LKR 56,200, the whole invoice.", ok: false, why: "Only the cash payments go in the drawer. The 36,200 he paid by card is listed but not expected there." },
            { t: "LKR 20,000, his cash payment.", ok: true, why: "Right. The cash-up compares the counted cash with the cash payments recorded; card payments don't touch the drawer." },
            { t: "Nothing, because the invoice is settled.", ok: false, why: "Settled means paid. The cash part of that payment still has to be in the drawer at the end of the day." }
          ] },
        { id: "q2", type: "mc", q: "Sunil entered the supplier's bill against the order. How does Anoma find out there's something to pay?",
          options: [
            { t: "Sunil emails it to her.", ok: false, why: "Not needed. Once entered, the bill appears on her Supplier bills list as still to pay." },
            { t: "It waits on her Supplier bills, LKR 38,000 still to pay.", ok: true, why: "Right. The storekeeper-to-finance hand-off is on screen." },
            { t: "The supplier phones head office.", ok: false, why: "The bill came with the delivery and Sunil recorded it. Finance sees it in Garage Desk." }
          ] },
        { id: "q3", type: "mc", q: "Once Priya closes the day, a customer comes back for a cash refund at Colombo. What happens?",
          options: [
            { t: "It's refused until tomorrow: the day is closed, and closed days are final.", ok: true, why: "Right. A refund is money out of the garage that day, so it counts in that day's cash-up. Once that's closed, no more payments or refunds there until tomorrow." },
            { t: "Priya reopens the cash-up, adds the refund and closes it again.", ok: false, why: "A closed day is final. It can't be reopened." },
            { t: "It goes through and is added to tomorrow's cash-up automatically.", ok: false, why: "It's refused, not deferred. It can be made tomorrow, when the day is open." }
          ] },
        { id: "q4", type: "mc", q: "Why does the Navara's history matter after the job is closed?",
          options: [
            { t: "It lets the CEO edit the invoice later if needed.", ok: false, why: "Invoices are never edited. Corrections are new documents such as credit notes." },
            { t: "Next time the truck comes in, the advisor sees the clutch was replaced, at what mileage and when.", ok: true, why: "Right. Everything the relay did stays on the vehicle's record, which shapes the next visit." },
            { t: "It is deleted when the job closes, to protect the customer's privacy.", ok: false, why: "Nothing is deleted. The record is permanent." }
          ] }
      ]
    },
    {
      id: "s5",
      title: "Who tells whom",
      body: `
<p>Here is the whole relay as a list of hand-offs. Read the last column: it is the most important thing this lesson teaches.</p>
<div class="tbl"><table>
  <thead><tr><th>From</th><th>To</th><th>What passes</th><th>How they find out</th></tr></thead>
  <tbody>
    <tr><td>Advisor</td><td>Foreman</td><td>A checked-in job</td><td>Job board: Checked in, not assigned</td></tr>
    <tr><td>Foreman</td><td>Mechanic</td><td>An assigned job</td><td>Workshop tablet</td></tr>
    <tr><td>Mechanic</td><td>Advisor</td><td>Extra work to price</td><td><b>In person</b>: no notice on the advisor's home page</td></tr>
    <tr><td>Advisor</td><td>Garage manager</td><td>A discount over 10%</td><td><b>In person</b>: no request in the manager's inbox</td></tr>
    <tr><td>Advisor</td><td>Mechanic</td><td>The customer's yes</td><td>The estimate shows Approved</td></tr>
    <tr><td>Mechanic</td><td>Storekeeper</td><td>A part request</td><td>Part requests: Asked for; the home page counts it</td></tr>
    <tr><td>Storekeeper</td><td>Mechanic, advisor</td><td>Part on order, then reserved</td><td>With Order it…: Parts tab says On order. From Purchase orders: <b>in person</b>. Reserved: the Parts tab</td></tr>
    <tr><td>Mechanic</td><td>Foreman, advisor</td><td>Work finished</td><td><b>In person</b>; Work done on the job</td></tr>
    <tr><td>Advisor</td><td>Customer</td><td>Car ready</td><td>"Your car is ready" email</td></tr>
    <tr><td>Advisor</td><td>Garage manager</td><td>The day's money</td><td>Cash-up: takings shown before the count</td></tr>
    <tr><td>Storekeeper</td><td>Finance</td><td>A supplier's bill</td><td>Supplier bills: still to pay</td></tr>
  </tbody>
</table></div>
<div class="note why"><b>Why the in-person hand-offs matter</b>They are where a job most often stalls, because everybody believes someone else has it. Until Garage Desk shows them on screen, make them a habit: whoever passes the job on says so at once, face to face or by phone.</div>
<p><b>The agents in this story.</b> Every step above was done by a person, to show the whole relay. In your practice company, as you saw in Lessons 3–6, agents take some of this work and close some of the in-person gaps. For example, a Customer Comms agent asks the customer to approve a priced estimate and records a clear "YES". A Parts agent reserves a free part or drafts a linked order. Each agent still does only what it has been given, and asks a person for anything else. That is Lesson 11.</p>
<div class="note core"><b>Cradle Core or Garage Desk?</b>The in-person gaps are a good lesson in how a Cradle project should grow. Every hand-off above already produces a business event: that's <span class="kind inh">Inherited from Cradle</span>, because each step is a declared capability. What's missing is someone who reacts to the event. Cradle's instructions say how to fill that gap: a notification is <b>agent work</b>, a seat that subscribes to the event and acts, never a separate notification module (<code>docs/reference/EVENT-DRIVEN-WORK.md</code> §13). So closing the "work finished" gap in Garage Desk would mean adding or extending an agent seat: <span class="kind built">Built to Cradle's instructions</span>, not new plumbing.</div>`,
      read: [
        { label: "Architecture: Three ways a feature arrives", href: "../architecture.html#kinds" },
        { label: "Who tells whom", href: "../full-story.html#handoffs" },
        { label: "With the agents switched on (a preview of Lesson 11)", href: "../full-story.html#agents" },
        { label: "Limits of the pilot", href: "../full-story.html#limits" }
      ],
      hood: [
        { path: "backend/agent/events/emission.py", note: "Every @requires call emits an event automatically, published only after its transaction commits (\"Publish after commit, never before\"). The app doesn't turn these into notices for people today, which is why some hand-offs are in person. Agents can be woken by these business events: Lesson 11." }
      ],
      keyIdea: `<p>Four hand-offs rely on people in this pilot: extra work to price, a discount for the manager, work finished, and a part ordered from Purchase orders instead of with Order it…. Knowing which hand-offs the screens carry, and which they don't, is what lets you run the garage without dropping a job.</p>`,
      checks: [
        { id: "q1", type: "mc", q: "Which of these hand-offs happens in person in the pilot?",
          options: [
            { t: "Mechanic to storekeeper: a part request.", ok: false, why: "That one is on screen: it appears under Asked for on the storekeeper's Part requests, and his home page counts it." },
            { t: "Mechanic to advisor: extra work to price.", ok: true, why: "Right. The extra work is recorded on the job, but nothing on the advisor's home page points to it. The mechanic has to tell them." },
            { t: "Advisor to foreman: a checked-in job.", ok: false, why: "That one is on screen: the job board shows it under Checked in, not assigned." }
          ] },
        { id: "q2", type: "mc", q: "How does a storekeeper avoid the in-person hand-off for \"part on order\"?",
          options: [
            { t: "By ordering with Order it… on the part request, so the order is linked to it.", ok: true, why: "Right. The job's Parts tab then says On order, and receiving the order reserves the part for the job." },
            { t: "By emailing the mechanic a copy of the purchase order.", ok: false, why: "The purchase order goes to the supplier. Linking the order to the request is what makes the job show On order." },
            { t: "By reserving the part before ordering it.", ok: false, why: "You can't reserve what isn't in stock: that's exactly what \"not enough free stock\" means." }
          ] },
        { id: "q3", type: "mc", q: "How does the garage manager find out that an advisor wants a discount over 10%?",
          options: [
            { t: "A request appears in the manager's inbox.", ok: false, why: "Not for a person's refused action. In the pilot there's no request; the advisor has to ask." },
            { t: "The advisor tells them in person or by phone.", ok: true, why: "Right. It's one of the in-person hand-offs. The manager then opens the job and applies the discount." },
            { t: "The cash-up shows the refused discount.", ok: false, why: "The cash-up is about the day's money. A refused discount isn't money taken." }
          ] },
        { id: "q4", type: "mc", q: "With the agents switched on, what does an agent do when something isn't within what it has been given?",
          options: [
            { t: "Does it anyway, if the business needs it.", ok: false, why: "Never. An agent does only what it has been given." },
            { t: "Asks a person.", ok: true, why: "Right. Each agent does only what it has been given and asks a person for anything else. Lesson 11 shows how." },
            { t: "Drops the job silently.", ok: false, why: "It asks a person rather than dropping anything." }
          ] },
        { id: "qc1", type: "mc", q: "A developer wants the advisor told automatically when a mechanic finishes the work. Following Cradle's instructions, how should it be built?",
          options: [
            { t: "As agent work: a seat subscribes to the job's completion event and tells the advisor.", ok: true, why: "Right. The event already exists, inherited from Cradle. Cradle's rule is that notifications and other reactions are agent work, so the project adds or extends a seat rather than new plumbing." },
            { t: "As a new notification module that polls the jobs table.", ok: false, why: "Cradle rules this out: no separate notification module or plain job. Events and seats already cover it, and they come with authorization and audit." },
            { t: "By editing Cradle's event bus to email advisors.", ok: false, why: "A project never edits Cradle Core, and the bus knows nothing about advisors. The reaction belongs to the project, built from Cradle's pieces." }
          ] }
      ]
    }
  ]
});
