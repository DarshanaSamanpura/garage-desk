/* Lesson 2: How Garage Desk is organised. Source: docs/manual/foundations.html Part 2,
 * reference.html#who-see, and the code named in each step's hood (verified). */
COURSE_LESSON("l2", {
  steps: [
    {
      id: "s1",
      title: "Companies and garages: walls you cannot see through",
      body: `
<p>Lesson 1 was about the business. From here on it is about the software, and almost every rule in it answers one question: <b>who may see and do what?</b> Learn the few ideas in this lesson, and every screen in the role lessons will make sense.</p>
<p>The first idea is the biggest wall. Each <b>company</b> that uses Garage Desk is completely sealed off from the others. The system holds two: <b>Nissan</b> and <b>Mitsubishi</b>. Nobody at Nissan can see anything of Mitsubishi's, not even that it exists, and the reverse is also true. There is no setting that changes this.</p>
<p>Inside a company there is a second, smaller wall: the <b>garage</b>. Nissan has two, Colombo and Jaffna. Each garage keeps its own customers, cars, jobs, stock and cash.</p>
<div class="tbl"><table>
  <thead><tr><th>Who</th><th>Sees</th></tr></thead>
  <tbody>
    <tr><td>Garage staff: advisors, foremen, mechanics, storekeepers, the garage manager</td><td>Only their own garage</td></tr>
    <tr><td>Head office: the CEO, the service manager, the finance officer</td><td>Every garage of their company</td></tr>
    <tr><td>Anyone</td><td>Nothing of another company</td></tr>
  </tbody>
</table></div>
<p>So when Kumari, an advisor in Colombo, searches for a customer of the Jaffna garage, she finds <b>nothing</b>. She isn't refused or shown a locked record; to her, it simply isn't there.</p>
<div class="note why"><b>Why so strict</b>Each garage is run, and judged, on its own work and takings. A record seen by the wrong garage is a privacy breach for the customer and a dispute between managers. A rule the system enforces cannot be forgotten by a busy person.</div>`,
      read: [
        { label: "Foundations: Companies and garages", href: "../foundations.html#companies" }
      ],
      hood: [
        { path: "backend/agent/authz/principal.py", note: "Principal is who is making a call: a frozen dataclass with tenant_id (the company) and seat_id (the position acted in). Frozen on purpose: a service function must not be able to rewrite its own caller." },
        { path: "backend/agent/authz/tenancy.py", note: "Putting a principal in a tenant is the only way a tenant is ever set. Every query matches tenants by equality, so isolation between Nissan and Mitsubishi holds once a principal has the right tenant." },
        { path: "backend/agent/garage_agents.py", note: "GARAGES lists each company's garages (Nissan: colombo and jaffna; Mitsubishi: main). GARAGE_RESOURCES lists the eleven record types a garage seat's row restriction covers: customer, vehicle, booking, job, estimate, stock, part_request, purchase_order, invoice, cashup, supplier_bill." }
      ],
      keyIdea: `<p>Two walls: the <b>company</b> wall never opens, and the <b>garage</b> wall keeps garage staff inside their own garage while head office sees every garage of its company. A record on the other side of a wall is not hidden or locked: it is absent.</p>`,
      checks: [
        { id: "q1", type: "mc", q: "Kumari, an advisor in Colombo, searches for a customer who only ever visited the Jaffna garage. What does she see?",
          options: [
            { t: "Nothing: the customer is not found.", ok: true, why: "Right. Garage staff see only their own garage, and a record on the other side of the wall is simply absent, not shown as locked." },
            { t: "The customer, but greyed out and read-only.", ok: false, why: "Garage Desk never shows another garage's records in a locked form. To Kumari, Jaffna's customers do not exist." },
            { t: "A refusal message saying she lacks permission.", ok: false, why: "A search doesn't refuse; it just returns nothing from Jaffna. The garage boundary filters what she can find." },
            { t: "The customer, because customers belong to the whole company.", ok: false, why: "Each garage keeps its own customers, cars, jobs, stock and cash. Only head office sees across garages." }
          ] },
        { id: "q2", type: "mc", q: "Who at Nissan can see the Jaffna garage's jobs?",
          options: [
            { t: "Jaffna's own garage staff, plus head office: the CEO, the service manager and the finance officer.", ok: true, why: "Right. Head office sees every garage of its company; garage staff see only their own." },
            { t: "Only Jaffna's own staff.", ok: false, why: "Head office (the CEO, the service manager, the finance officer) sees every garage of the company." },
            { t: "Everyone at Nissan, since they are one company.", ok: false, why: "Inside a company each garage is walled off from the others. Only head office looks across." },
            { t: "Everyone at Nissan and Mitsubishi with a manager's position.", ok: false, why: "The company wall never opens. Nobody at Mitsubishi sees anything of Nissan's, not even that it exists." }
          ] },
        { id: "q3", type: "mc", q: "Mitsubishi's owner asks the administrator to let them see Nissan's prices, just for comparison. What happens?",
          options: [
            { t: "It can't be done: there is no setting that opens one company to another.", ok: true, why: "Right. Each company is completely sealed off, and no setting changes that." },
            { t: "Nissan's CEO can share them by adding Mitsubishi to a group.", ok: false, why: "Groups work inside one company. Nothing connects one company's records to another's." },
            { t: "The System Administrator can grant it for a limited time.", ok: false, why: "The System Administrator runs Garage Desk for one company only, and has no way across the company wall." },
            { t: "Vendor Support can copy the prices across.", ok: false, why: "Vendor Support is an account inside one company that reads only. It never moves data between companies." }
          ] },
        { id: "q4", type: "mc", q: "Why does Garage Desk enforce the garage wall in the system, instead of trusting staff to stay in their own garage?",
          options: [
            { t: "A wrong-garage record is a customer privacy breach and a dispute between managers, and a rule the system enforces cannot be forgotten.", ok: true, why: "Right. Each garage is run and judged on its own work and takings; the system makes the rule impossible to break by accident." },
            { t: "Because the two garages use different databases.", ok: false, why: "Both garages live in the same company's data; the wall is a rule applied to every read, not separate storage." },
            { t: "To make searches faster.", ok: false, why: "The reason is business, not speed: privacy and each garage being judged on its own work." },
            { t: "Because staff in different garages speak different languages.", ok: false, why: "Nothing in the manual connects the garage wall to language. It exists for privacy and for judging each garage on its own work." }
          ] }
      ]
    },
    {
      id: "s2",
      title: "The chart, and people who hold positions",
      body: `
<p>Each company has an <b>organisation chart</b>: every position in the company and who it reports to. Garage Desk keeps the chart as part of the system, not as a picture, because it decides who answers to whom. This is Nissan's starting chart:</p>
<pre>CEO
├─ Finance Officer
├─ Garage Manager — Colombo
│  ├─ Foreman — Colombo
│  │  ├─ Mechanic — Colombo
│  │  └─ Mechanic — Colombo
│  ├─ Service Advisor — Colombo (×2)
│  └─ Storekeeper — Colombo
├─ Garage Manager — Jaffna (the same shape)
├─ Service Manager
├─ System Administrator
└─ Vendor Support</pre>
<p>Two positions need a word. The <b>System Administrator</b> runs Garage Desk itself for the company: who has access, and what the chart looks like. <b>Vendor Support</b> is an account for the company that supplies Garage Desk. It can read everything in the company, to help when something goes wrong, and change nothing. The CEO invites it, can remove it, and everything it reads is recorded.</p>
<p>Now the most important idea in Garage Desk: <b>what you may do belongs to your position, not to you.</b></p>
<ul>
  <li>You sign in as yourself, with your own email address and password.</li>
  <li>You act as the position you hold. The top bar always says which: <i>Acting as Service Advisor — Colombo</i>.</li>
  <li>When Kumari moves from Colombo to Jaffna, she is appointed to a Jaffna position. She immediately sees Jaffna's customers and loses Colombo's. Nobody has to change her permissions.</li>
  <li>When someone leaves, their position becomes <b>vacant</b>, and their work doesn't disappear with them.</li>
</ul>
<p>A vacant position is shown with a dashed orange border. Anything addressed to it goes to the <b>nearest holder above it</b>. In a new deployment most positions are vacant, so the CEO covers them. Each person appointed takes their position's work over.</p>
<p>Some positions on the chart are marked <b>agent</b>: they are for AI agents. Each works beneath the person who supervises it. You'll see them at work from Lesson 3, and Lesson 11 looks at how they are set up.</p>`,
      tryIt: {
        as: "ceo@nissan.example",
        do: `<p>Open <b>Org chart</b>, then the <b>List</b> tab.</p>
<ol>
  <li>Who does the Jaffna foreman report to?</li>
  <li>Find the vacant <i>Service Advisor — Colombo</i> position. Walk up the chart from it: who is the nearest holder above, and so covers its requests? (The answer has changed since the manual's Part 2 was written: Priya now holds <i>Garage Manager — Colombo</i>. On a brand-new copy it would be the CEO.)</li>
  <li>Now find a vacant Jaffna position. Who covers it, and why?</li>
</ol>`
      },
      read: [
        { label: "Foundations: The organisation chart", href: "../foundations.html#chart" },
        { label: "Foundations: People hold positions", href: "../foundations.html#positions" }
      ],
      hood: [
        { path: "backend/agent/org_templates/garagedesk_nissan.json", note: "Nissan's starting chart as data. The chart is imported once; after that the database is the live chart, and people change it in the app." },
        { path: "backend/agent/authz/principal.py", note: "Principal.seat_id is the position the caller acts in. It is checked against current holdership on every request, so moving Kumari to a Jaffna seat changes what she sees immediately, with no permission edit." }
      ],
      keyIdea: `<p>Permissions are attached to <b>positions</b>, and people <b>hold</b> positions. Moving someone means appointing them elsewhere; their old access goes with the old seat. A vacant seat's work flows up to the nearest holder above it, so nothing gets lost.</p>`,
      checks: [
        { id: "q1", type: "mc", q: "Kumari moves from Colombo to Jaffna. What has to happen for her to see Jaffna's customers instead of Colombo's?",
          options: [
            { t: "She is appointed to a Jaffna position; her access follows the position at once.", ok: true, why: "Right. What you may do belongs to your position. A new position means new access, and the old position's access goes." },
            { t: "An administrator edits her personal permissions to add Jaffna and remove Colombo.", ok: false, why: "Nobody edits a person's permissions. Access comes from the position she holds." },
            { t: "She creates a new account for Jaffna.", ok: false, why: "She keeps signing in as herself, with her own email. Only the position she acts as changes." },
            { t: "Nothing: advisors see all garages.", ok: false, why: "Garage staff see only their own garage. That's why the move has to happen through her position." }
          ] },
        { id: "q2", type: "mc", q: "The Jaffna foreman's position is vacant and nobody is appointed above it in Jaffna. A job request is addressed to that position. Where does it go?",
          options: [
            { t: "To the nearest holder above it on the chart: here, the CEO.", ok: true, why: "Right. Anything addressed to a vacant position goes to the nearest holder above it. With Garage Manager — Jaffna also vacant, that is the CEO." },
            { t: "Nowhere: it waits until a foreman is appointed.", ok: false, why: "A vacancy never swallows work. It flows up to the nearest holder above, so somebody always covers it." },
            { t: "To the Colombo foreman, as the nearest foreman.", ok: false, why: "Cover follows the reporting line upwards, not similar job titles in another garage." },
            { t: "To the System Administrator, who handles anything unassigned.", ok: false, why: "The System Administrator runs access and the chart; covering vacant positions follows the reporting line up." }
          ] },
        { id: "q3", type: "mc", q: "Which sentence about Vendor Support is right?",
          options: [
            { t: "It can read everything in the company and change nothing; the CEO invites and can remove it, and everything it reads is recorded.", ok: true, why: "Right. It exists to help when something goes wrong, without being able to change anything." },
            { t: "It can fix records directly when something goes wrong.", ok: false, why: "Vendor Support changes nothing. It reads, so it can help diagnose a problem." },
            { t: "It sees every company that uses Garage Desk.", ok: false, why: "The company wall holds for it too: it is an account inside one company." },
            { t: "What it reads is private, so the supplier's staff can work freely.", ok: false, why: "The opposite: everything Vendor Support reads is recorded in the audit trail." }
          ] },
        { id: "q4", type: "mc", q: "Where does Kumari see which position she is acting as?",
          options: [
            { t: "In the top bar: \"Acting as Service Advisor — Colombo\".", ok: true, why: "Right. The top bar always says which position you act as." },
            { t: "Only on the Org chart page.", ok: false, why: "The chart shows positions, but the top bar always shows the one you're acting as right now." },
            { t: "Nowhere; it's implied by her email address.", ok: false, why: "Her email identifies her, not her position. The position is shown in the top bar." }
          ] }
      ]
    },
    {
      id: "s3",
      title: "Groups, and what each position sees",
      body: `
<p>A position doesn't list its permissions one by one. It holds <b>groups</b>. A group is a named set of things a kind of staff may do and see, such as <i>advisors</i> or <i>mechanics</i>. That gives a simple chain:</p>
<div class="tbl"><table>
  <tbody>
    <tr><td><b>Person</b></td><td>Kumari, signed in with her email address</td></tr>
    <tr><td><b>Position</b></td><td>Service Advisor — Colombo, limited to the Colombo garage</td></tr>
    <tr><td><b>Groups</b></td><td><i>advisors</i>: 45 things she may do, and the fields she may not see</td></tr>
  </tbody>
</table></div>
<p>Each action has a technical name made of the thing, a colon and the action: for example <code>estimate:apply_discount</code>. These names appear in some refusal messages, so it helps to recognise them.</p>
<p>Groups also <b>hide fields</b>: single pieces of information on a record. Remember from lesson 1 why cost prices are sensitive (a customer who sees them will argue over the price). Here is where the system acts on it:</p>
<div class="tbl"><table>
  <thead><tr><th>Position</th><th>Sees</th><th>Never sees</th></tr></thead>
  <tbody>
    <tr><td>Mechanic</td><td>Job card, vehicle, work to do, stock to pick from</td><td>Customers' phone, email and address; any price, total or payment</td></tr>
    <tr><td>Foreman</td><td>As a mechanic, plus every job in the garage to assign</td><td>The same as a mechanic</td></tr>
    <tr><td>Storekeeper</td><td>Stock with its prices, suppliers, orders, bills</td><td>Customers' contact details</td></tr>
    <tr><td>Advisor</td><td>Customers, jobs, estimates, selling prices, invoices</td><td>Parts' cost prices, suppliers' terms, margins</td></tr>
    <tr><td>Garage manager</td><td>Everything in their garage, including its cash-up</td><td>Other garages</td></tr>
    <tr><td>Head office</td><td>Their area across every garage</td><td>Other companies</td></tr>
  </tbody>
</table></div>
<p>A hidden field is not greyed out: it is <b>absent</b>. A mechanic's job card has no price column at all. Menus work the same way: Kamal's menu has six entries, the CEO's more than twenty. Anyone can check their own access on the <b>My access</b> page, in the menu under <b>You</b>. Most lines there end with <i>Only where garage is colombo</i>: that is the garage wall from step 1.</p>
<div class="note why"><b>Remember your lesson 1 answer</b>Kamal found the worn brake discs, and Kumari priced them. That split isn't just good manners: Kamal's screens have no prices to quote. Only the advisor can tell the customer a price.</div>
<div class="note core"><b>Cradle Core or Garage Desk?</b>The machinery here is <span class="kind inh">Inherited from Cradle</span>: capabilities, groups, hidden columns and row limits are Cradle's authorization engine (<code>backend/agent/authz/</code>), and every screen and service is checked through it. The groups themselves are <span class="kind built">Built to Cradle's instructions</span>: Cradle says groups are data, not code, so Garage Desk wrote its ten groups in <code>backend/agent/garage_groups.py</code> and an applier creates them through Cradle's admin endpoints, turning each <i>hidden</i> entry into a column restriction. The reason cost prices are hidden is <span class="kind own">Garage Desk's own</span>: it comes from the business in lesson 1. Cradle decides <em>how</em> a field is hidden; Garage Desk decides <em>which</em> fields and from whom.</div>`,
      tryIt: {
        as: "kumari@nissan.example, then kamal@nissan.example",
        do: `<ol>
  <li>As <b>Kumari</b>, open <b>My access</b> (menu, under <b>You</b>). Count the areas, and look at stock: <i>Hidden from you: cost_price</i>.</li>
  <li>Still as Kumari, search for <b>CBH-7712</b> and open Ruwan Fernando's closed job. Note the estimate amounts (LKR 18,500 and LKR 13,490), and copy the page's address.</li>
  <li>Sign in as <b>Kamal</b>. Open <b>My access</b>: four areas. Count his menu entries: six, with no Customers, Bookings or Money.</li>
  <li>Paste the job's address. (Kamal has no search box, and the job board shows only open jobs.) He sees the same estimates, their descriptions and stages and the customer's name, but no amounts, no discount, no invoice and no phone number.</li>
</ol>
<p>Nothing here changes any data, so repeat it as often as you like.</p>`
      },
      read: [
        { label: "Architecture: Three ways a feature arrives", href: "../architecture.html#kinds" },
        { label: "Foundations: Groups: what a position may do", href: "../foundations.html#groups" },
        { label: "Foundations: What each position sees", href: "../foundations.html#see" },
        { label: "Reference: Who sees what", href: "../reference.html#who-see" }
      ],
      hood: [
        { path: "backend/agent/garage_groups.py", note: "Every group as a GroupSpec: name, capabilities (exact keys or resource:* patterns) and hidden columns per resource. advisors hides stock cost_price and supplier terms; mechanics and foremen hide estimate amount and discount_pct, and stock cost_price and sell_price. The garage wall is not here: it is a row restriction on each garage seat." },
        { path: "frontend/src/pages/Access/MyAccess.tsx", note: "The My access page you just opened." }
      ],
      keyIdea: `<p>Person → position → groups. Groups decide both what you may <b>do</b> (capabilities like <code>estimate:apply_discount</code>) and what you may <b>see</b> (hidden fields). A hidden field is absent, not greyed out, and the garage wall is applied on top of every group.</p>`,
      checks: [
        { id: "q1", type: "mc", q: "Kamal opens a job whose estimate is LKR 18,500. What does his screen show for the amount?",
          options: [
            { t: "Nothing: the amount isn't there at all.", ok: true, why: "Right. Mechanics have estimate amount and discount hidden, and a hidden field is absent, not greyed out." },
            { t: "A greyed-out field reading \"hidden\".", ok: false, why: "Hidden fields are simply absent. A mechanic's job card has no price column at all." },
            { t: "The amount, because he's working on that job.", ok: false, why: "Working on a job doesn't reveal prices. Mechanics never see any price, total or payment." },
            { t: "An error saying he isn't allowed to open the job.", ok: false, why: "He may open the job: he works its job card. Only the money fields are missing." }
          ] },
        { id: "q2", type: "mc", q: "Which of these can an advisor NOT see?",
          options: [
            { t: "A part's cost price.", ok: true, why: "Right. Advisors see selling prices but not cost prices, suppliers' terms or margins: the sensitive numbers from lesson 1." },
            { t: "A part's selling price.", ok: false, why: "Advisors price estimates, so they need selling prices. It's the cost price that is hidden." },
            { t: "The customer's phone number.", ok: false, why: "The advisor is the customer's one point of contact, so they see contact details. Mechanics and foremen don't." },
            { t: "The invoice.", ok: false, why: "Advisors issue invoices and take payment at collection." }
          ] },
        { id: "q3", type: "mc", q: "How does a position get the ability to apply a discount?",
          options: [
            { t: "It holds a group that includes estimate:apply_discount.", ok: true, why: "Right. Positions hold groups, and groups carry the actions. Person → position → groups." },
            { t: "The person is given estimate:apply_discount directly.", ok: false, why: "Permissions don't attach to people. A person gets them by holding a position, and the position by holding groups." },
            { t: "Every position may apply discounts; the screen hides it from some.", ok: false, why: "The screen reflects real permissions; it doesn't paper over them. Only groups that include the action allow it." },
            { t: "By being in the right garage.", ok: false, why: "The garage limits which records you see. What you may do comes from your groups." }
          ] },
        { id: "q4", type: "mc", q: "Kumari's My access page ends most lines with \"Only where garage is colombo\". What is that?",
          options: [
            { t: "The garage wall from step 1, applied to her position.", ok: true, why: "Right. It is the boundary that keeps garage staff to their own garage, on top of what her groups allow." },
            { t: "A note that the advisors group exists only in Colombo.", ok: false, why: "The advisors group is shared by advisors in every garage. The garage limit belongs to her position." },
            { t: "A temporary setting until she is trained.", ok: false, why: "It is permanent for a Colombo position; it is how the garage wall is enforced." }
          ] },
        { id: "q5", type: "mc", q: "Why can't Kamal just tell the customer what the extra brake work will cost?",
          options: [
            { t: "His screens have no prices; pricing and asking the customer is the advisor's job.", ok: true, why: "Right. The mechanic sees no price, total or payment, and no customer contact details. The advisor prices it and gets the yes." },
            { t: "He can, but the manual advises against it.", ok: false, why: "It isn't advice: mechanics' groups hide every price, so he has nothing to quote." },
            { t: "He can, as long as the foreman approves.", ok: false, why: "Foremen don't see prices either. Only the front office prices work." }
          ] },
        { id: "qc1", type: "mc", q: "Advisors can't see a part's cost price. Which part of that comes from Cradle Core, and which from Garage Desk?",
          options: [
            { t: "Cradle provides the column-restriction mechanism; Garage Desk decided that advisors' group hides cost_price.", ok: true, why: "Right. The authorization engine that removes a hidden column is inherited from Cradle. The groups and their hidden fields are data Garage Desk wrote in garage_groups.py, following Cradle's rule that groups are data." },
            { t: "Cradle Core hides cost prices from advisors in every project built on it.", ok: false, why: "Cradle knows nothing about garages or cost prices. It only offers a way to hide columns; each project decides what to hide." },
            { t: "Garage Desk wrote its own permission check in the advisor's screens.", ok: false, why: "Cradle forbids a second, home-made permission check. The service layer, through Cradle's engine, removes the field before it ever reaches a screen." }
          ] }
      ]
    },
    {
      id: "s4",
      title: "Four kinds of action, and records that never change",
      body: `
<p>Every action in Garage Desk is one of <b>four kinds</b>. The kind tells you how careful to be.</p>
<div class="tbl"><table>
  <thead><tr><th>Kind</th><th>Meaning</th><th>Examples</th></tr></thead>
  <tbody>
    <tr><td><b>read</b></td><td>Looks only; changes nothing.</td><td>Opening a job, searching customers</td></tr>
    <tr><td><b>write</b></td><td>Changes a record inside Garage Desk, and can be changed again.</td><td>Booking a car, writing a job card, pricing an estimate</td></tr>
    <tr><td><b>external</b></td><td>Reaches someone outside the company. A message, once sent, cannot be unsent.</td><td>Emailing or texting a customer, sending a PO to a supplier</td></tr>
    <tr><td><b>irreversible</b></td><td>Creates a permanent record or moves money. Garage Desk asks you to confirm.</td><td>Issuing an invoice, refunds, credit notes, write-offs, paying a supplier</td></tr>
  </tbody>
</table></div>
<p>Notice that <b>external</b> is its own kind. A text to a customer changes nothing in the database, but it can't be taken back, so it is treated with care.</p>
<p>Some records can <b>never be changed</b> once saved: issued invoices and their lines, payments, credit notes, refunds, write-offs, recorded supplier bills and supplier payments, and closed cash-ups. This is enforced by <b>the database itself</b>, not only by the screens, so not even an administrator can edit one.</p>
<p>You've already reasoned your way to this. In lesson 1, an overcharged invoice that was already paid couldn't be edited down. It needed a <b>credit note</b> first, which leaves money to give back, and then a <b>refund</b>. Both are irreversible, which is why only the CEO makes them.</p>
<p>Separately, Garage Desk records <b>every action by everyone</b>: who, as which position, what, and when. That includes reads, and what Vendor Support reads. The manual says the record is kept for seven years. Nothing you do in Garage Desk is anonymous.</p>`,
      tryIt: {
        as: "ceo@nissan.example",
        do: `<p>Open <b>Groups</b>, then the <b>advisors</b> group. Each action is labelled with its kind. Find one of each: a <i>read</i> (for example <code>customer:read</code>), a <i>write</i> (<code>booking:create</code>) and an <i>external</i> (<code>customer:sms</code>). Then look for an <i>irreversible</i> one: an advisor has exactly one, <code>invoice:issue</code>.</p>
<p>Ask yourself: why are refunds, credit notes and write-offs not on this list?</p>`
      },
      read: [
        { label: "Foundations: Four kinds of action", href: "../foundations.html#risk" },
        { label: "Foundations: Permanent records and the audit trail", href: "../foundations.html#record" }
      ],
      hood: [
        { path: "backend/agent/authz/capabilities.py", note: "RiskClass = Literal[\"read\", \"write\", \"irreversible\", \"external\"]: the four kinds. Every service function declares its capability and kind with @requires(\"<resource>:<action>\", risk=...)." },
        { path: "backend/agent/migrations/project/0003_accounts.sql", note: "\"An issued invoice is immutable\": the trigger invoices_immutable (and invoice_lines_immutable) refuses every UPDATE and DELETE. That is the database enforcing permanence, below any screen or administrator." },
        { path: "backend/agent/events/retention.py", note: "The audit log gains a row for every capability call, reads included. This job expires old audit records after AUDIT_RETENTION_DAYS; the template's default of 0 keeps everything, and the period is the project's decision." }
      ],
      keyIdea: `<p>read, write, external, irreversible. The further down that list, the more careful the system is: external can't be unsent, irreversible asks you to confirm and can't be undone. Permanent records are protected by the database itself, and every action, reads included, is recorded with who did it and as which position.</p>`,
      checks: [
        { id: "q1", type: "mc", q: "Kumari texts a customer that their car is ready. What kind of action is that?",
          options: [
            { t: "external", ok: true, why: "Right. It reaches someone outside the company, and a message once sent cannot be unsent." },
            { t: "write", ok: false, why: "A write changes a record inside Garage Desk and can be changed again. A text leaves the company and can't be taken back." },
            { t: "read", ok: false, why: "A read changes nothing and reaches nobody. Sending a text reaches the customer." },
            { t: "irreversible", ok: false, why: "Irreversible is for permanent records and money (invoices, refunds and the like). A message to the outside world is its own kind: external." }
          ] },
        { id: "q2", type: "mc", q: "An administrator wants to fix a typo on an issued invoice directly in Garage Desk. What happens?",
          options: [
            { t: "It can't be done: the database itself refuses any change to an issued invoice.", ok: true, why: "Right. Permanence is enforced below the screens, so not even an administrator can edit one. A mistake is corrected with a new record." },
            { t: "An administrator can, because they hold every permission.", ok: false, why: "Permissions don't matter here. The database itself refuses the change, whoever asks." },
            { t: "It works if the invoice hasn't been paid yet.", ok: false, why: "An invoice is permanent from the moment it is issued, paid or not. An unpaid overcharge is fixed with a credit note." },
            { t: "The CEO can edit it, with a reason.", ok: false, why: "The CEO corrects invoices with new documents (credit notes, refunds, write-offs), never by editing." }
          ] },
        { id: "q3", type: "mc", q: "Which action is irreversible?",
          options: [
            { t: "Paying a supplier.", ok: true, why: "Right. It moves money and creates a permanent record, so Garage Desk asks you to confirm." },
            { t: "Pricing an estimate.", ok: false, why: "Pricing changes a record inside Garage Desk that can be changed again: a write." },
            { t: "Sending a purchase order to a supplier.", ok: false, why: "That reaches someone outside the company: it's external. It moves no money by itself." },
            { t: "Searching customers.", ok: false, why: "That only looks: a read." }
          ] },
        { id: "q4", type: "mc", q: "Vendor Support opens a few customer records while investigating a problem. Is that recorded?",
          options: [
            { t: "Yes. Every action by everyone is recorded, reads included, with who did it and as which position.", ok: true, why: "Right. Nothing in Garage Desk is anonymous, and what Vendor Support reads is specifically recorded." },
            { t: "No, reads aren't recorded, only changes.", ok: false, why: "Reads are recorded too. The audit trail covers every action." },
            { t: "Only if the CEO turns on logging for Vendor Support.", ok: false, why: "There's no switch: every action is recorded for everyone." }
          ] }
      ]
    },
    {
      id: "s5",
      title: "The garage day, who may change the chart, and how a company starts",
      body: `
<p><b>The garage day.</b> Every date Garage Desk uses for business ("today's bookings", the day a cash-up closes, when an invoice falls due) is the date <b>in Colombo</b>, whatever the clock of the computer running Garage Desk says. A payment taken at 01:00 on Tuesday in Colombo belongs to Tuesday's cash-up, even though it is still Monday in London. Times you type, such as a booking at 13:00, are Colombo times.</p>
<p><b>Who may change the chart.</b> The chart changes as the company changes, and the right people make those changes themselves:</p>
<ul>
  <li><b>The CEO</b> may change anything in the company: add or remove positions, appoint people, change groups.</li>
  <li><b>A garage manager</b> may change the chart beneath their own position, in their own garage, for example by adding a second mechanic's position. (In the pilot, appointing someone to it is done by the CEO.)</li>
  <li><b>Everyone else</b> changes nothing on the chart.</li>
</ul>
<p>The general rule: <b>a position manages only what lies beneath it, and never grants more than it holds itself.</b></p>
<p><b>How a company is set up.</b> You won't do this yourself, but knowing the order explains what you see on day one:</p>
<ol>
  <li>The operator creates the company and makes its CEO the first administrator.</li>
  <li>The groups are created, with their actions and hidden fields.</li>
  <li>The starting chart is loaded: every position, with its groups and its garage. Every position starts vacant except the CEO's.</li>
  <li>The CEO invites each member of staff by email address.</li>
  <li>Each person registers, then confirms their email address with a link Garage Desk emails them. This proves the address is really theirs.</li>
  <li>At their next sign-in they join the company. The CEO then appoints them to their position, and their menu fills with what the position may do.</li>
</ol>
<div class="note why"><b>Before appointment</b>A person who has joined but holds no position can sign in and do almost nothing. That is correct: access comes from positions (step 2), not from having an account.</div>
<div class="note core"><b>Cradle Core or Garage Desk?</b>This step mixes all three kinds. "A position manages only what lies beneath it and never grants more than it holds" is <span class="kind inh">Inherited from Cradle</span>: the org chart and access services enforce it for every project. Inviting, joining a company and appointing are Cradle's too, but confirming the email is <span class="kind built">Built to Cradle's instructions</span>: Cradle requires a project with several companies to prove an invited address, and leaves the proving to the project. Garage Desk wrote <code>backend/agent/email_verification.py</code> and installs it as Cradle's verifier. The garage day began as <span class="kind own">Garage Desk's own</span> (<code>backend/agent/garage_day.py</code>, written before Cradle had a clock). Cradle v2.1.0 then added an organisation's clock, <code>backend/agent/business_time.py</code>, inherited from Cradle. That is a good example of a project need moving into the platform.</div>`,
      read: [
        { label: "Architecture: Three ways a feature arrives", href: "../architecture.html#kinds" },
        { label: "Foundations: The garage day", href: "../foundations.html#day" },
        { label: "Foundations: Who may change what", href: "../foundations.html#change" },
        { label: "Foundations: How a company is set up", href: "../foundations.html#setup" }
      ],
      hood: [
        { path: "backend/agent/garage_day.py", note: "ZONE_NAME = \"Asia/Colombo\". Code asks this module for today() and for a timestamp's day, never date.today() or SQL's ::date, which follow the machine's or the database session's time zone. The cash-up (services/accounts/cashup.py) uses it to decide which day a payment belongs to." },
        { path: "backend/agent/garage_groups.py", note: "garage_managers carries the _ORG_BENEATH capabilities (org_chart:read, org_position:*, org_holder:* and the org_agent:* set). They manage the chart beneath their own seat; tenant_admins holds everything." },
        { path: "backend/agent/garage_agents.py", note: "apply() runs after the chart is imported: it defines the company's garages and puts the garage restriction on every garage seat. That is set-up step 3's \"with its garage\"." }
      ],
      keyIdea: `<p>Business dates are always Colombo dates. On the chart, a position manages only what lies beneath it and never grants more than it holds. A new company starts with every seat vacant except the CEO's; people are invited, confirm their email, join, and only get access when they're appointed to a position.</p>`,
      checks: [
        { id: "q1", type: "mc", q: "Garage Desk runs on a server in London. A customer pays in Colombo at 01:00 on Tuesday, Colombo time. Which day's cash-up does the payment belong to?",
          options: [
            { t: "Tuesday's: business dates are Colombo dates.", ok: true, why: "Right. Whatever the server's clock says, the garage day is the date in Colombo." },
            { t: "Monday's, because it's still Monday in London.", ok: false, why: "The server's location doesn't matter. Every business date is the date in Colombo." },
            { t: "Whichever day the cashier chooses.", ok: false, why: "The day is decided by the time the payment was taken, in Colombo, not by a person's choice." }
          ] },
        { id: "q2", type: "mc", q: "Priya, Garage Manager — Colombo, wants a second storekeeper's position in her garage. Can she add it?",
          options: [
            { t: "Yes: a garage manager may change the chart beneath their own position, in their own garage.", ok: true, why: "Right. A position manages what lies beneath it. (In the pilot, appointing someone to the new position is done by the CEO.)" },
            { t: "No: only the CEO changes the chart.", ok: false, why: "The CEO may change anything, but a garage manager may also change the chart beneath their own position." },
            { t: "Yes, anywhere in the company.", ok: false, why: "Only beneath her own position, in her own garage. Jaffna is not hers to change." },
            { t: "Only if the System Administrator approves it.", ok: false, why: "No approval step: it's within what her position may change." }
          ] },
        { id: "q3", type: "mc", q: "Priya wants to give a new Colombo position a capability that her own groups don't include. What does the rule say?",
          options: [
            { t: "She can't: a position never grants more than it holds itself.", ok: true, why: "Right. That's the second half of the rule: manage only what lies beneath, and never grant more than you hold." },
            { t: "She can, because the position is beneath hers.", ok: false, why: "Being beneath her lets her manage it, but she can't hand out something she doesn't hold herself." },
            { t: "She can, once, for a trial period.", ok: false, why: "There's no trial exception. You never grant more than you hold." }
          ] },
        { id: "q4", type: "mc", q: "A new mechanic registered, confirmed their email and signed in, but sees almost nothing. What's missing?",
          options: [
            { t: "They haven't been appointed to a position yet.", ok: true, why: "Right. Access comes from positions. Until the CEO appoints them, they have joined but can do almost nothing, and that's correct." },
            { t: "Their account is broken and needs recreating.", ok: false, why: "Nothing is broken: a person with no position is supposed to see almost nothing." },
            { t: "Their email isn't confirmed.", ok: false, why: "They confirmed it, and that is what let them join the company. The appointment is the last step." },
            { t: "Mechanics always have an almost empty menu.", ok: false, why: "A mechanic has six menu entries. An almost empty screen means no position yet." }
          ] },
        { id: "q5", type: "mc", q: "Why does every new person confirm their email address with a link before joining?",
          options: [
            { t: "It proves the address is really theirs.", ok: true, why: "Right. Joining a company is tied to the email the CEO invited, so the address must be proven." },
            { t: "To subscribe them to newsletters.", ok: false, why: "The confirmation link exists to prove ownership of the address the invitation was sent to." },
            { t: "To set their position automatically.", ok: false, why: "The position is set when the CEO appoints them, after they join." }
          ] },
        { id: "qc1", type: "mc", q: "Who built the email confirmation step that a new person goes through before joining?",
          options: [
            { t: "Garage Desk, because Cradle requires a project with several companies to verify invited emails.", ok: true, why: "Right. Cradle states the requirement and does the joining. Garage Desk wrote email_verification.py and installs it as Cradle's verifier. Cradle's hardening audit fails a multi-company project without one." },
            { t: "Cradle Core; every Cradle app gets the same verification email.", ok: false, why: "Cradle leaves proving the address to the project. It only asks whether the address is proven, through the verifier the project installs." },
            { t: "Nobody built it; it comes from the email server.", ok: false, why: "Mailpit only receives the email. Sending the link and checking it is code Garage Desk wrote." }
          ] }
      ]
    }
  ]
});
