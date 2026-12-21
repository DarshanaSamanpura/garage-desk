/* Lesson 3: The front desk, as Kumari. Source: docs/manual/advisor.html (#start to #s-mechanic)
 * and the verified code paths named in each step's hood. */
COURSE_LESSON("l3", {
  steps: [
    {
      id: "s1",
      title: "Before you start: five ideas, and the advisor's job",
      body: `
<p>In this lesson you sit at the front desk as <b>Kumari</b>, the Service Advisor in Nissan's Colombo garage, and take a car from the first phone call to the moment it goes into the workshop. You'll do every step yourself in the practice copy.</p>
<p>First, five ideas you need for this lesson. Lesson 2 covers them properly.</p>
<div class="tbl"><table>
  <thead><tr><th>Idea</th><th>What it means on screen</th></tr></thead>
  <tbody>
    <tr><td><b>Company</b></td><td>Nissan or Mitsubishi. Companies are completely separate: nobody at Nissan can ever see anything of Mitsubishi's.</td></tr>
    <tr><td><b>Garage</b></td><td>One workshop of a company: Colombo or Jaffna. Garage staff see only their own garage's customers, cars and jobs.</td></tr>
    <tr><td><b>Position</b></td><td>A job on the chart, such as "Service Advisor — Colombo". You sign in as yourself and <em>act as</em> your position. The top bar always says which.</td></tr>
    <tr><td><b>What you may do</b></td><td>Each position comes with things it may do and fields it may not see. Garage Desk shows only the buttons your position can use. A missing button means your position doesn't include it.</td></tr>
    <tr><td><b>Permanent records</b></td><td>Some things, such as an issued invoice or a payment, can never be changed. Garage Desk warns you first. Mistakes are fixed with a new record.</td></tr>
  </tbody>
</table></div>
<p><b>The advisor's job.</b> Kumari is the customer's single point of contact, from the first call to collection. She books cars in, checks them in and writes the job card, promises a time, <b>prices the work and gets the customer's yes</b>, handles extra work, and hands the car back with the invoice and payment.</p>
<p><b>What she does not do:</b> repair cars (the mechanics, organised by the foreman), order parts (the storekeeper), give a discount above 10% (the garage manager), or refund, credit or write off money (only the CEO, as you saw in lesson 1).</p>
<div class="note why"><b>Why Kumari can't see some prices</b>Advisors see only the price the customer pays. Garage Desk hides cost prices, supplier terms and margins from them: those are the garage's most sensitive numbers, and an advisor's job doesn't need them. In the same way, mechanics never see customers' phone numbers or any prices at all.</div>`,
      tryIt: { as: "kumari@nissan.example", do: `<p>Sign in. Look at the top bar: it shows the company, <b>Acting as Service Advisor — Colombo</b>, a search box and the Inbox. Then look at the menu on the left: Workshop, Parts and Money, then Organisation, which holds only My agents, and You. Workshop, Parts and Money are <em>everything</em> an advisor may use in the garage. "Assistant" in the top bar is your own chat; "My agents" lists agents beneath your seat (an advisor has none). You will meet the garage's agents at work from the next steps, and Lesson 11 looks at them closely.</p>` },
      read: [
        { label: "Advisor: Five ideas to know first", href: "../advisor.html#ideas" },
        { label: "Advisor: The service advisor's job", href: "../advisor.html#role" },
        { label: "Advisor: Your screen", href: "../advisor.html#screen" }
      ],
      keyIdea: `<p>The screen is shaped by your position. If a button you expect isn't there, that isn't a bug: your position doesn't include that action. Kumari speaks for the workshop, but she never repairs, orders parts or gives money back.</p>`,
      checks: [
        { id: "q1", type: "mc", q: "Kumari opens a job and can't find a button to issue a credit note. What does that tell her?",
          options: [
            { t: "Her position doesn't include it. Credit notes are for the CEO only.", ok: true, why: "Right. Garage Desk shows only the buttons your position can use, and a credit note moves money out of the company, so only the CEO may issue one." },
            { t: "The screen hasn't finished loading.", ok: false, why: "A missing button is almost always about the position, not the page. Garage Desk hides what your position can't do." },
            { t: "The invoice must be closed first.", ok: false, why: "The state of the invoice doesn't matter here: an advisor never issues credit notes. That is the CEO's decision." }
          ] },
        { id: "q2", type: "mc", q: "A customer asks Kumari what the garage paid for a set of brake pads. What does she see?",
          options: [
            { t: "Only the price the customer pays. The cost price is hidden from advisors.", ok: true, why: "Right. Cost prices, supplier terms and margins are hidden from advisors, which ties back to lesson 1: a customer who learns the cost price will argue over the price." },
            { t: "The cost price, but she shouldn't say it out loud.", ok: false, why: "Garage Desk doesn't rely on discretion here: the field is hidden from her position altogether." },
            { t: "Both prices, because she issues the invoices.", ok: false, why: "Issuing invoices needs the selling price, not the cost price. Her job doesn't need the cost, so she doesn't see it." }
          ] },
        { id: "q3", type: "mc", q: "Kumari works in Colombo. Can she look up a customer of the Jaffna garage?",
          options: [
            { t: "No. Garage staff see only their own garage's customers, cars and jobs.", ok: true, why: "Right. A garage is a boundary inside the company. People who work across all garages, such as finance or the CEO, see more." },
            { t: "Yes, because it's the same company.", ok: false, why: "Same company, but a different garage. Garage staff see only their own garage." },
            { t: "Only by phone number, not by name.", ok: false, why: "The search box finds by name, phone or plate, but only within what her position may see: her own garage." }
          ] },
        { id: "q4", type: "mc", q: "Which of these is part of Kumari's job?",
          options: [
            { t: "Getting the customer's agreement to a price before the work is done.", ok: true, why: "Right. It is the most important rule in a garage, and it sits with the advisor." },
            { t: "Deciding which mechanic does which job.", ok: false, why: "At Nissan that is the foreman's call: he knows who is free and who is good at what. An advisor can assign, which matters at a garage with no foreman, but it isn't her core job." },
            { t: "Ordering missing parts from a supplier.", ok: false, why: "Ordering from suppliers is the storekeeper's work." }
          ] }
      ]
    },
    {
      id: "s2",
      title: "The life of a job, and of an estimate",
      body: `
<p>Every car that comes in becomes a <b>job</b>: everything done to one car on one visit. A job always moves through the same four stages, and the stage appears as a coloured label everywhere the job does.</p>
<div class="tbl"><table>
  <thead><tr><th>Stage</th><th>Meaning</th></tr></thead>
  <tbody>
    <tr><td><b>Checked in</b></td><td>The car is here. The advisor has opened the job; it waits for a mechanic.</td></tr>
    <tr><td><b>In the workshop</b></td><td>A mechanic is assigned and records the work as they go.</td></tr>
    <tr><td><b>Ready for collection</b></td><td>Work done. The advisor invoices it and tells the customer.</td></tr>
    <tr><td><b>Closed</b></td><td>Car collected, invoice settled. Nothing more changes.</td></tr>
  </tbody>
</table></div>
<p>Alongside the job, each piece of work has an <b>estimate</b>: a description and a price the customer must agree to. Usually there is one estimate for the work the car was booked for, and a further one for each extra thing the mechanic finds. An estimate has its own four states:</p>
<div class="tbl"><table>
  <thead><tr><th>Estimate</th><th>Meaning</th></tr></thead>
  <tbody>
    <tr><td><b>Not priced yet</b></td><td>A mechanic found work; the advisor still has to price it.</td></tr>
    <tr><td><b>Waiting on the customer's yes</b></td><td>Priced. The advisor asks the customer.</td></tr>
    <tr><td><b>Approved</b></td><td>The customer said yes. It can be done, and will be invoiced.</td></tr>
    <tr><td><b>Declined</b></td><td>The customer said no. It isn't done and isn't invoiced.</td></tr>
  </tbody>
</table></div>
<p>Keep these two ladders in your head. Most of what Garage Desk refuses comes down to "this needs the job, or the estimate, at a different stage".</p>`,
      read: [
        { label: "Advisor: The life of a job", href: "../advisor.html#life" }
      ],
      hood: [
        { path: "backend/agent/migrations/project/0001_workshop.sql", note: "The labels are status columns. A job is open (Checked in), in_progress (In the workshop), completed (Ready for collection) or closed. An estimate's kind is initial (as booked) or supplementary (extra work found). Its status is draft (Not priced yet), awaiting_customer, approved or declined." },
        { path: "backend/agent/services/workshop/estimates.py", note: "_insert: an estimate created with an amount starts as awaiting_customer; one without (extra work a mechanic reports) starts as draft. price_estimate moves draft to awaiting_customer." }
      ],
      keyIdea: `<p>A job has a stage and each estimate has a state, and they move separately. A job can be in the workshop while one of its estimates still waits for the customer.</p>`,
      checks: [
        { id: "q1", type: "mc", q: "A mechanic has been assigned and is recording work. Which stage is the job in?",
          options: [
            { t: "In the workshop", ok: true, why: "Right. Assigning a mechanic moves the job from Checked in to In the workshop." },
            { t: "Checked in", ok: false, why: "Checked in means the car is here and waiting for a mechanic. Once one is assigned, it's in the workshop." },
            { t: "Ready for collection", ok: false, why: "Ready for collection comes after the work is done." }
          ] },
        { id: "q2", type: "mc", q: "Kamal reports worn brake discs. What state is that new estimate in?",
          options: [
            { t: "Not priced yet", ok: true, why: "Right. A mechanic can describe the problem but never sets a price. The advisor prices it." },
            { t: "Waiting on the customer's yes", ok: false, why: "Not yet: the customer can only agree to a price, and nobody has priced it." },
            { t: "Approved, because the mechanic found it", ok: false, why: "Finding work never approves it. Only the customer's yes does." }
          ] },
        { id: "q3", type: "mc", q: "The customer declines a piece of extra work. What happens to it?",
          options: [
            { t: "It isn't done and isn't invoiced, but it stays on the job as declined.", ok: true, why: "Right. Declined work stays on record, so there's always an answer to “did we offer that?”." },
            { t: "It is deleted from the job.", ok: false, why: "Nothing that matters is deleted. The estimate stays, marked Declined." },
            { t: "It's done anyway, but at no charge.", ok: false, why: "Declined means not done. Doing work the customer refused breaks the garage's most important rule." }
          ] },
        { id: "q4", type: "mc", q: "When is a job Closed?",
          options: [
            { t: "When the car has been collected and the invoice is settled.", ok: true, why: "Right. Closed is the end: nothing more changes." },
            { t: "As soon as the mechanic finishes the work.", ok: false, why: "That makes it Ready for collection. It still needs the invoice and the payment." },
            { t: "When the invoice is issued.", ok: false, why: "An issued invoice still has to be paid (settled) before the job can close." }
          ] }
      ]
    },
    {
      id: "s3",
      title: "Customer, vehicle and booking",
      body: `
<p>The manual follows one example. <b>Ruwan Fernando</b> phones the Colombo garage. His Nissan X-Trail, plate <b>CBH-7712</b>, is due its 40,000 km service, and the brakes squeal. He has never been here before.</p>
<p><b>1. Find or add the customer.</b> Always <b>search first</b>. The customer may already be on file, and a second record for the same person splits their history in two. Search finds by name, phone or plate. If there's no match, press <b>New customer</b>. Only the name is required, but take the phone (that's how you text them) and the email (where "your car is ready" and invoices go). A customer belongs to your garage.</p>
<p><b>2. Add the vehicle and its next service.</b> A customer can own several vehicles, each with its own history. Press <b>Add a vehicle</b> (plate, make, model), open it, and press <b>Next service…</b> to record the mileage now and when the next service is due, by date or by mileage.</p>
<div class="note why"><b>Why record the next service</b>Servicing is the garage's regular, predictable work (lesson 1). Knowing when each car is due is how the garage invites customers back, and reminders are based on that date.</div>
<p><b>3. Book it in.</b> On the vehicle's page, press <b>Book</b>, choose when, and write what the customer said <em>in their own words</em>. In Garage Desk this is the <b>complaint</b>: what the customer says is wrong, not a complaint about the garage. A booking is a promise that the garage expects them.</p>
<p>Every time you enter is Colombo time, and every "today" is the date in Colombo.</p>`,
      tryIt: { as: "kumari@nissan.example", do: `<p>1. From the top bar, find Ruwan Fernando three ways: by name, by phone (0771234567) and by plate (CBH). All three find the same person.</p>
<p>2. Now make your own customer, safe to repeat: a made-up name, a phone number, and a car with a plate nobody else has used (for example TST- plus four random digits). Record its mileage and next service.</p>
<p>3. Book it for a day next week, with a complaint in the customer's words. Open <b>Bookings</b> and change the date at the top right to find it.</p>` },
      read: [
        { label: "Advisor: 1. Find or add the customer", href: "../advisor.html#s-customer" },
        { label: "Advisor: 2. Add the vehicle and its next service", href: "../advisor.html#s-vehicle" },
        { label: "Advisor: 3. Book it in", href: "../advisor.html#s-book" }
      ],
      hood: [
        { path: "backend/agent/services/workshop/customers.py", note: "find_customers, create_customer, add_vehicle and record_service_due. Each is a service function with @requires(\"customer:create\", …) and similar. The screen is a thin layer over these; the permission check happens here, not in the page." },
        { path: "backend/agent/services/workshop/jobs.py", note: "create_booking (booking:create) and list_bookings, which takes a day. A booking's status is booked, checked_in or cancelled." }
      ],
      keyIdea: `<p>Search before you create. One person must be one record, or their history splits. The booking captures the customer's own words, because the workshop needs to know what <em>they</em> noticed.</p>`,
      checks: [
        { id: "q1", type: "mc", q: "A customer phones. Before pressing New customer, what should Kumari do?",
          options: [
            { t: "Search by name, phone or plate, in case they're already on file.", ok: true, why: "Right. A duplicate record splits the customer's history in two, so search first, always." },
            { t: "Nothing. Creating a fresh record each visit keeps things simple.", ok: false, why: "That's exactly how history gets split. One customer should be one record with all their cars and visits." },
            { t: "Ask the CEO to check whether they exist.", ok: false, why: "Searching is the advisor's own job, from the top bar on any screen." }
          ] },
        { id: "q2", type: "mc", q: "Why record a car's next service due?",
          options: [
            { t: "It's how the garage invites customers back: reminders are based on it.", ok: true, why: "Right. Servicing is predictable work, and knowing when each car is due keeps it coming." },
            { t: "It's required before the car can be booked.", ok: false, why: "It isn't a gate on booking. It's for bringing the customer back later." },
            { t: "It sets the price of the next service.", ok: false, why: "Prices come from estimates, which are agreed per visit." }
          ] },
        { id: "q3", type: "mc", q: "On a booking, the “complaint” is…",
          options: [
            { t: "What the customer says is wrong with the car, in their own words.", ok: true, why: "Right. For example “squeal when braking”. It isn't a complaint about the garage." },
            { t: "A complaint the customer made about the garage's service.", ok: false, why: "A common confusion. In a garage, the complaint is the symptom the customer reports." },
            { t: "The mechanic's diagnosis.", ok: false, why: "The mechanic finds the cause later. The complaint is the customer's description." }
          ] },
        { id: "q4", type: "mc", q: "Only one field is required for a new customer. Which?",
          options: [
            { t: "The name", ok: true, why: "Right. Still take the phone (for texts) and the email (for the ready message and invoices) whenever you can." },
            { t: "The phone number", ok: false, why: "Very useful, but not required. Only the name is." },
            { t: "The email address", ok: false, why: "Useful for the ready message and invoices, but not required." }
          ] }
      ]
    },
    {
      id: "s4",
      title: "Check-in, the job card and the promise",
      body: `
<p><b>4. Check-in.</b> On the day, the booking appears on Kumari's home page under <b>Arriving today</b> and on the <b>Bookings</b> page. When the car arrives, she presses <b>Check in</b>. Garage Desk opens a <b>job</b> and takes her to its job card, the booking leaves the list, and she is recorded as the job's advisor.</p>
<p>A customer who turns up with no booking is a <b>walk-in</b>. Open the vehicle and press <b>Check in</b> on its page. You can enter the complaint, the mileage on the dashboard and, if you know it, the promised time.</p>
<p><b>5. The job card.</b> This is the workshop's instructions. Write it so a mechanic who has never met the customer knows exactly what to do, <em>and what they must not do without asking</em>. Ruwan's card says: the service, plus "inspect the brakes and <b>report before doing any brake work</b>". That last line matters later.</p>
<p><b>The promise.</b> Press <b>Promise a time</b> and enter when you told the customer the car would be ready.</p>
<div class="note why"><b>Why the promise matters</b>A garage's reputation rests on keeping promised times. Once a job passes its promise without being finished, the job board marks it late in red, so nobody has to remember. You can change the promise while the job is open, and you tell the customer when you do.</div>
<div class="note core"><b>Cradle Core or Garage Desk?</b>Pressing <b>Check in</b> crosses both layers. The job, the job card and the promise are <span class="kind own">Garage Desk's own</span>: <code>check_in</code> in <code>backend/agent/services/workshop/jobs.py</code>, and the tables in Garage Desk's own migrations. The Job board and Job card screens are <span class="kind built">Built to Cradle's instructions</span>: Cradle ships no garage screens, only building blocks such as <code>RequireCapability</code>. What happens around the call is <span class="kind inh">Inherited from Cradle</span>. Because <code>check_in</code> is declared <code>@requires("job:check_in")</code>, Cradle checks Kumari's permission, records it in the audit log, and publishes the business event <code>job.check_in.succeeded</code>. Garage Desk never wrote that event; it gets one for every capability it declares. In lesson 11 you'll see the Intake agent wake on exactly this event.</div>`,
      tryIt: { as: "kumari@nissan.example", do: `<p>Your booking is for next week, so treat your car as a <b>walk-in</b> today. Open the vehicle and press <b>Check in</b>, entering the complaint and a mileage.</p><p><b>Your garage's agent.</b> Checking in wakes <b>Intake</b>, the agent that drafts job cards. Within a minute, refresh the job: its job card now holds a draft, written from the complaint and the car's history, and <b>Planned labour</b> lists the operations it expects, from the garage's standard labour list, marked <em>planned by Intake</em>. Read both like a colleague's draft; <b>Change the planned labour</b> if you would plan it differently. Then <b>Write the job card</b>: keep what is right, and add one thing the mechanic must report before doing. What you save replaces the draft: the job card is yours, not the agent's. (If no draft has appeared, write it yourself; agents can be busy.)</p><p>Finally, <b>Promise a time</b> later today, and open the <b>Job board</b>: your job is in the Checked in column.</p>` },
      read: [
        { label: "Architecture: Three ways a feature arrives", href: "../architecture.html#kinds" },
        { label: "Advisor: 4. The day: arrivals and check-in", href: "../advisor.html#s-checkin" },
        { label: "Advisor: 5. Write the job card and promise a time", href: "../advisor.html#s-card" }
      ],
      hood: [
        { path: "backend/agent/services/workshop/jobs.py", note: "check_in: from a booking or as a walk-in. Whoever checks the car in becomes the job's advisor (advisor_id = principal.id), and a mileage entered here updates the vehicle's mileage, only upwards (GREATEST). draft_job_card (job:draft) and promise_job (job:promise) follow; a promise can be set while the job is open or in progress." }
      ],
      keyIdea: `<p>The job card is the advisor's voice in the workshop. It says what to do and what to ask about first. That's how Kumari stays the customer's one point of contact even when she isn't in the room.</p>`,
      checks: [
        { id: "q1", type: "mc", q: "A customer arrives with no booking. How does Kumari open a job?",
          options: [
            { t: "Find the vehicle, open it, and press Check in on the vehicle's page.", ok: true, why: "Right. That's a walk-in: same job, no booking." },
            { t: "Make a booking for right now, then check that in.", ok: false, why: "Not needed: the vehicle page has its own Check in for walk-ins." },
            { t: "She can't. Walk-ins must come back with a booking.", ok: false, why: "Walk-ins are normal. Lesson 9's full story starts with one." }
          ] },
        { id: "q2", type: "mc", q: "Why did Ruwan's job card say “report before doing any brake work”?",
          options: [
            { t: "So the mechanic tells the advisor what he finds and the customer agrees to a price before any brake work.", ok: true, why: "Right. That line sets up the extra-work flow: find it, report it, price it, ask, and only then do it." },
            { t: "Because mechanics aren't allowed to touch brakes.", ok: false, why: "They do brake work all the time, once the customer has agreed to it." },
            { t: "So the foreman can do the brakes himself.", ok: false, why: "It isn't about who does the work. It's about getting the customer's yes before doing it." }
          ] },
        { id: "q3", type: "mc", q: "A job passes its promised time and isn't finished. What does Garage Desk do?",
          options: [
            { t: "The job board marks it late, in red.", ok: true, why: "Right. Nobody has to remember. The board shows it." },
            { t: "It moves the promise forward automatically.", ok: false, why: "Only a person changes a promise, and they tell the customer when they do." },
            { t: "It closes the job.", ok: false, why: "Closing needs a settled invoice. Being late changes only how the job is shown." }
          ] },
        { id: "q4", type: "mc", q: "Who becomes the job's advisor?",
          options: [
            { t: "Whoever checks the car in.", ok: true, why: "Right. The check-in records them as the job's advisor." },
            { t: "Whoever made the booking.", ok: false, why: "The booking may have been taken by someone else. The advisor is whoever checks the car in." },
            { t: "The garage manager, always.", ok: false, why: "The garage manager runs the garage. The job's advisor is the person who checked it in." }
          ] },
        { id: "qc1", type: "mc", q: "When Kumari checks a car in, the event job.check_in.succeeded is published. Who wrote the code that publishes it?",
          options: [
            { t: "Cradle Core: every capability declared with @requires gets its succeeded and failed events.", ok: true, why: "Right. Garage Desk only declared the capability job:check_in on its own service. The event, the permission check and the audit entry come from Cradle." },
            { t: "Garage Desk, in the Job board screen.", ok: false, why: "Screens never publish business events. The event comes from the service call, through Cradle's authorization layer." },
            { t: "The Intake agent, when it notices the new job.", ok: false, why: "It's the other way round: the event exists first, and the Intake agent subscribes to it to wake up." }
          ] }
      ]
    },
    {
      id: "s5",
      title: "The estimate and the customer's yes",
      body: `
<p>This is the heart of the garage, from lesson 1: <b>the customer pays only for work they agreed to, at a price they were told first.</b> In Garage Desk, that agreement is an <b>estimate</b>.</p>
<ol>
  <li>Press <b>Add an estimate</b> and describe the work. Tick the <b>labour</b> from the garage's standard list (the job's planned labour is already ticked): each operation has standard hours, charged at the garage's hourly rate. Then enter <b>parts and other</b> in rupees. The dialog shows the total; once added, it <b>waits on the customer's yes</b>.</li>
  <li>Tell the customer the price, at the counter or by phone.</li>
  <li>When they agree, press <b>Customer said yes</b>. If they refuse, <b>Customer said no</b>.</li>
</ol>
<p>The approved estimate shows the date, the time and <b>how the yes was given</b>: "advisor" when Kumari recorded it after speaking to the customer, or a text reply. Remember the lesson 1 question: "Go ahead and fix the brakes" on the phone was missing two things, <b>a price</b> and <b>a recorded source</b>. An estimate gives you both.</p>
<p><b>Labour is priced from a list, not made up.</b> Lesson 1's labour rule (a usual time per job, at the garage's hourly rate) is the <b>Labour list</b> under Workshop: the company's operations and standard hours, kept by the Service Manager, with each garage's rate. The estimate keeps each labour line as it was priced, so changing the list later never changes a price the customer was given.</p>
<p><b>Discounts.</b> An advisor may give up to <b>10%</b>. More is the garage manager's decision.</p>
<p><b>The money panel.</b> On the right of the job, <b>Money on this job</b> adds up approved work, work waiting on the customer, and declined work. Its last line, <b>Invoice if approved</b>, answers the customer's favourite question: "so what will it cost in total?"</p>
<div class="note why"><b>A yes by text has to be a clear yes</b>When a customer replies to a text, Garage Desk records a yes from SMS only if the reply was read as a clear yes. "ok I guess, how long?" is not a yes: phone them, confirm, and record it yourself as the advisor.</div>`,
      tryIt: { as: "kumari@nissan.example", do: `<p>On your test job, <b>Add an estimate</b> for the work: keep the labour Intake planned (or tick it yourself from the list), and enter parts and other. Check the total, add it, and see the labour lines on the estimate. Watch the money panel.</p>
<p>Now try a <b>15% discount</b>. It's refused with <em>"Not permitted: this needs estimate:apply_large_discount."</em>, which is the permission only garage managers hold. Try <b>10%</b>: it's applied, and the estimate shows the price after the discount with the original beside it.</p>
<p>Finally, press <b>Customer said yes</b> and look at what was recorded with it.</p><p><b>Your garage's agent.</b> Pricing an estimate wakes <b>Customer Comms</b>, which asks the customer to approve it by text. A text to a customer needs a person's yes, so its request waits in the Service Manager's inbox (sign in as <code>dilani@nissan.example</code> and open <b>Inbox</b> to see it). If you recorded the yes before it acted, it finds nothing left to ask and stays quiet.</p>` },
      read: [
        { label: "Advisor: 6. Estimate the work and get the customer's yes", href: "../advisor.html#s-estimate" },
        { label: "Advisor: Rules Garage Desk enforces", href: "../advisor.html#rules" }
      ],
      hood: [
        { path: "backend/agent/services/workshop/estimates.py", note: "record_customer_decision takes approved and a source, which must be \"sms\" or \"advisor\"; it is stored as approval_source with decided_at. Only an estimate awaiting the customer can be decided, and an unpriced one is refused: \"price the estimate before the customer decides on it\". For source \"sms\", _require_sms_reply insists on an inbound reply to this estimate that the classifier read the same way." },
        { path: "backend/agent/reply_classifier.py", note: "The SMS reader: reply text in, yes / no / unclear out, from a language model rather than keywords (the project's multilingual rule). Tests install a fake." },
        { path: "backend/agent/services/workshop/estimates.py", note: "apply_discount (estimate:apply_discount) refuses above 10%; apply_large_discount is a separate capability held by garage managers. Two capabilities, not one capability with an if-statement, so the limit lives in who holds which permission." }
      ],
      keyIdea: `<p>A yes is only a yes when it is to a <b>price</b> and is <b>recorded with its source</b>. Garage Desk stores both, so "who said we could do this?" always has an answer.</p>`,
      checks: [
        { id: "q1", type: "mc", q: "A customer says on the phone “go ahead and fix the brakes”. What must exist before Kumari records a yes?",
          options: [
            { t: "A priced estimate for the brake work. Then she records the yes as the advisor.", ok: true, why: "Right. A yes is to a price, and Garage Desk refuses to record a decision on an unpriced estimate. Recording it herself stores the source as “advisor”." },
            { t: "Nothing: a verbal go-ahead is enough to record.", ok: false, why: "This was lesson 1's trap. Without a price there is nothing to agree to, and Garage Desk refuses: “price the estimate before the customer decides on it”." },
            { t: "A text message from the customer.", ok: false, why: "A phone yes is fine. The advisor records it as “advisor”. A text is just one of the ways to agree." }
          ] },
        { id: "q2", type: "mc", q: "The customer replies to a text: “ok I guess, how long?”. What should Kumari do?",
          options: [
            { t: "Phone them, confirm, and record the yes herself as the advisor.", ok: true, why: "Right. A vague reply isn't a yes. Garage Desk only accepts an SMS yes that was read as a clear yes." },
            { t: "Record it as a yes from SMS. They said ok.", ok: false, why: "“ok I guess, how long?” is unclear, and Garage Desk refuses an SMS decision unless the reply was read as a clear yes." },
            { t: "Record it as a no.", ok: false, why: "It isn't a no either. Ask, then record what they actually say." }
          ] },
        { id: "q3", type: "mc", q: "Kumari wants to give a 15% discount. What happens?",
          options: [
            { t: "Refused: above 10% needs the garage manager's permission.", ok: true, why: "Right. The refusal names the permission, estimate:apply_large_discount, which garage managers hold. Lesson 7 is the manager's side." },
            { t: "It's applied, but flagged for the manager to review.", ok: false, why: "Garage Desk doesn't half-do things: above 10% is refused outright for an advisor." },
            { t: "It's applied as 10%, the most she's allowed.", ok: false, why: "Garage Desk never quietly changes what you asked for. It refuses and says why." }
          ] },
        { id: "q4", type: "mc", q: "The customer asks “so what will it cost in total?”. Where does Kumari look?",
          options: [
            { t: "The money panel's last line, Invoice if approved.", ok: true, why: "Right. It's what the invoice will come to if everything still waiting is approved." },
            { t: "The invoice.", ok: false, why: "There's no invoice yet: it's issued only when the car is ready for collection." },
            { t: "She adds up the estimates by hand.", ok: false, why: "No need. The money panel does it, separating approved, waiting and declined work." }
          ] },
        { id: "q5", type: "mc", q: "Once an estimate is approved, what does it show besides the price?",
          options: [
            { t: "When it was decided and how: from the advisor or from a text reply.", ok: true, why: "Right. The source is stored with the decision. That's the answer to “who said we could do this?”." },
            { t: "Nothing more. Approved is approved.", ok: false, why: "The date, time and source are recorded too, which is the whole point of the trust rule." },
            { t: "The mechanic's name.", ok: false, why: "The mechanic does the work. The estimate records the customer's decision and how it came." }
          ] }
      ]
    },
    {
      id: "s6",
      title: "Into the workshop, and trying to skip the yes",
      body: `
<p><b>7. Hand it to the workshop.</b> At Nissan the foreman normally assigns jobs, because he knows who is free and who is good at what. An advisor can assign too, which matters at a garage with no foreman, such as Mitsubishi's. Press <b>Assign a mechanic</b>, enter the name, and the job moves to <b>In the workshop</b>.</p>
<p>The <b>Job board</b> shows every job that isn't closed, in three columns by stage. You can filter it by mechanic or advisor, or switch to <b>List</b> to compare promised times.</p>
<p><b>8. What the mechanic sees.</b> Kamal works from the <b>workshop tablet</b>: big buttons, and the same job card with <b>no prices anywhere</b> and no money panel. He records each piece of work as he does it. Inspecting Ruwan's brakes, he finds worn pads and scored discs. The card said to report first, so he presses <b>Report extra work</b>.</p>
<div class="note stop"><b>The garage's most important rule, enforced</b>Extra work is never done on the mechanic's say-so. Garage Desk won't let anyone record work under extra work until the customer has approved it. In the screens, the unapproved extra work is simply not offered: Kamal's <b>Under</b> list shows only approved extra work, and <b>Customer said yes</b> appears only on a priced estimate. If anything reached the server anyway, it would refuse.</div>
<p>Lesson 6 picks up from here: Kumari prices the extra work, asks Ruwan, and finishes the job.</p>`,
      tryIt: { as: "kumari@nissan.example", do: `<p>1. As Kumari, <b>Assign a mechanic</b> on your test job: Kamal. It moves to In the workshop.</p>
<p>2. Sign in as <b>kamal@nissan.example</b>. Open your job: no prices anywhere. Press <b>Report extra work</b> and describe something you "found".</p>
<p>3. <b>Try to skip the yes.</b> Still as Kamal, open <b>Record work</b> and look at <b>Under</b>: your new extra work isn't offered, because nobody has priced it and nobody has agreed. Sign back in as Kumari: on the new estimate there's <b>Price it</b>, but no <b>Customer said yes</b> until it has a price. Leave it there for lesson 6.</p>` },
      read: [
        { label: "Advisor: 7. Hand it to the workshop", href: "../advisor.html#s-assign" },
        { label: "Advisor: 8. What the mechanic sees", href: "../advisor.html#s-mechanic" }
      ],
      hood: [
        { path: "backend/agent/services/workshop/jobs.py", note: "assign_job sets status in_progress. record_work refuses unless the job is in progress (\"job is open — work is recorded while it is in progress\"). For work under an estimate, _require_approved refuses a supplementary estimate that isn't approved: \"the customer has not approved this extra work yet — it cannot start until they do\". The screen hides the option, and the service refuses anyway. Never rely on the UI alone." },
        { path: "backend/agent/services/workshop/estimates.py", note: "raise_supplementary (estimate:create_supplementary) is what Report extra work calls: a description, no amount, so it starts as draft. Note what the code enforces: the approval gate is on recording work under extra work. Assigning a job isn't blocked by the booked (initial) estimate still waiting. Getting that first yes before handing over is the advisor's discipline, as in steps 5 to 7." }
      ],
      keyIdea: `<p>Two layers protect the customer's yes: the screen doesn't offer what you can't do, and the service layer refuses it anyway. For developers, that's the pattern everywhere in Garage Desk. The rule lives in the service, and the UI only reflects it.</p>`,
      checks: [
        { id: "q1", type: "mc", q: "Kamal reports extra work and wants to start on it straight away. What happens?",
          options: [
            { t: "He can't record work under it until it has been priced and the customer has approved it.", ok: true, why: "Right. The screen doesn't offer it under Under, and the service refuses: “the customer has not approved this extra work yet — it cannot start until they do”." },
            { t: "He can, as long as the foreman agrees.", ok: false, why: "The foreman runs the floor, but only the customer can approve extra work." },
            { t: "He can, and Kumari prices it afterwards.", ok: false, why: "That's “do first, ask later”, exactly what loses a garage its customers. The price and the yes come first." }
          ] },
        { id: "q2", type: "mc", q: "What does Kamal see on the job card that Kumari also sees?",
          options: [
            { t: "The work to do and the estimates' descriptions, but no prices and no money panel.", ok: true, why: "Right. A mechanic needs to know what to do, not what it costs. Prices are hidden from mechanics entirely." },
            { t: "Everything, including prices, since it's the same job.", ok: false, why: "Same job, different position. Mechanics never see prices or customers' phone numbers." },
            { t: "Only the customer's phone number, so he can ask them directly.", ok: false, why: "The reverse: mechanics don't see phone numbers. The advisor speaks to the customer." }
          ] },
        { id: "q3", type: "mc", q: "At Nissan, who normally assigns a job to a mechanic?",
          options: [
            { t: "The foreman. An advisor can too, which matters at a garage with no foreman.", ok: true, why: "Right. The foreman knows who is free and who is good at what. Mitsubishi has no foreman, so its advisor assigns." },
            { t: "The mechanic picks it from the board.", ok: false, why: "Mechanics find their assigned jobs. They don't assign themselves." },
            { t: "The garage manager, always.", ok: false, why: "The manager runs the garage. Assigning day-to-day work is the foreman's (or advisor's) job." }
          ] },
        { id: "q4", type: "mc", q: "A developer removes the hidden “Under” filter from the tablet screen by mistake. Can a mechanic now record work under unapproved extra work?",
          options: [
            { t: "No. The service layer still refuses it.", ok: true, why: "Right. The rule lives in record_work's approval check, not in the page. The UI only stops people trying." },
            { t: "Yes. The screen was the only protection.", ok: false, why: "The screen is a convenience. The service layer enforces the rule for every caller, screens and agents alike." },
            { t: "Only if the mechanic is also a foreman.", ok: false, why: "No position can record work under unapproved extra work. The gate is the customer's yes, not who you are." }
          ] }
      ]
    }
  ]
});
