/* Lesson 4: The workshop, as Nuwan and Kamal. Facts from docs/manual/foreman.html and
 * docs/manual/mechanic.html; code pointers verified against backend/agent. */
COURSE_LESSON("l4", {
  steps: [
    {
      id: "s1",
      title: "The workshop, and what it does not see",
      body: `
<p>In Lesson 3 the car was booked, checked in and estimated, and the customer said yes. Now it crosses from the front office into the <b>workshop</b>. Two people there matter for this lesson:</p>
<div class="tbl"><table>
  <thead><tr><th>Who</th><th>Position</th><th>Their job</th></tr></thead>
  <tbody>
    <tr><td><b>Nuwan</b></td><td>Foreman, Colombo</td><td>Runs the floor. Decides which mechanic works on which car and in what order, watches the promised times, and checks the work before the car goes back. Usually the most experienced mechanic, so he can work a job himself too.</td></tr>
    <tr><td><b>Kamal</b></td><td>Mechanic, Colombo</td><td>Does the work on the job card and <em>nothing beyond it without approval</em>. Finds the cause of what the customer complained about, records what he did, asks the stores for parts, reports extra work, and clocks his time.</td></tr>
  </tbody>
</table></div>
<p>The workshop sees the job, the car and the work to do. Garage Desk <b>hides</b> two things from both of them:</p>
<ul>
  <li><b>Every price and total:</b> estimate amounts, discounts, invoices, payments, and both the cost and the selling price of every part.</li>
  <li><b>The customer's phone number, email and address.</b> The customer's <em>name</em> is shown, so they know whose car it is.</li>
</ul>
<p>These fields are not greyed out. They are <b>absent</b> from every screen.</p>
<div class="note why"><b>Why hide them?</b>It is not a matter of trust. A mechanic's work doesn't need prices, and a mechanic who quotes a price to a customer in the yard can contradict what the advisor agreed. Remember Lesson 1: the advisor is the customer's one voice. Hiding contact details and prices keeps it that way.</div>`,
      read: [
        { label: "Mechanic: The mechanic's job", href: "../mechanic.html#role" },
        { label: "Mechanic: What a mechanic does not see", href: "../mechanic.html#hidden" },
        { label: "Foreman: The foreman's job", href: "../foreman.html#role" }
      ],
      hood: [
        { path: "backend/agent/garage_groups.py", note: "The mechanics and foremen groups each carry a hidden map: estimate hides amount and discount_pct, and stock hides cost_price and sell_price. These are column restrictions, so the hidden fields are removed from the data before it leaves the server, not just hidden by the screen." },
        { path: "backend/agent/services/workshop/_scope.py", note: "shaped() returns rows \"minus the columns the caller may not see\". Every workshop read passes through it, which is why a hidden field is absent rather than greyed out." }
      ],
      keyIdea: `<p>The workshop sees the work, never the money or the customer's contact details. Hiding is done on the server, per group, so there is no screen where a price could leak to a mechanic.</p>`,
      checks: [
        { id: "q1", type: "mc", q: "Which of these can Kamal the mechanic see on a job?",
          options: [
            { t: "The customer's name, the car and what the customer said", ok: true, why: "Right. He needs to know whose car it is and what the complaint is. That's all the customer information the workshop gets." },
            { t: "The estimate's price, so he knows how much time to spend", ok: false, why: "Estimate amounts and discounts are hidden from mechanics and foremen. The time a job should take comes from the job card, not from the price." },
            { t: "The customer's phone number, in case he has a question", ok: false, why: "Phone, email and address are hidden. Questions for the customer go through the advisor, who is the customer's one point of contact." },
            { t: "The cost price of the parts he asks for", ok: false, why: "Both the cost and the selling price of every part are hidden from the workshop. The storekeeper sees cost, because ordering is about cost." }
          ] },
        { id: "q2", type: "mc", q: "Why does Garage Desk hide prices from mechanics?",
          options: [
            { t: "Mechanics aren't trusted with money.", ok: false, why: "The manual says plainly that it isn't a matter of trust." },
            { t: "A mechanic quoting a price in the yard could contradict what the advisor agreed with the customer.", ok: true, why: "Right. Only the advisor speaks to the customer about work and money, and a mechanic's work doesn't need prices." },
            { t: "To make the tablet screen simpler.", ok: false, why: "The tablet is simple, but that isn't the reason. The fields are removed for the mechanics' group everywhere, on every screen." }
          ] },
        { id: "q3", type: "mc", q: "On a mechanic's screen, a hidden field such as an estimate's amount appears…",
          options: [
            { t: "greyed out, so they know it exists.", ok: false, why: "It isn't greyed out. The server leaves the field out of the data altogether." },
            { t: "as \"***\".", ok: false, why: "There's no mask. The field simply isn't sent to that person." },
            { t: "nowhere: it is absent from every screen.", ok: true, why: "Right. Hidden columns are removed on the server for that group, so no screen can show them." }
          ] },
        { id: "q4", type: "mc", q: "Which of these is the foreman's job and not the mechanic's?",
          options: [
            { t: "Recording work done on a job", ok: false, why: "Both can do this. A foreman can work a job too: record work, ask for parts, report extra work and clock time." },
            { t: "Deciding which mechanic works on which car, and watching the promised times", ok: true, why: "Right. That's the heart of the foreman's job: running the floor so the work is done by the time the customer was promised." },
            { t: "Telling the customer the car will be late", ok: false, why: "Neither of them speaks to the customer. The advisor does." }
          ] }
      ]
    },
    {
      id: "s2",
      title: "The job board: assigning, and the promise",
      body: `
<p>A workshop has more cars than mechanics at any moment. The <b>Job board</b> is Nuwan's main screen. It shows every unfinished job in the garage, in three columns:</p>
<div class="tbl"><table>
  <thead><tr><th>Column</th><th>Means</th></tr></thead>
  <tbody>
    <tr><td><b>Checked in</b></td><td>Waiting for a mechanic. This column is the foreman's to empty: a job sitting here is a car nobody is working on.</td></tr>
    <tr><td><b>In the workshop</b></td><td>Assigned and being worked on.</td></tr>
    <tr><td><b>Ready for collection</b></td><td>Done. The advisor invoices it and hands the car back.</td></tr>
  </tbody>
</table></div>
<p>Each card shows the plate, the car and customer, what the customer said, the mechanic, the advisor and the <b>promised time</b>. <b>late</b> in red means that time has passed and the job isn't done. The <b>List</b> tab shows the same jobs as a table, and the <b>Mechanic</b> filter shows one person's workload.</p>
<p><b>Deal with the late one first.</b> Open the job, tap <b>Assign a mechanic</b>, type the name and tap <b>Assign</b>. The job moves to <em>In the workshop</em> and appears on that mechanic's tablet. The button becomes <b>Reassign</b>.</p>
<p><b>Moving a promise.</b> If a car won't be ready in time, the advisor agrees a new time with the customer first. Then the foreman taps <b>Change the promise</b>. Times are Colombo time.</p>
<div class="note why"><b>Why the promise matters so much</b>A customer told "ready at 5" has planned their evening around it. A late job the advisor knows about at 3 can be explained; one discovered at 5 cannot. And changing the promise in Garage Desk does <em>not</em> tell the customer. The advisor speaks to them; the foreman only records the time that was agreed.</div>
<p>Two pilot limits to know. The mechanic's name is <b>typed, not chosen from a list</b>, so "Kamal" and "kamal" are two different names on the board filter. And the board shows the advisor by email address.</p>`,
      tryIt: { as: "nuwan@nissan.example", do: `
<p>Open the <b>Job board</b>. Read the header: how many jobs are open, and how many are late? Use the <b>Mechanic</b> filter to see Kamal's workload.</p>
<p>Find the job you checked in during Lesson 3 as Kumari, under <em>Checked in</em>. Open it, notice there are no prices on the job card, then <b>Assign</b> it to <code>Kamal</code>, spelled exactly like that. Watch it move to <em>In the workshop</em>. If you already handed it to the workshop in Lesson 3, it's under <em>In the workshop</em> already: use <b>Reassign</b> to give it to <code>Kamal</code>. If you have no Lesson 3 job, use any car under <em>Checked in</em>.</p>
<p>Then try <b>Assign</b> on any job with the name left empty. Garage Desk says <em>"name the mechanic"</em>.</p>` },
      read: [
        { label: "Foreman: The job board", href: "../foreman.html#board" },
        { label: "Foreman: Deal with the late one first", href: "../foreman.html#s-late" },
        { label: "Foreman: Give it to a mechanic", href: "../foreman.html#s-assign" },
        { label: "Foreman: Move a promise", href: "../foreman.html#s-promise" }
      ],
      hood: [
        { path: "backend/agent/services/workshop/jobs.py", note: "assign_job (capability job:assign) refuses a blank name with \"name the mechanic\". It stores the name as typed in assigned_to and sets the status to in_progress. That is the move from Checked in to In the workshop." },
        { path: "backend/agent/services/workshop/jobs.py", note: "promise_job (job:promise) only works while the job is open or in_progress. Otherwise you get \"job is completed — this needs it open or in_progress\". The board's column names map to statuses: open = Checked in, in_progress = In the workshop, completed = Ready for collection." }
      ],
      keyIdea: `<p>The board is the foreman's to-do list. Empty <em>Checked in</em>, act on <em>late</em> early, and record a new promise only after the advisor has agreed it with the customer.</p>`,
      checks: [
        { id: "q1", type: "mc", q: "A job has sat in the Checked in column all morning. What does that tell Nuwan?",
          options: [
            { t: "It's waiting for the customer's approval.", ok: false, why: "Approval belongs to the estimate and happens at the front desk. Checked in means waiting for a mechanic." },
            { t: "Nobody is working on that car yet.", ok: true, why: "Right. Checked in means not assigned to a mechanic yet. That column is the foreman's to empty." },
            { t: "The car is ready to go home.", ok: false, why: "That would be the Ready for collection column." }
          ] },
        { id: "q2", type: "mc", q: "A car won't be ready at the promised 17:00. What's the right order of events?",
          options: [
            { t: "Nuwan changes the promise, and Garage Desk texts the customer.", ok: false, why: "Changing the promise doesn't tell the customer anything. Garage Desk only records the time." },
            { t: "The advisor agrees a new time with the customer, then the foreman records it with Change the promise.", ok: true, why: "Right. The advisor speaks to the customer, and the foreman records the time that was agreed." },
            { t: "Nuwan phones the customer from the job card.", ok: false, why: "The workshop doesn't even see the customer's phone number. Contact goes through the advisor." }
          ] },
        { id: "q3", type: "mc", q: "Nuwan assigns one job to \"Kamal\" and another to \"kamal\". What happens on the board's Mechanic filter?",
          options: [
            { t: "Garage Desk spots the duplicate and merges them.", ok: false, why: "It doesn't. The name is typed, not checked against a list of mechanics." },
            { t: "They show as two different mechanics.", ok: true, why: "Right. It's a pilot limit: names are free text, so the garage should agree one spelling per person." },
            { t: "The second assignment is refused.", ok: false, why: "Only a blank name is refused (\"name the mechanic\")." }
          ] },
        { id: "q4", type: "mc", q: "What happens when Nuwan taps Assign on a checked-in job?",
          options: [
            { t: "It moves to In the workshop and appears on the mechanic's tablet with their name.", ok: true, why: "Right. Assigning moves the job from open to in_progress, and the button becomes Reassign." },
            { t: "It asks the customer to approve the mechanic.", ok: false, why: "The customer approves work and prices, not who does the work." },
            { t: "The job is marked ready, because a mechanic now has it.", ok: false, why: "Ready for collection comes at the end, when the advisor marks the work done." }
          ] }
      ]
    },
    {
      id: "s3",
      title: "On the tablet: the job card, and clocking time",
      body: `
<p>Kamal works from the <b>Workshop tablet</b>: big text and big buttons for gloved hands. His menu is short: Home, the Job board, the Workshop tablet and Stock. There's no customer search, because mechanics don't look up customers.</p>
<p>The tablet shows a card for every unfinished job: <em>Not assigned yet</em> or <em>With Kamal</em>. Tapping a card opens the <b>job card</b>. The top line, in quotation marks, is what the customer said, in their words. Below it are the advisor's instructions. A very common instruction is <em>"find the cause and report before replacing anything"</em>.</p>
<p><b>Clocking time.</b> Kamal taps <b>Clock on</b> when he starts work on a car, and <b>Clock off</b> when he stops, whether for a break, another job or because he's finished. The rules:</p>
<ul>
  <li>He can be clocked on to <b>one job at a time</b>. A second clock-on is refused: <em>"you are clocked on to CAD-3390 — clock off first"</em>.</li>
  <li>Clocking off a job he isn't on is refused: <em>"you are not clocked on to this job"</em>.</li>
  <li>Time counts in whole minutes and is added when he clocks off. The screen doesn't change when he clocks on, a pilot limit. To check, tap Clock on again: the refusal tells him which job he's on.</li>
</ul>
<div class="note why"><b>Why clock time at all?</b>Remember Lesson 1: the customer pays the <em>usual</em> time for a job, whatever it actually took. Clocked time shows the garage manager how long jobs really take, and how many paid hours each mechanic produces. That's one of the two numbers a garage manager watches most. It is never shown to the customer.</div>`,
      tryIt: { as: "kamal@nissan.example", do: `
<p>Open the <b>Workshop tablet</b> and tap the job Nuwan just assigned you. Read the customer's words and the instructions.</p>
<p>Now try the clock rules in this order: <b>Clock off</b> (refused, because you aren't on it), <b>Clock on</b> (accepted, though nothing visibly changes), <b>Clock on</b> again (refused, naming the job you're on), then <b>Clock off</b> (accepted). If a minute or more passed, the total beside the buttons goes up.</p>` },
      read: [
        { label: "Mechanic: Your screen", href: "../mechanic.html#screen" },
        { label: "Mechanic: Find your job", href: "../mechanic.html#s-find" },
        { label: "Mechanic: Read the job card", href: "../mechanic.html#s-read" },
        { label: "Mechanic: Clock on", href: "../mechanic.html#s-clock" }
      ],
      hood: [
        { path: "backend/agent/services/workshop/time.py", note: "clock_on (job:clock_on) looks for a running timer for this person (stopped_at IS NULL) and refuses with \"you are clocked on to <plate> — clock off first\". clock_off (job:clock_off) stops the running timer on this job, or refuses with \"you are not clocked on to this job\"." },
        { path: "backend/agent/services/workshop/time.py", note: "_minutes_on totals whole minutes from the job_time rows, the time clocked by everyone on the job." }
      ],
      keyIdea: `<p>One job at a time, on the clock. The customer pays the usual time, so clocked time is for the garage: it shows how long work really takes.</p>`,
      checks: [
        { id: "q1", type: "mc", q: "Kamal is clocked on to CAD-3390 and taps Clock on for another car. What happens?",
          options: [
            { t: "Garage Desk clocks him off CAD-3390 automatically and on to the new car.", ok: false, why: "It doesn't switch for him. Being clocked on to two jobs isn't allowed, so the second clock-on is refused." },
            { t: "Refused: \"you are clocked on to CAD-3390 — clock off first\".", ok: true, why: "Right. One job at a time. The refusal also tells him which job he's on, which is handy because the screen doesn't show it." },
            { t: "Both timers run, and the time is split between the two jobs.", ok: false, why: "Only one timer can run per person." }
          ] },
        { id: "q2", type: "mc", q: "Why does the garage want clocked time, if the customer pays the usual time anyway?",
          options: [
            { t: "So the customer can be charged for the real time if the job ran long.", ok: false, why: "The customer pays the usual time, whatever it took, and clocked time is never shown to them." },
            { t: "To see how long jobs really take and how many paid hours each mechanic produces.", ok: true, why: "Right. That's one of the two numbers a garage manager watches most (Lesson 1)." },
            { t: "To calculate the mechanic's pay by the minute.", ok: false, why: "Lesson 1: a mechanic is paid for the day. Clocked time measures productivity, not pay." }
          ] },
        { id: "q3", type: "mc", q: "A job card says \"rear wiper not working: find the cause and report before replacing anything\". What does that mean for Kamal?",
          options: [
            { t: "Diagnose it, then report what it needs. Don't fix it yet.", ok: true, why: "Right. Fixing it would be work nobody has agreed to pay for. The report goes to the advisor, who prices it and asks the customer." },
            { t: "Fix it if the part is in stock, then tell the advisor.", ok: false, why: "That's exactly what the instruction forbids. The customer hasn't agreed to the work or its price." },
            { t: "Phone the customer to explain the fault.", ok: false, why: "Kamal doesn't see the phone number. The advisor speaks to the customer." }
          ] },
        { id: "q4", type: "mc", q: "Kamal taps Clock on and the page looks exactly the same. What's going on?",
          options: [
            { t: "It failed silently; he should reload.", ok: false, why: "A failed clock-on shows a refusal. A successful one changes nothing on screen, which is a known pilot limit." },
            { t: "He's clocked on. The total only changes when he clocks off.", ok: true, why: "Right. To check, tap Clock on again: if he's already on, the refusal names the job." },
            { t: "The foreman must confirm the clock-on first.", ok: false, why: "Clocking doesn't need anyone's confirmation." }
          ] }
      ]
    },
    {
      id: "s4",
      title: "Asking for parts, and recording the work",
      body: `
<p><b>Asking for parts.</b> On the job, Kamal taps <b>Ask for parts</b>, searches by name or number, picks a quantity and taps <b>Ask the stores</b>. The picker shows how many are <b>free</b>, meaning on the shelf and not already set aside for another job. "0 free" doesn't stop him asking; the storekeeper will order it.</p>
<p><b>Asking is not taking.</b> The request goes to the storekeeper (Lesson 5), who <b>reserves</b> the part for this job, or orders it. Until then the Stock page doesn't change. And Kamal can't see his requests afterwards: the job's Parts tab says <em>"Your seat does not see part requests"</em>. To find out, he asks the storekeeper.</p>
<p><b>Recording the work.</b> Each time he finishes a piece of work, he taps <b>Record work</b> and picks a kind:</p>
<div class="tbl"><table>
  <thead><tr><th>Kind</th><th>For example</th></tr></thead>
  <tbody>
    <tr><td><b>Labour</b></td><td>"Engine oil and filter changed"</td></tr>
    <tr><td><b>A part fitted</b></td><td>"Rear wiper motor replaced"</td></tr>
    <tr><td><b>A note</b></td><td>"Rear tyres at 3 mm; advise replacing at next service"</td></tr>
  </tbody>
</table></div>
<p><b>Under</b> says which agreed work the line belongs to: the job as booked, or one of the approved estimates.</p>
<ul>
  <li>Each line is stamped with his name and the time. A line <b>cannot be edited or removed</b>; a mistake is corrected with a new note. That's the same idea as Lesson 1's permanent records.</li>
  <li>Recording a part fitted doesn't change the stock count. The stores keep the count.</li>
  <li>Work is recorded only while the job is in the workshop.</li>
</ul>
<div class="note why"><b>Why write it carefully</b>The record is what the customer is invoiced from, and what the next mechanic reads in the car's history. Write it so someone who never saw the car understands what was done.</div>
<div class="note core"><b>Cradle Core or Garage Desk?</b>"Your seat does not see part requests" shows how the layers fit together. The Parts tab is <span class="kind built">Built to Cradle's instructions</span>: Garage Desk's screen gates itself with Cradle's <code>useCan("part_request:list")</code>, as Cradle's frontend guide (<code>docs/guides/AUTHZ-FRONTEND.md</code>) asks. The guide adds that hiding a control is only a courtesy: the server checks again. Holding the capability or not is <span class="kind inh">Inherited from Cradle</span>: its authorization engine answers. Part requests themselves, and the rule that asking is not taking, are <span class="kind own">Garage Desk's own</span> (<code>request_parts</code> in <code>services/parts/stock.py</code>). One more inherited piece: <code>job.request_parts.succeeded</code> is a Cradle business event, and Garage Desk's Parts agent subscribes to it (lesson 11).</div>`,
      tryIt: { as: "kamal@nissan.example", do: `
<p>Open <b>Stock</b> and note the <em>free</em> count of a part, for example an oil filter. On your Lesson 3 job, use <b>Ask for parts</b> to ask for one. Then open <b>Stock</b> again after half a minute: the free count has usually dropped by one. A request is not a reservation; it is <b>Parts — Colombo</b>, the garage's parts agent, that reserved it, within seconds, as Sunil would have. Open the job's Parts tab: the request reads <em>Reserved</em>. With no agent, it would wait under <em>Asked for</em> until Sunil reserved it (Lesson 5).</p>
<p>Open the job's Parts tab and read what it says. Then <b>Record work</b> as Labour, under the job as booked, and see the line appear under <em>Work done</em> with your name and the time. Look for an edit or delete button; there isn't one.</p>` },
      read: [
        { label: "Architecture: Three ways a feature arrives", href: "../architecture.html#kinds" },
        { label: "Mechanic: Ask for parts", href: "../mechanic.html#s-parts" },
        { label: "Mechanic: Record the work", href: "../mechanic.html#s-work" },
        { label: "Mechanic: Looking up stock", href: "../mechanic.html#stock" }
      ],
      hood: [
        { path: "backend/agent/services/parts/stock.py", note: "request_parts (job:request_parts) only inserts a part_requests row with status requested. It doesn't touch stock_items, which is why asking is not taking. It refuses a part from another garage (\"the part must come from the job's own garage\") and a finished job (\"job is completed — parts are for open work\")." },
        { path: "backend/agent/services/workshop/jobs.py", note: "record_work (job:record_work) accepts labour, part or note. It refuses unless the job is in_progress: \"job is completed — work is recorded while it is in progress\". It only ever INSERTs into job_lines; there is no update or delete function." },
        { path: "backend/agent/garage_groups.py", note: "The mechanics group doesn't hold part_request:list. That's why the Parts tab says \"Your seat does not see part requests\"." }
      ],
      keyIdea: `<p>A part request is a message to the stores, not a reservation. Work lines are permanent and are what the invoice and the car's history are built from.</p>`,
      checks: [
        { id: "q1", type: "mc", q: "Kamal asks for two wiper blades. What happens to the Stock page's free count right away?",
          options: [
            { t: "It drops by two.", ok: false, why: "Asking doesn't take anything off the shelf. Free only changes when the storekeeper reserves the parts for the job." },
            { t: "Nothing changes until the storekeeper reserves them.", ok: true, why: "Right. Asking is not taking: the request goes to the storekeeper, who reserves or orders." },
            { t: "It shows them as on order.", ok: false, why: "On order is a status a request gets when the storekeeper puts it on a purchase order. Asking alone doesn't do that." }
          ] },
        { id: "q2", type: "mc", q: "Kamal records a wrong line under Work done. How does he fix it?",
          options: [
            { t: "Edit the line.", ok: false, why: "A line can't be edited. Like an invoice, the record is permanent." },
            { t: "Delete it and record it again.", ok: false, why: "Lines can't be removed either." },
            { t: "Record a note that corrects it.", ok: true, why: "Right. A mistake is corrected with a new record, never by rewriting the old one. It's the same principle as Lesson 1's credit notes." }
          ] },
        { id: "q3", type: "mc", q: "Kamal wants to know if his part has been reserved. Where does he look?",
          options: [
            { t: "The job's Parts tab", ok: false, why: "It says \"Your seat does not see part requests\". Mechanics don't hold the capability to list part requests." },
            { t: "He asks the storekeeper.", ok: true, why: "Right. It's a pilot limit: a mechanic can't see their requests or whether a part was reserved or ordered." },
            { t: "The supplier's email", ok: false, why: "Mechanics have nothing to do with suppliers. That's the storekeeper's world." }
          ] },
        { id: "q4", type: "mc", q: "Kamal fits a new oil filter and records it as A part fitted. What happens to the stock count?",
          options: [
            { t: "It goes down by one.", ok: false, why: "Recording a part fitted doesn't change stock. The stores keep the count." },
            { t: "Nothing: the stores handle stock.", ok: true, why: "Right. The work record and the stock count are separate." },
            { t: "The part is added to the invoice at its cost price.", ok: false, why: "Mechanics never deal with prices, and invoices are the advisor's job, for the approved work." }
          ] },
        { id: "qc1", type: "mc", q: "The Parts tab tells Kamal \"Your seat does not see part requests\". What really keeps the requests from him?",
          options: [
            { t: "Cradle's authorization engine: his seat's groups don't hold part_request:list, so the service refuses the list.", ok: true, why: "Right. The message on the screen is only a courtesy. The service would refuse the call anyway, because Cradle checks every call at the service layer." },
            { t: "The screen hides the list; the data would come back if he asked the API directly.", ok: false, why: "Cradle's rule is that the server checks every call again. A direct API call without part_request:list is refused." },
            { t: "Garage Desk deletes part requests once the storekeeper sees them.", ok: false, why: "Nothing is deleted. Requests stay; Kamal just doesn't hold the capability to list them." }
          ] }
      ]
    },
    {
      id: "s5",
      title: "Extra work: report it, photograph it, wait for the yes",
      body: `
<p>This is Lesson 1's most important rule, now inside the software. Kamal finds the cause of the wiper fault: the motor hums but doesn't turn, and the fuse and wiring are fine. That is <b>new work</b>, so he <b>does not replace the motor</b>.</p>
<ol>
  <li><b>Report extra work.</b> He describes what's wrong, how he knows, and what it needs. He writes it plainly, because the advisor will read it to the customer. The report becomes a new <b>supplementary estimate</b>, shown under <em>Extra work found</em> as <b>Not priced yet</b>. He carries on with the approved work meanwhile.</li>
  <li><b>Add a photo.</b> On a tablet this opens the camera. A photo of the worn part helps the advisor explain it. JPEG or PNG, up to 5 MB, at most five per estimate. Customers never see the photos.</li>
  <li><b>Wait for the yes.</b> Kumari prices it, asks the customer and records the answer. On the tablet the label changes to <b>Customer said yes — go ahead</b>. The price still isn't shown.</li>
  <li><b>Then do it.</b> Only now does the extra work appear in the <b>Under</b> list, so he can record the new motor against it. If the customer says no, it never appears, and the work isn't done.</li>
</ol>
<p>If anyone tries to record work under extra work that isn't approved, Garage Desk refuses: <em>"the customer has not approved this extra work yet — it cannot start until they do"</em>. The screen doesn't offer it, so you'll rarely see that message, but the server enforces it anyway.</p>
<div class="note why"><b>Why "report before replacing"</b>A mechanic who finds a seized motor and fits a new one has done work nobody agreed to pay for. The customer may refuse to pay, and the garage loses the part and the time. Garage Desk turns the rule into something the software enforces, not just a habit.</div>`,
      tryIt: { as: "kamal@nissan.example", do: `
<p>On your Lesson 3 job, tap <b>Report extra work</b> and describe something plausible, for example "Rear wiper blade split; replace". It appears under <em>Extra work found</em> as <b>Not priced yet</b>.</p>
<p>Now open <b>Record work</b> and look at the <b>Under</b> list. Your new extra work is <em>not</em> in it. It will only appear after Kumari has priced it and recorded the customer's yes, which you'll do in Lesson 6.</p>` },
      read: [
        { label: "Mechanic: Report extra work", href: "../mechanic.html#s-extra" },
        { label: "Mechanic: Add a photo", href: "../mechanic.html#s-photo" },
        { label: "Mechanic: Wait for the yes", href: "../mechanic.html#s-yes" }
      ],
      hood: [
        { path: "backend/agent/services/workshop/estimates.py", note: "raise_supplementary (estimate:create_supplementary) creates an estimate with no price. Mechanics and foremen hold this capability, but not estimate:price or estimate:record_customer_approval; those belong to the advisors." },
        { path: "backend/agent/services/workshop/jobs.py", note: "_require_approved, called by record_work: a supplementary estimate that isn't approved raises \"the customer has not approved this extra work yet — it cannot start until they do\". The rule holds on the server even if a screen offered the option." },
        { path: "backend/agent/services/workshop/photos.py", note: "attach_photo (estimate:attach_photo): JPEG or PNG, between 1 byte and 5 MB, and MAX_PHOTOS = 5 per estimate (\"an estimate takes at most 5 photos\")." }
      ],
      keyIdea: `<p>Found work becomes an unpriced estimate, not a repair. Only the advisor can price it and record the customer's yes. Until then, Garage Desk won't let anyone record work against it.</p>`,
      checks: [
        { id: "q1", type: "mc", q: "Kamal finds the rear wiper motor seized, and there's one on the shelf. What should he do?",
          options: [
            { t: "Fit it. It's a small job and the part is right there.", ok: false, why: "That's work nobody agreed to pay for. The customer may refuse, and the garage loses the part and the time." },
            { t: "Report extra work, describing what he found, and carry on with the approved work.", ok: true, why: "Right. The report becomes a supplementary estimate for the advisor to price and put to the customer." },
            { t: "Ask the foreman to approve it.", ok: false, why: "Only the customer can approve paying for work, through the advisor. The foreman runs the floor; he doesn't approve spending the customer's money." }
          ] },
        { id: "q2", type: "mc", q: "Kamal's extra work report shows \"Not priced yet\". Who moves it forward?",
          options: [
            { t: "Kamal, by adding a price.", ok: false, why: "Mechanics can't price estimates, and can't even see estimate amounts." },
            { t: "The advisor prices it and records the customer's answer.", ok: true, why: "Right. Kumari prices it, asks the customer and records the yes or no." },
            { t: "The storekeeper, once the part is ordered.", ok: false, why: "Ordering a part has nothing to do with whether the customer agreed. The yes comes first." }
          ] },
        { id: "q3", type: "mc", q: "The customer says yes. What does Kamal's tablet show?",
          options: [
            { t: "\"Customer said yes — go ahead\", still without the price", ok: true, why: "Right. He learns he may start, and the amount stays hidden from the workshop." },
            { t: "The agreed price, so he knows the budget", ok: false, why: "Prices are never shown to mechanics, even after approval." },
            { t: "Nothing; Kumari has to come and tell him.", ok: false, why: "The label on the tablet changes, and the extra work appears in the Under list." }
          ] },
        { id: "q4", type: "mc", q: "Who sees the photo Kamal attaches to the extra work?",
          options: [
            { t: "The customer, by text message", ok: false, why: "Photos are for the garage; customers never see them. The advisor can use one to explain the fault." },
            { t: "The garage's people who can see the estimate", ok: true, why: "Right. It helps the advisor explain the fault. It's limited to JPEG or PNG, up to 5 MB, and five per estimate." },
            { t: "Only Kamal", ok: false, why: "The point of the photo is that the advisor can use it." }
          ] },
        { id: "q5", type: "mc", q: "The customer says no to the extra work. What happens in Garage Desk?",
          options: [
            { t: "It never appears in the Under list, and the work isn't done.", ok: true, why: "Right. With no yes, nobody can record work against it." },
            { t: "Kamal can still do it, but it isn't charged.", ok: false, why: "Recording work under unapproved extra work is refused by the server." },
            { t: "It's deleted from the job.", ok: false, why: "Nothing is deleted. The estimate stays on the record with the customer's answer." }
          ] }
      ]
    },
    {
      id: "s6",
      title: "Handing the car back",
      body: `
<p>When the work is finished, Kamal <b>clocks off</b> and tells Nuwan, or the advisor, that the car is done.</p>
<p>The foreman <b>checks the work</b>: he drives the car, reads what was recorded under <em>Work done</em>, and confirms that every approved piece of work was recorded. Then he tells the advisor.</p>
<p><b>Neither of them can mark the job ready.</b> The advisor does that, with <b>Work done — ready</b>, after checking the work and the record. The job then moves to <em>Ready for collection</em> and leaves the tablet's list.</p>
<p>After that, the workshop's buttons are gone, and the server refuses anything late:</p>
<div class="tbl"><table>
  <thead><tr><th>You try to</th><th>Garage Desk says</th></tr></thead>
  <tbody>
    <tr><td>Record work after the job is ready</td><td><em>job is completed — work is recorded while it is in progress</em></td></tr>
    <tr><td>Ask for parts after the job is ready</td><td><em>job is completed — parts are for open work</em></td></tr>
    <tr><td>Assign or change the promise on a ready job</td><td><em>job is completed — this needs it open or in_progress</em></td></tr>
  </tbody>
</table></div>
<p>If work was missed, tell the advisor. Notice that the refusals use the system's stage names: <b>open</b> is Checked in, <b>in_progress</b> is In the workshop, and <b>completed</b> is Ready for collection.</p>
<p>A pilot limit: there's no sign-off step. The foreman checks in person, and Garage Desk records only the advisor marking the job ready.</p>`,
      read: [
        { label: "Foreman: Hand it back", href: "../foreman.html#s-hand" },
        { label: "Mechanic: Clock off and hand back", href: "../mechanic.html#s-off" },
        { label: "Mechanic: Rules Garage Desk enforces", href: "../mechanic.html#rules" },
        { label: "Foreman: Limits of the pilot", href: "../foreman.html#limits" }
      ],
      hood: [
        { path: "backend/agent/services/workshop/jobs.py", note: "complete_job (job:complete) moves in_progress to completed. In backend/agent/garage_groups.py, the mechanics and foremen groups don't hold job:complete, but the advisors hold it (through _JOBS). That's why only the advisor can mark a job ready." }
      ],
      keyIdea: `<p>The workshop finishes the work; the advisor declares the car ready. Once a job is ready, the workshop can't add to it. Missed work goes back through the advisor.</p>`,
      checks: [
        { id: "q1", type: "mc", q: "Kamal has finished. Who marks the job Work done — ready?",
          options: [
            { t: "Kamal, from the tablet", ok: false, why: "Mechanics don't hold the capability to complete a job." },
            { t: "Nuwan, after his check", ok: false, why: "The foreman checks the work and tells the advisor, but he can't mark it ready either." },
            { t: "The advisor", ok: true, why: "Right. The advisor checks the work and the record, then marks it ready. The advisor stays in charge of what the customer is told." }
          ] },
        { id: "q2", type: "mc", q: "After the job is marked ready, Kamal remembers a line he forgot to record. What happens if he tries?",
          options: [
            { t: "It's added, flagged as late.", ok: false, why: "It's refused: \"job is completed — work is recorded while it is in progress\"." },
            { t: "It's refused. He tells the advisor what's missing.", ok: true, why: "Right. Once the car is ready, the workshop can't change the record. The advisor deals with it." },
            { t: "The foreman can add it for him.", ok: false, why: "The same rule applies to the foreman working a job." }
          ] },
        { id: "q3", type: "mc", q: "A refusal says \"this needs it open or in_progress\". In board terms, that means the job must be…",
          options: [
            { t: "Checked in or In the workshop", ok: true, why: "Right. open = Checked in, in_progress = In the workshop, completed = Ready for collection." },
            { t: "Approved by the customer", ok: false, why: "These are job stages, not estimate approval." },
            { t: "Assigned to you", ok: false, why: "It's about the job's stage, not who holds it." }
          ] },
        { id: "q4", type: "mc", q: "What does the foreman check before telling the advisor the car is done?",
          options: [
            { t: "That every approved piece of work was recorded under Work done, and the car drives right", ok: true, why: "Right. The record is what the customer is invoiced from, so it must match the approved work." },
            { t: "That the invoice total matches the estimate", ok: false, why: "The foreman never sees prices. Invoicing is the advisor's job (Lesson 6)." },
            { t: "That the customer has paid", ok: false, why: "Payment comes after the car is ready, at collection, and it's handled at the front desk." }
          ] }
      ]
    }
  ]
});
