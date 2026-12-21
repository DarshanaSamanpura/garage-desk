/* Lesson 7: The garage manager, Priya. Source: docs/manual/garage-manager.html. */
COURSE_LESSON("l7", {
  steps: [
    {
      id: "s1",
      title: "The garage manager's job, and what Priya sees",
      body: `
<p>You have now worked the front desk (Kumari), the workshop (Nuwan and Kamal) and the stores (Sunil). <b>Priya</b>, the Colombo garage manager, sits above all of them. She can do everything an advisor, a foreman and a storekeeper can do, in her own garage. So this lesson covers only what is hers alone.</p>
<p>Her job has five parts:</p>
<ul>
  <li><b>Decide above the staff's limits.</b> A discount above 10% is the manager's call.</li>
  <li><b>Close each day's money.</b> In the cash-up, she checks whether the cash in the drawer is what the day's payments say it should be.</li>
  <li><b>Watch the numbers:</b> jobs, money invoiced and collected, how much of the mechanics' time was sold, and what is stuck.</li>
  <li><b>Look after the people</b> and their part of the chart: who holds which position in the garage.</li>
  <li><b>Cover</b> for any member of staff who is away.</li>
</ul>
<p>What she sees follows the same reasoning as Lesson 2: <b>everything in her own garage</b>, including what parts cost and the cash-up, and <b>nothing in any other garage</b>. Remember from Lesson 1 that cost prices and margins are hidden from most people. Priya is one of the few who sees them, because the garage's results are hers to answer for.</p>
<p>Some things are <b>not hers</b>, even though she runs the garage. Paying suppliers, and giving money back (refunds, credit notes, write-offs), belong to head office: finance and the CEO. That is Lesson 8.</p>
<p>Her menu is the widest in the garage: <b>Workshop</b>, <b>Parts</b>, <b>Money</b> (including Cash-up and Reports) and <b>Organisation</b>. Her home page has the advisor's and the storekeeper's quick actions, plus a <b>Money</b> card (overdue invoices, supplier bills to pay) and a <b>This week</b> card.</p>`,
      tryIt: { as: "priya@nissan.example", do: `<p>Sign in as Priya and look at her home page and menu. Then sign in as Kumari and compare. Which menu sections does Priya have that Kumari doesn't? You should find Cash-up, Reports and the Organisation section.</p>` },
      read: [
        { label: "Garage Manager: The garage manager's job", href: "../garage-manager.html#role" },
        { label: "Garage Manager: Your screen", href: "../garage-manager.html#screen" }
      ],
      hood: [
        { path: "backend/agent/garage_groups.py", note: "The garage_managers group: \"Runs one garage: everything its advisors, foremen and storekeepers do, large discounts, the cash-up and its part of the chart.\" Look at what it holds (estimate:*, cashup:*, stock:*, purchase_order:*) and what it does not: no payable:pay, credit_note:issue, refund:issue or debt:write_off." },
        { path: "backend/agent/services/workshop/_scope.py", note: "garage_for decides which garage a new record goes in. A garage seat writes into its own garage, and the garage must pass the caller's row filter, \"so nobody creates records they could not then read.\"" }
      ],
      keyIdea: `<p>A garage manager's reach is <b>wide but bounded</b>: every role inside one garage, none outside it, and none of the money that leaves the company. "Runs the garage" does not mean "can do anything".</p>`,
      checks: [
        { id: "q1", type: "mc", q: "Priya runs the Colombo garage. What can she see of the Jaffna garage?",
          options: [
            { t: "Nothing", ok: true, why: "Right. A garage manager sees everything in their own garage and nothing in any other. Seeing across garages belongs to head office roles such as finance and the CEO." },
            { t: "Everything, because she is a manager", ok: false, why: "Being a manager doesn't widen her reach beyond her garage. What a position sees is limited to its garage." },
            { t: "Only Jaffna's cash-ups", ok: false, why: "Cash-ups across garages are finance's and the CEO's. Priya sees her own garage's cash-up only." }
          ] },
        { id: "q2", type: "mc", q: "Which of these can Priya NOT do, even in her own garage?",
          options: [
            { t: "Close the day's cash-up", ok: false, why: "Closing the cash-up is one of her own jobs." },
            { t: "Pay a supplier's bill", ok: true, why: "Right. Paying suppliers belongs to finance at head office. Priya can record a supplier bill when covering for the storekeeper, but paying it is not hers." },
            { t: "Approve a 15% discount", ok: false, why: "Discounts above 10% are exactly the manager's call." },
            { t: "Check a car in when the advisor is off sick", ok: false, why: "She can cover the advisor, so she can check cars in." }
          ] },
        { id: "q3", type: "mc", q: "Why may Priya see part cost prices when Kumari, the advisor, cannot?",
          options: [
            { t: "Because the garage's results, including the parts margin, are hers to answer for", ok: true, why: "Right. As Lesson 1 said, cost prices and margins are sensitive, so only the few who need them see them. A garage manager watches the margin on parts." },
            { t: "Because managers can see every field in the system", ok: false, why: "Not every field: Priya still sees nothing outside her own garage. Access follows the job, not the title." },
            { t: "Because Kumari is new and hasn't been given access yet", ok: false, why: "It's by design. The advisors' group hides cost_price on stock and terms on suppliers, whoever holds the position." }
          ] },
        { id: "q4", type: "mc", q: "A customer was overcharged on an invoice in Priya's garage. Can Priya issue the credit note herself?",
          options: [
            { t: "No. Credit notes, refunds and write-offs belong to the CEO.", ok: true, why: "Right. Giving money back is never the garage's, even the manager's. Lesson 8 shows how the CEO does it." },
            { t: "Yes, because it's her garage's invoice", ok: false, why: "The invoice being in her garage doesn't change who may give money back. That stays with head office (the CEO)." },
            { t: "Yes, if the amount is under 10%", ok: false, why: "The 10% figure is the advisor's discount limit on estimates. It has nothing to do with credit notes, which only the CEO issues." }
          ] }
      ]
    },
    {
      id: "s2",
      title: "Approving a large discount",
      body: `
<p>In Lesson 3 you saw that an advisor may give <b>up to 10% off</b> an estimate. Above that, Garage Desk refuses the advisor:</p>
<div class="note stop"><b>What Kumari sees</b>"Not permitted: this needs estimate:apply_large_discount."</div>
<p>That permission is held only by garage managers (and head office). So the advisor asks the manager, who opens the job and applies the discount.</p>
<p><b>The manual's example.</b> On Shanthi Jayasinghe's Sunny (CAE-1185), Kamal found a frayed handbrake cable, and Kumari priced it at LKR 12,000. Shanthi is a regular customer and the car was already late, so Priya agrees to 15% off. On the estimate she taps <b>Apply a discount</b> and types 15. There is no 10% ceiling for her.</p>
<p>The estimate now reads <b>LKR 10,200.00</b>, "12,000.00 less 15%". Notice what has <em>not</em> happened: <b>the customer still has to say yes to the new price.</b> A discount changes the estimate, and the customer's yes (Lesson 1) is still what lets the work start.</p>
<div class="note why"><b>Why discounts have a ceiling</b>A discount is margin given away. Ten per cent lets the front desk keep a customer happy without asking. Beyond that it's a business decision, so the person accountable for the garage's results makes it.</div>
<div class="note core"><b>Cradle Core or Garage Desk?</b>The refusal Kumari sees shows who owns what. Its wording, "Not permitted: this needs …", is <span class="kind inh">Inherited from Cradle</span>: Cradle's <code>frontend/src/lib/refusal.ts</code> words every permission refusal this way, and Cradle's authorization engine raised it. The two capabilities, and the 10% line between them, are <span class="kind own">Garage Desk's own</span>: <code>apply_discount</code> and <code>apply_large_discount</code> in <code>services/workshop/estimates.py</code>. Who holds which is <span class="kind built">Built to Cradle's instructions</span>: groups are data in <code>garage_groups.py</code>. Notice the design choice Cradle encourages here. Garage Desk didn't write "if the user is a manager". It made two permissions, so moving the line is a change to groups, not to code.</div>`,
      tryIt: { as: "kumari@nissan.example, then priya@nissan.example", do: `<p>As Kumari, add an estimate to Mohamed Rizwan's Leaf (CBA-9020): "Air conditioning regas", LKR 9,000. Try to give 20% off; you should be refused with "Not permitted: this needs estimate:apply_large_discount." Then sign in as Priya, open the same estimate and apply 20%. It should read LKR 7,200.00, "9,000.00 less 20%". This is safe to repeat: it only adds an estimate that waits for the customer.</p>` },
      read: [
        { label: "Architecture: Three ways a feature arrives", href: "../architecture.html#kinds" },
        { label: "Garage Manager: Approving a large discount", href: "../garage-manager.html#discount" }
      ],
      hood: [
        { path: "backend/agent/services/workshop/estimates.py", note: "Two capabilities. apply_discount (estimate:apply_discount) refuses anything above SMALL_DISCOUNT_PCT = 10. apply_large_discount (estimate:apply_large_discount) has no ceiling. The 10% rule is two permissions, not an if-statement on someone's job title." },
        { path: "backend/agent/garage_groups.py", note: "The advisors group holds estimate:apply_discount but not estimate:apply_large_discount. garage_managers holds estimate:*, which includes both." }
      ],
      keyIdea: `<p>Limits are drawn where <b>accountability</b> changes. Small, everyday kindness belongs to the front desk; giving away real margin belongs to the person who answers for the garage's results.</p>`,
      checks: [
        { id: "q1", type: "mc", q: "Kumari wants to give a loyal customer 12% off an estimate. What happens?",
          options: [
            { t: "Garage Desk refuses her, and she asks the garage manager to apply it", ok: true, why: "Right. Advisors may give up to 10%. Above that needs estimate:apply_large_discount, which garage managers hold." },
            { t: "It goes through, but is flagged for the manager to review later", ok: false, why: "There is no apply-now, review-later route. The advisor is refused, and the manager applies the discount." },
            { t: "It goes through, because loyal customers are an exception", ok: false, why: "The rule doesn't depend on who the customer is. Above 10% is always the manager's decision." }
          ] },
        { id: "q2", type: "mc", q: "Priya applies 15% off an LKR 12,000 estimate. What happens next?",
          options: [
            { t: "The estimate reads LKR 10,200, and the customer still has to say yes to it", ok: true, why: "Right. The discount changes the price, but the customer's agreement to the estimate is still what lets the work start." },
            { t: "The work is approved automatically, because the price went down", ok: false, why: "A lower price is still a price the customer must agree to. Nothing replaces the customer's recorded yes." },
            { t: "An invoice is issued for LKR 10,200", ok: false, why: "Invoices come at the end, for approved and completed work. A discount only changes the estimate." }
          ] },
        { id: "q3", type: "mc", q: "Why is the line drawn at 10%?",
          options: [
            { t: "A discount is margin given away. Small ones keep customers happy; bigger ones are a business decision for the person accountable for the garage", ok: true, why: "Right. It's the same reasoning as hiding cost prices: decisions about margin sit with whoever answers for the garage's results." },
            { t: "Because Sri Lankan law limits advisors' discounts to 10%", ok: false, why: "The manual gives a business reason, not a legal one: margin, and who is accountable for it." },
            { t: "To stop advisors from making typing mistakes", ok: false, why: "It's about who may give away margin, not about typos." }
          ] },
        { id: "qc1", type: "mc", q: "Head office decides foremen may also give discounts above 10%. Using Cradle's model, what is the change?",
          options: [
            { t: "Grant estimate:apply_large_discount to the foremen group: a change to data, not code.", ok: true, why: "Right. Garage Desk turned the rule into two capabilities, so who may do it lives in groups, which Cradle treats as data. (In practice it's an AGENT.md decision first, since the BRD is the source of truth.)" },
            { t: "Edit Cradle's authorization engine so foremen are treated as managers.", ok: false, why: "Cradle Core is never edited inside a project, and it knows nothing about foremen. The change belongs in Garage Desk's groups." },
            { t: "Add an if-statement for foremen in the estimates service.", ok: false, why: "That would be a second, home-made permission check, which Cradle's rules forbid. The capability already exists; only who holds it changes." }
          ] }
      ]
    },
    {
      id: "s3",
      title: "Why a cash-up, and how to close a day",
      body: `
<p>Every payment taken during the day is recorded in Garage Desk. At the end of the day, the cash in the drawer should equal <b>the cash payments recorded, less any cash refunds</b>. If it doesn't, something happened: wrong change, a payment recorded as card that was really cash, or worse. The cash-up finds out <b>the same day, while people still remember</b>.</p>
<p>When the garage has shut and no more payments will be taken, Priya opens <b>Money → Cash-up</b>:</p>
<ol>
  <li>Check the <b>Day</b>. It defaults to today, in Colombo. (Head office, who cover every garage, also choose the <b>Garage</b>.)</li>
  <li>Garage Desk shows what the day's payments say: <b>cash in</b>, <b>cash refunded</b>, <b>card</b> and <b>bank</b>, and the <b>cash expected in the drawer</b>.</li>
  <li>Count the drawer and type how many of each note and coin. Garage Desk adds them up, and says at once if you are short or over.</li>
  <li>If the cash differs, write why under <b>Why it differs</b>.</li>
  <li>Tap <b>Close the day…</b>, read the summary, and confirm.</li>
</ol>
<p>In the manual's example, Priya closed Colombo's day with LKR 17,000 cash expected and 16,500 counted. The shortfall was explained. <b>Closed days</b> keeps, for good, the takings by method, the count, the difference and the reason.</p>
<p>Notice that <b>only cash can differ.</b> Card and bank payments never pass through the drawer, so they are recorded but never counted.</p>`,
      tryIt: { as: "priya@nissan.example", do: `<p>Open <b>Money → Cash-up</b> for today and read the takings, without closing anything. Why is card money listed but not expected in the drawer? (On the day your practice company was created, card shows LKR 88,190: Ruwan's and Chaminda's invoices, paid by card. Cash in is 0 unless you took cash in Lesson 6.) Only cash is counted in the drawer, so only cash can differ. <b>Don't close the day yet:</b> closing is final, and the next step does it at the end of a session.</p>` },
      read: [
        { label: "Garage Manager: Why a cash-up", href: "../garage-manager.html#c-why" },
        { label: "Garage Manager: How to close a day", href: "../garage-manager.html#c-how" },
        { label: "Foundations: The flow of money", href: "../foundations.html#money" }
      ],
      hood: [
        { path: "backend/agent/services/accounts/cashup.py", note: "preview_day returns cash_in, card_in, bank_in, cash_out and expected_cash = cash_in − cash_out. close_day then stores the count and difference = counted − expected. Takings are summed from invoice_entries of kind payment and refund, within the garage's Colombo day." },
        { path: "backend/agent/garage_day.py", note: "\"Every date the business uses — the cash-up day, today's bookings, due and overdue dates … — is the date in Colombo, whatever the server's or the database's clock says.\" Code asks this module for today(), never date.today()." }
      ],
      keyIdea: `<p>The cash-up compares two independent sources of truth: <b>what the system recorded</b> and <b>what is physically in the drawer</b>. Doing it every day keeps any gap small and recent enough to explain.</p>`,
      checks: [
        { id: "q1", type: "mc", q: "During the day the garage took LKR 20,000 in cash and LKR 15,000 by card, and refunded LKR 2,000 in cash. How much cash should be in the drawer?",
          options: [
            { t: "LKR 18,000", ok: true, why: "Right. Cash expected = cash payments − cash refunds = 20,000 − 2,000. Card money never enters the drawer." },
            { t: "LKR 33,000", ok: false, why: "That adds in the card payments. Card and bank money never pass through the drawer, so they aren't part of the count." },
            { t: "LKR 20,000", ok: false, why: "That forgets the cash refund. Money handed back in cash came out of the drawer, so it's subtracted." }
          ] },
        { id: "q2", type: "mc", q: "Why do the cash-up every day, rather than once a month?",
          options: [
            { t: "So a difference is found the same day, while people still remember what happened", ok: true, why: "Right. A gap found a month later is almost impossible to explain; found that evening, someone remembers the wrong change." },
            { t: "Because the bank requires daily deposits", ok: false, why: "The manual's reason is catching and explaining differences quickly, not bank rules." },
            { t: "So mechanics can be paid daily", ok: false, why: "The cash-up checks the drawer against recorded payments. It has nothing to do with wages." }
          ] },
        { id: "q3", type: "mc", q: "Which of the day's money can come out different from what was recorded?",
          options: [
            { t: "Only the cash", ok: true, why: "Right. Only cash sits in the drawer and gets counted, so only cash can be short or over." },
            { t: "Cash and card", ok: false, why: "Card payments never pass through the drawer. Nothing about them is counted there, so they can't differ." },
            { t: "All three: cash, card and bank", ok: false, why: "Card and bank are recorded, not counted. The physical count is cash only." }
          ] },
        { id: "q4", type: "mc", q: "When should Priya close the day?",
          options: [
            { t: "Once the garage has shut and no more payments will be taken", ok: true, why: "Right. Closing is final, and the garage takes no more payments or refunds that day, so close only at the end." },
            { t: "First thing in the morning, to start fresh", ok: false, why: "Closing that early would block every payment for the rest of the day. Close once the garage has shut." },
            { t: "Any time; she can reopen it if a customer arrives late", ok: false, why: "A closed day can never be reopened. A late customer pays the next day." }
          ] }
      ]
    },
    {
      id: "s4",
      title: "When the cash doesn't match, and why closed means closed",
      body: `
<p><b>A difference is allowed, but it must be explained.</b> If the count doesn't match and there's no reason, Garage Desk refuses and says by how much:</p>
<div class="note stop"><b>Closing without a reason</b>"the cash is -500.00 against what was taken — give a reason"</div>
<p>Leaving every count empty is a count of <b>zero</b>, so it's refused the same way ("the cash is -17,000.00 against what was taken — give a reason"). Write what you know, plainly. The reason stays with the day for good, and head office reads it.</p>
<p><b>A closed day is closed.</b> It can never be reopened or changed. From then on the garage takes <b>no more payments or refunds that day</b>:</p>
<div class="note stop"><b>Money after the day is closed</b>"today's cash-up for colombo is already closed — no more payments or refunds there until tomorrow"</div>
<p>Why so strict? It guarantees that <b>every payment is in some cash-up</b>. If money could arrive after the count, it would belong to no closed day, and the books and the drawer would quietly stop matching. It's the same idea you met in Lesson 1: things that matter are permanent, and mistakes are explained, never rewritten.</p>
<p>Two more refusals complete the picture:</p>
<ul>
  <li>Closing a day twice: "colombo is already closed for 2026-10-12".</li>
  <li>Closing a day that hasn't happened yet: "2026-10-13 is still to come — close a day once the garage has shut".</li>
</ul>
<p><b>A limit of the pilot:</b> refusals name the garage by its key ("colombo") and use ISO dates (2026-10-12), not names and local dates.</p>`,
      tryIt: { as: "kumari@nissan.example, then priya@nissan.example", do: `<p><b>Do this at the end of a session:</b> once Colombo's day is closed, your company's Colombo takes no more money until tomorrow. As Priya, on <b>Cash-up</b>, close today's day, counting exactly what Garage Desk expects. Then, as Kumari, try to take a payment on COL-00003 (Dinesh Wickramasinghe's, still owed): you're refused with "today's cash-up for colombo is already closed — no more payments or refunds there until tomorrow". As Priya again, with the Day still today, count anything and tap <b>Close the day</b>: "colombo is already closed for …" with today's date. Set the Day to tomorrow and try once more: "… is still to come". Nothing changes after the first close, so the refusals are safe to repeat.</p>` },
      read: [
        { label: "Garage Manager: When the cash does not match", href: "../garage-manager.html#c-diff" },
        { label: "Garage Manager: Rules Garage Desk enforces", href: "../garage-manager.html#rules" }
      ],
      hood: [
        { path: "backend/agent/services/accounts/cashup.py", note: "close_day raises \"… is still to come — close a day once the garage has shut\" for a future day and \"… is already closed for …\" for a second close. If difference != 0 with no reason, it raises \"the cash is … against what was taken — give a reason\"." },
        { path: "backend/agent/services/accounts/payments.py", note: "_till_open: \"Refuse money in or out once the garage's day is closed: it would be in no cash-up.\" Both take_payment and issue_refund call it." }
      ],
      keyIdea: `<p>"Closed means closed" is what makes the cash-up trustworthy. <b>Every payment belongs to exactly one closed day</b>, and every difference carries a written reason.</p>`,
      checks: [
        { id: "q1", type: "mc", q: "Priya counts LKR 500 less than expected and taps Close with no reason. What happens?",
          options: [
            { t: "Refused: \"the cash is -500.00 against what was taken — give a reason\"", ok: true, why: "Right. A difference is allowed, but never unexplained. She writes what she knows, then closes." },
            { t: "It closes, and the 500 is carried over to tomorrow", ok: false, why: "Nothing is carried over. Each day stands alone, and a difference needs a written reason before the day can close." },
            { t: "It closes, and the difference is quietly corrected to zero", ok: false, why: "Garage Desk never hides a difference. The count, the difference and the reason are kept for good." }
          ] },
        { id: "q2", type: "mc", q: "Colombo's day is closed at 6 pm. At 6:30 a customer arrives to pay in cash. What happens?",
          options: [
            { t: "The payment is refused; the customer pays tomorrow", ok: true, why: "Right. After closing, the garage takes no more payments or refunds that day, so every payment stays inside some cash-up." },
            { t: "Priya reopens the day, takes the payment, and closes it again", ok: false, why: "A closed day can never be reopened. That's the point: the count can't be changed after the fact." },
            { t: "The payment is taken and goes into tomorrow's cash-up", ok: false, why: "Garage Desk refuses it outright rather than moving it to another day. The manual lists this as a limit of the pilot: a customer who arrives after closing pays the next day." }
          ] },
        { id: "q3", type: "mc", q: "Why refuse money after the day is closed at all?",
          options: [
            { t: "So every payment is in some cash-up, and the books and the drawer keep matching", ok: true, why: "Right. Money taken after the count would belong to no closed day, and the cash-up would stop meaning anything." },
            { t: "To stop staff working overtime", ok: false, why: "It's about the money's record, not working hours." },
            { t: "Because the card machine shuts down at closing", ok: false, why: "Refunds and payments by any method are refused. The rule protects the cash-up, not the hardware." }
          ] },
        { id: "q4", type: "mc", q: "Priya leaves every count box empty and taps Close on a day with LKR 17,000 cash taken. What happens?",
          options: [
            { t: "Refused: an empty count is a count of zero, so the difference is -17,000.00 and needs a reason", ok: true, why: "Right. Count the drawer first; empty doesn't mean \"matches\"." },
            { t: "It closes, assuming the drawer matches", ok: false, why: "Garage Desk never assumes the cash is right. No count means zero counted." },
            { t: "Garage Desk fills in the expected amount for her", ok: false, why: "That would defeat the purpose. The count must be what is physically in the drawer." }
          ] }
      ]
    },
    {
      id: "s5",
      title: "The week's numbers",
      body: `
<p><b>Reports</b> shows one week, Monday to Sunday, for Priya's garage. Choose another week with <b>Week of</b>.</p>
<div class="tbl"><table>
  <thead><tr><th>Figure</th><th>What it tells you</th></tr></thead>
  <tbody>
    <tr><td>Jobs opened, completed, open now</td><td>How busy the week was, and how much is still in the workshop.</td></tr>
    <tr><td>Invoices issued, invoiced, collected</td><td>What the garage charged, and how much of it has come in.</td></tr>
    <tr><td>Hours clocked</td><td>How long mechanics were on the clock on jobs.</td></tr>
    <tr><td>Invoiced per clocked hour</td><td>Money invoiced for each hour of mechanics' time. If it falls, time was spent that wasn't sold.</td></tr>
    <tr><td>Waiting on parts, waiting on customers</td><td>Work that is stuck, and on whom.</td></tr>
    <tr><td>Overdue invoices</td><td>Customers past their 14 days to pay.</td></tr>
  </tbody>
</table></div>
<p><b>Invoiced per clocked hour</b> connects straight back to Lesson 1. The garage pays a mechanic for the day but earns only on hours it sells, so this figure shows how much of that paid time turned into money. In the practice copy it shows "—" until at least an hour has been clocked, because the practice data has almost none.</p>
<p><b>Waiting on parts</b> and <b>waiting on customers</b> show where work is stuck. Waiting on customers usually means an estimate still waiting for the customer's yes.</p>
<p><b>Export as CSV</b> downloads jobs, invoices, stock or customers as a spreadsheet file, named with today's date. Only the lists your position may read are offered.</p>`,
      tryIt: { as: "priya@nissan.example", do: `<p>Open <b>Reports</b>. Look at this week, then, with <b>Week of</b>, choose a date in the week before your practice company was created. That week shows no jobs and no invoices, because your company didn't exist yet. Then download <b>Invoices</b> as CSV and open it: one invoice per row, with the file name ending in today's date. Safe to repeat.</p>` },
      read: [
        { label: "Garage Manager: The week's numbers", href: "../garage-manager.html#week" },
        { label: "Foundations: How a garage earns money", href: "../foundations.html#earns" }
      ],
      hood: [
        { path: "backend/agent/services/documents/reports.py", note: "garage_summary (report:garage_summary) builds the week from a week_of date; _monday finds the Monday it starts on. export_csv (report:export_csv) produces the CSV downloads." }
      ],
      keyIdea: `<p>The weekly figures are the business ideas from Lesson 1 turned into numbers: <b>sold time</b>, <b>money in versus money invoiced</b>, and <b>where work is stuck</b>.</p>`,
      checks: [
        { id: "q1", type: "mc", q: "\"Invoiced per clocked hour\" is falling week after week. What does that suggest?",
          options: [
            { t: "Mechanics are spending more time on the clock that isn't being sold to customers", ok: true, why: "Right. As Lesson 1 showed, the garage pays for the whole day but earns only on hours it sells. A falling figure means more unsold time." },
            { t: "Customers are paying their invoices late", ok: false, why: "Late payment shows in \"Overdue invoices\" and in collected versus invoiced, not in invoiced per hour." },
            { t: "Parts prices have gone up", ok: false, why: "This figure is about mechanics' time turned into invoices, not about parts prices." }
          ] },
        { id: "q2", type: "mc", q: "Which figure tells Priya that jobs are stuck because customers haven't answered?",
          options: [
            { t: "Waiting on customers", ok: true, why: "Right. Work waits on the customer when an estimate still needs their yes, and no work starts without it." },
            { t: "Hours clocked", ok: false, why: "Hours clocked measures mechanics' time on jobs, not what is stuck." },
            { t: "Invoices issued", ok: false, why: "Invoices come at the end. Stuck work shows in the two \"waiting on\" figures." }
          ] },
        { id: "q3", type: "mc", q: "Why does a developer in the practice copy see \"—\" for invoiced per clocked hour?",
          options: [
            { t: "It shows \"—\" until at least an hour has been clocked, and the practice data has almost none", ok: true, why: "Right. It isn't a bug; there's nothing to divide by yet." },
            { t: "The report is broken in the practice copy", ok: false, why: "The manual explains the dash: there isn't yet a clocked hour to divide by." },
            { t: "Garage managers aren't allowed to see this figure", ok: false, why: "Priya sees the figure. It's just empty until hours are clocked." }
          ] }
      ]
    },
    {
      id: "s6",
      title: "People, the chart, and covering for staff",
      body: `
<p><b>Org chart</b> shows the whole company. But a garage manager can change only the part <b>beneath her own position</b>: who holds each position in her garage. That's the chart from Lesson 2, with permissions following its shape.</p>
<p>Look at the <b>vacancies</b>. An empty Mechanic position says "requests go to Foreman — Colombo", and an empty advisor position says "requests go to Garage Manager — Colombo". <b>Work for an empty position goes to the nearest person above it.</b> Nothing falls through a gap just because a seat is empty. You'll meet this rule again in Lesson 8 (the CEO's inbox) and Lesson 11 (agents).</p>
<p>Appointing people, and how someone joins the company in the first place, are in Lesson 10 (Administration).</p>
<p><b>Covering for staff.</b> When the advisor is off sick, Priya can check cars in, price estimates, issue invoices and take payments. When the storekeeper is away, she can reserve parts, order, receive, and enter supplier bills. It all works from the same screens as in those lessons.</p>
<p>Two things are <b>not hers, even when covering</b>:</p>
<ul>
  <li><b>Paying a supplier</b>: finance.</li>
  <li><b>Giving money back</b>, whether as a refund, a credit note or a write-off: the CEO.</li>
</ul>
<p>Covering for someone gives her their everyday work, but not the money that leaves the company.</p>`,
      tryIt: { as: "priya@nissan.example", do: `<p>Open <b>Org chart</b>. Find the Colombo garage's positions beneath Priya's, and look at any vacant one. Where do its requests go? Now find a position outside her part of the chart (for example in Jaffna) and notice that she can't change it. Looking is safe; there's no need to change anything.</p>` },
      read: [
        { label: "Garage Manager: Your people and the chart", href: "../garage-manager.html#people" },
        { label: "Garage Manager: Covering for your staff", href: "../garage-manager.html#cover" },
        { label: "Foundations: The organisation chart", href: "../foundations.html#chart" }
      ],
      hood: [
        { path: "backend/agent/services/org_chart/holders.py", note: "Appointing and ending a holder are the capabilities org_holder:appoint and org_holder:end. The garage_managers group gets them through _ORG_BENEATH in garage_groups.py: changes beneath its own seat only." }
      ],
      keyIdea: `<p>The chart is not just a picture. It decides <b>who may change what</b> (beneath your own seat), and <b>where work goes when a seat is empty</b> (up to the nearest person above).</p>`,
      checks: [
        { id: "q1", type: "mc", q: "The Mechanic position in Colombo is vacant. Where do its requests go?",
          options: [
            { t: "To Foreman — Colombo, the nearest person above it", ok: true, why: "Right. Work for an empty position goes to the nearest person above it, so nothing is lost in a gap." },
            { t: "Nowhere; they wait until someone is appointed", ok: false, why: "Garage Desk never lets work wait on an empty seat. It goes up to the nearest person above." },
            { t: "Straight to the CEO", ok: false, why: "Only if every seat in between were empty. The nearest person above a Colombo mechanic is the Colombo foreman." }
          ] },
        { id: "q2", type: "mc", q: "Which part of the chart can Priya change?",
          options: [
            { t: "Only the part beneath her own position", ok: true, why: "Right. She sees the whole chart, but changes only who holds the positions in her garage." },
            { t: "The whole chart, because she can see it", ok: false, why: "Seeing isn't changing. Changes are limited to the part beneath her seat." },
            { t: "None of it; only administrators change the chart", ok: false, why: "Garage managers can change who holds positions beneath them. Lesson 10 covers what administrators do." }
          ] },
        { id: "q3", type: "mc", q: "The storekeeper is on leave, and a supplier's bill needs paying today. What can Priya do?",
          options: [
            { t: "Record the bill against its order, but leave paying it to finance", ok: true, why: "Right. Covering gives her the storekeeper's work, including entering supplier bills, but paying suppliers stays with finance." },
            { t: "Record it and pay it, since she's covering", ok: false, why: "Covering doesn't include paying suppliers. That's finance's, as Lesson 8 shows." },
            { t: "Nothing; she can't do stores work", ok: false, why: "She can cover the storekeeper: reserve, order, receive, and enter supplier bills." }
          ] },
        { id: "q4", type: "mc", q: "While covering for Kumari, Priya finds a customer was overcharged and has already paid. What does she do?",
          options: [
            { t: "Prepare the case and pass it to head office; the CEO issues a credit note and then a refund", ok: true, why: "Right. Giving money back is the CEO's, even for a manager covering the front desk. A credit note comes first, and the refund pays back what is now overpaid." },
            { t: "Issue a refund herself, since she's doing the advisor's work", ok: false, why: "Neither advisors nor garage managers give money back. And a refund alone wouldn't work anyway: nothing counts as overpaid until a credit note lowers the invoice." },
            { t: "Edit the invoice down to the right amount", ok: false, why: "An invoice is never edited once issued. Corrections are new documents, made by the CEO." }
          ] }
      ]
    }
  ]
});
