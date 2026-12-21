/* Lesson 12 (id l14, kept so that saved progress never shifts): A week with the agents. A simulated
 * week in a company of the learner's own (Decision 103, docs/plans/simulated-weeks.md), played by
 * docs/manual/practice/week.py. Steps marked week: "run" | "day" | "summary" show the learner's week
 * company's sign-ins; see app.js. */
COURSE_LESSON("l14", {
  minutes: 70,
  summary: "A whole week of agent work in a company of your own: what each agent did, what it could not do alone and why, and what you decide.",
  steps: [
    {
      id: "s1",
      title: "Run a simulated week",
      week: "run",
      body: `
<p>So far you've set up each case by hand: one car, one part, one invoice. A real garage is busier. In this lesson Garage Desk plays a <b>whole week</b> in a company of your own, and you look at what happened, as each person who has to deal with it.</p>
<p>Your <b>week company</b> is made beside your practice company, with the same chart, people, agents and starting data, and its own sign-ins (they end in <code>.week</code>). Your practice company, which the other lessons rely on, is never touched.</p>
<p>Three things about how the week is played:</p>
<ul>
  <li><b>The events are scripted.</b> Six cars booked in on Monday, parts running short, customers replying, bills arriving, invoices going overdue, a busy Saturday: the same week for every learner, so this lesson can point at exact things.</li>
  <li><b>The agents are off duty, and the script does their work.</b> Before the week plays, the CEO removes the agents' subscriptions and schedules, so the real AI never acts here. The script then makes each agent's calls <em>through the same gate</em> a live agent's go through. Every limit, rule, approval, gap report and budget is real; only the agent's thinking is scripted. On an agent's page in the week company you'll see no work picked up and no schedules: that is why.</li>
  <li><b>Everything happens today.</b> The days are told in this lesson and in the summary. Where a date matters, it is set the way a person would: an invoice's due date with <b>Change due date</b> and the reason "simulated week". No date is written into the database behind Garage Desk's back.</li>
</ul>
<p>Press <b>Run a simulated week</b> below. Making the company and playing the week takes about ten minutes; you can read on meanwhile. When it's ready, the sign-ins in the next steps become your week company's.</p>`,
      read: [
        { label: "CEO: Watching the agents", href: "../ceo.html#agents" },
        { label: "How it works: The gate, the inbox and budgets", href: "../how-it-works.html#gate" }
      ],
      hood: [
        { path: "docs/manual/practice/week.py", note: "The week: makes the week company with provision.py's steps, takes the agents off duty, then plays each day — people's steps through the API, the agents' through the gate." },
        { path: "docs/manual/practice/week_agents.py", note: "The agents' side: each scripted call goes through the same adapter and gate as a live agent's, with Garage Desk's installable readers standing in for the reply and bill models." },
        { path: "docs/plans/simulated-weeks.md", note: "The nine decisions behind it, taken with the developer one at a time (Decision 103)." }
      ],
      keyIdea: `<p>A simulated week shows the organisation at work, not the AI: the script decides what each agent tries, and Garage Desk's own rules decide what happens to it.</p>`,
      checks: [
        { id: "q1", type: "mc", q: "Why is the week played in a separate week company, not your practice company?",
          options: [
            { t: "The other lessons rely on the practice company's data, and a busy week would change it.", ok: true, why: "Right. Lesson 8, for example, expects COL-00003 to be overdue for a known customer. The week company keeps all that untouched." },
            { t: "A practice company can't hold more than seven jobs.", ok: false, why: "There's no such limit. The reason is keeping the lessons' data as they describe it." },
            { t: "Agents only work in week companies.", ok: false, why: "It's the other way round: in a week company the agents are off duty and the script does their work." }
          ] },
        { id: "q2", type: "mc", q: "If the script does the agents' work, why does it matter that their calls go through the gate?",
          options: [
            { t: "Because then the outcomes are Garage Desk's real ones: limits, rules, approvals and refusals all apply.", ok: true, why: "Right. The script decides what an agent tries; the gate decides what happens. That part is never scripted." },
            { t: "It doesn't: the script could write the results straight into the database.", ok: false, why: "That would show a story, not Garage Desk. Nothing in the week is written behind the gate." },
            { t: "So the agents learn from the week.", ok: false, why: "Nothing is learned here except by you. The gate makes the outcomes real." }
          ] },
        { id: "q3", type: "mc", q: "Why are the week company's agents taken off duty?",
          options: [
            { t: "The practice copy runs with the real AI, which would otherwise wake on every event and act alongside the script.", ok: true, why: "Right. Off duty, the real AI never acts there: the week stays exactly as scripted and costs nothing." },
            { t: "To stop them seeing your practice company.", ok: false, why: "Companies are walled off from each other anyway. Off duty is about the real AI not acting in the week." },
            { t: "Because a stopped agent explains itself better.", ok: false, why: "They aren't stopped: a stopped agent's requests would all say \"stopped\". Off duty means no subscriptions and no schedules." }
          ] }
      ]
    },
    {
      id: "s2",
      title: "Monday and Tuesday: job cards, a gap, and parts",
      week: "day",
      body: `
<p><b>Monday.</b> Kumari books six cars in and checks them in on arrival. <b>Intake</b> drafts each job card and plans its labour from the labour list. One car, Ruwini Silva's Sunny, also needs <b>headlight restoration</b>, which isn't on the labour list. Intake doesn't invent a code: it sends one <b>Missing</b> report to the Service Manager, who keeps the list.</p>
<p><b>Tuesday.</b> Kamal asks the stores for four parts.</p>
<ul>
  <li><b>Parts — Colombo</b> reserves the two that are on the shelf: an oil filter and front brake pads.</li>
  <li>The other two are short. Front brake discs, LKR 32,000: within Parts' limit, so it <b>drafts the order</b>, then asks to <b>send</b> it. Sending reaches outside the company, so the Storekeeper confirms.</li>
  <li>An alternator, LKR 68,000: <b>beyond its limit</b> of LKR 50,000, so even drafting it goes to the Storekeeper.</li>
</ul>
<p>Sunil also orders wiper blades and oil filters for stock himself; their bills arrive on Friday.</p>`,
      tryIt: { as: "dilani@nissan.example, then sunil@nissan.example", do: `<p>As <b>Dilani</b>, open <b>Inbox</b>: find "Headlight restoration is not on the labour list". It names the job; nothing was guessed.</p><p>As <b>Sunil</b>, open <b>Inbox</b>. Open the request to send the LKR 32,000 order and read <b>Why this is asking you</b>. Then open the alternator request and compare: one is about reaching outside, the other about the limit. Decide nothing yet if you like; they'll still be there.</p>` },
      read: [
        { label: "Storekeeper: Your agent, Parts", href: "../storekeeper.html#agent" },
        { label: "CEO: Why this is asking you", href: "../ceo.html#i-why" }
      ],
      hood: [
        { path: "backend/agent/garage_agents.py", note: "Parts' limit: facts.po_value <= 50000 on purchase_order:draft, and purchase_order:send always asks (preauthorizable=False)." }
      ],
      keyIdea: `<p>Two requests from the same agent can ask for different reasons. "Why this is asking you" tells them apart: one reaches outside the company, the other is beyond a limit.</p>`,
      checks: [
        { id: "q1", type: "mc", q: "Why did the LKR 32,000 order still come to Sunil, when it was within Parts' limit?",
          options: [
            { t: "Drafting was within the limit, but sending an order reaches outside the company, and a person always confirms that.", ok: true, why: "Right. The limit is on drafting. Sending is external and is never pre-approved (Decision 62)." },
            { t: "Because Parts has used up its budget.", ok: false, why: "Nothing in the week reaches a budget. The send asked because it is external." },
            { t: "Because the supplier is new.", ok: false, why: "Lanka Auto Parts is the usual supplier. Sending any order asks a person." }
          ] },
        { id: "q2", type: "mc", q: "What did Intake do about headlight restoration?",
          options: [
            { t: "Sent one Missing report to the Service Manager, who keeps the labour list.", ok: true, why: "Right. A gap goes once to whoever owns it, and is counted if hit again." },
            { t: "Planned it under the nearest code on the list.", ok: false, why: "That's exactly what an agent must not do: it would be priced and invoiced wrongly." },
            { t: "Left the job card blank.", ok: false, why: "It drafted the card and planned what it could; only the missing operation was reported." }
          ] }
      ]
    },
    {
      id: "s3",
      title: "Wednesday and Thursday: customers, and what goes without asking",
      week: "day",
      body: `
<p><b>Wednesday.</b> Kumari prices the six estimates; three customers agree at the counter. For the other three, <b>Customer Comms</b> asks to text the customer for their yes. A text reaches outside, so all three wait for Dilani; she approves them and they go as her.</p>
<ul>
  <li>Asanka Bandara replies "YES go ahead". It's read as a clear yes, so Customer Comms records the approval.</li>
  <li>Dilrukshi Perera replies "how much for just the pads?" That is not a yes. Customer Comms doesn't guess: it asks Dilani.</li>
</ul>
<p>(Reading a reply normally uses a small AI model. In the week, the script supplies its readings through Garage Desk's own reply reader.)</p>
<p><b>Thursday.</b> Four cars are finished. Customer Comms sends the <b>"your car is ready"</b> email by itself, <b>without asking</b>: it's the one message always pre-approved. Suresh Kumar has no email address, so it asks to text him instead, which does need Dilani, and reports his missing email.</p>`,
      tryIt: { as: "dilani@nissan.example", do: `<p>Open <b>Inbox</b>. Find the question about "how much for just the pads?" and answer it in the conversation (say, that Kumari will call them with the price for the pads alone). Find the request to text Suresh Kumar, and the Missing report for his email.</p><p>Then open <b>Messages</b>: the three "car ready" emails are there, sent without anyone approving them.</p>` },
      read: [
        { label: "Service Advisor: Extra work, and the customer's yes", href: "../advisor.html#s-extra" },
        { label: "CEO: When an agent cannot act", href: "../ceo.html#cant" }
      ],
      hood: [
        { path: "backend/agent/services/messaging/inbound.py", note: "A text approval is recorded only for a reply read as a clear yes; the rule is in code, not left to the agent." }
      ],
      keyIdea: `<p>Only a clear yes becomes an approval. Anything else turns into a question for a person, and the agent says so instead of guessing.</p>`,
      checks: [
        { id: "q1", type: "mc", q: "Why did \"how much for just the pads?\" go to Dilani instead of being recorded?",
          options: [
            { t: "Only a reply read as a clear yes can be recorded as approval; anything else waits for a person.", ok: true, why: "Right. It's a question about price, not a yes, so the agent asked." },
            { t: "Because the customer has no email.", ok: false, why: "That's Suresh Kumar, on Thursday. Dilrukshi's reply simply wasn't a yes." },
            { t: "Because Customer Comms may not read texts.", ok: false, why: "It may read them. It may only record a clear yes." }
          ] },
        { id: "q2", type: "mc", q: "Why did the \"car ready\" emails go without anyone approving them?",
          options: [
            { t: "That one message is always pre-approved for Customer Comms; every other customer message asks.", ok: true, why: "Right. The CEO pre-authorized it when the company was set up." },
            { t: "Because it was Thursday.", ok: false, why: "Days don't matter. The \"car ready\" email is pre-approved." },
            { t: "Because Dilani approved them in advance.", ok: false, why: "Nobody approved them: pre-approved means no request is raised at all." }
          ] }
      ]
    },
    {
      id: "s4",
      title: "Friday and Saturday: a bill that doesn't match, and teaching an agent",
      week: "day",
      body: `
<p><b>Friday.</b> Three invoices are issued; two customers pay and collect their cars. Sunil uploads the supplier's two bills, and <b>Parts</b> reads them.</p>
<ul>
  <li>The wiper blades bill matches its order, so Parts records it.</li>
  <li>The oil filter bill is <b>LKR 2,700 more</b> than its order. Garage Desk refuses to record it ("this bill does not reconcile — a person must check it"), so Parts asks Sunil what to do.</li>
</ul>
<p><b>Saturday.</b> A busy morning: eight walk-ins, and Intake drafts their cards. <b>Customer Care</b> asks to send follow-ups to the two customers who collected their cars. One of them has <b>two spelling mistakes</b>. That one is for you.</p>`,
      tryIt: { as: "sunil@nissan.example, then dilani@nissan.example", do: `<p>As <b>Sunil</b>, find Parts' question about the bill in <b>Inbox</b>, and look at <b>Supplier bills</b>: one recorded, one not.</p><p>As <b>Dilani</b>, open Customer Care's follow-up with the spelling mistakes ("chosing", "runing"). Tap <b>Correct…</b>, fix only those two words, and leave the rest, including "(written with our assistant)". Leave <b>Teach the agent this</b> ticked and save. The request says <b>Learned from your edit</b>.</p>` },
      read: [
        { label: "CEO: Teaching an agent by correcting it", href: "../ceo.html#i-teach" },
        { label: "Storekeeper: Your agent, Parts", href: "../storekeeper.html#agent" }
      ],
      hood: [
        { path: "backend/agent/services/payables/bills.py", note: "record_bill refuses, with every reason, a bill that doesn't reconcile with its order: the check is in code." }
      ],
      keyIdea: `<p>A refusal from Garage Desk becomes a question from the agent, and a correction from you becomes a lesson for the agent. Either way, a person decides what the rules can't.</p>`,
      checks: [
        { id: "q1", type: "mc", q: "Why didn't Parts record the second bill?",
          options: [
            { t: "Garage Desk refused it: the bill is LKR 2,700 more than its order, so a person must check it.", ok: true, why: "Right. The check is in code, and the agent then asked the Storekeeper." },
            { t: "Parts may not record bills.", ok: false, why: "It may, and it recorded the first one. The second didn't reconcile." },
            { t: "The bill had no number.", ok: false, why: "It had one. The problem was the total." }
          ] },
        { id: "q2", type: "mc", q: "When you correct the follow-up, why change only the two misspelt words?",
          options: [
            { t: "The agent learns exactly what you changed; retyping it all could teach it something you didn't mean.", ok: true, why: "Right. Delete the \"written with our assistant\" line, for example, and it learns to leave that out." },
            { t: "Because a correction may only change two words.", ok: false, why: "There's no such limit. Change only what is wrong, because the change is the lesson." },
            { t: "Because the email can't be changed after it is sent.", ok: false, why: "It hasn't been sent: it waits for your decision." }
          ] }
      ]
    },
    {
      id: "s5",
      title: "Sunday and next Monday: a rule, and a request that moves up",
      week: "day",
      body: `
<p><b>Sunday.</b> <b>Receivables</b> looks at overdue invoices. (The week sets them up as Anoma would: COL-00004 is moved back to 20 days overdue, COL-00003 to 10, each with the reason "simulated week".)</p>
<ul>
  <li><b>COL-00004, 20 days overdue</b>, no reminder in the last 7 days: the CEO's <b>reminder rule</b> holds, so the reminder goes <b>without asking</b>, and the invoice's history says so.</li>
  <li><b>COL-00003, 10 days overdue</b>: under the rule's 14 days, so it asks Anoma, the Finance Officer.</li>
</ul>
<p>That second request was raised with a waiting time of <b>one hour</b> instead of 24 (the shortest Garage Desk allows; set back straight after). If nobody decides it, an hour after your week was played Garage Desk moves it up to the CEO, marked overdue: the same thing that happens after 24 hours in a real week.</p>
<p><b>Next Monday.</b> <b>Operations Watch</b> puts its morning summary in the System Administrator's inbox: what waits, what is over a limit, what is missing.</p>`,
      tryIt: { as: "ceo@nissan.example, then ruwan@nissan.example", do: `<p>As the <b>CEO</b>, open <b>Invoices &amp; receivables</b>, then COL-00004, and find the reminder in its history: "without asking, under the rule … set by …". Then open <b>My agents → Receivables</b> and read the rule under <b>What it may do</b>.</p><p>As <b>Ruwan</b>, the System Administrator, read Operations Watch's summary in <b>Inbox</b>.</p>` },
      read: [
        { label: "CEO: Rules", href: "../ceo.html#rule" },
        { label: "CEO: Why requests reach you", href: "../ceo.html#i-up" },
        { label: "Finance Officer: Your agent, Receivables", href: "../finance.html#agent" }
      ],
      hood: [
        { path: "backend/agent/services/accounts/receivables.py", note: "The two facts the reminder rule reads: days_overdue and reminders_in_last_7_days." }
      ],
      keyIdea: `<p>A rule lets routine work go on its own and leaves the rest to a person; a deadline makes sure that person, or the one above, always sees it.</p>`,
      checks: [
        { id: "q1", type: "mc", q: "Why did COL-00004's reminder go without asking, but not COL-00003's?",
          options: [
            { t: "COL-00004 is more than 14 days overdue with no recent reminder, so the rule holds; COL-00003 is only 10 days overdue.", ok: true, why: "Right. Both parts of the rule must hold, and for COL-00003 the first doesn't." },
            { t: "COL-00004 belongs to a regular customer.", ok: false, why: "The rule doesn't look at the customer. It looks at days overdue and recent reminders." },
            { t: "Anoma approved COL-00004's in advance.", ok: false, why: "Nobody approved it: under the rule, no request is raised." }
          ] },
        { id: "q2", type: "mc", q: "What happens to COL-00003's request if Anoma doesn't decide it?",
          options: [
            { t: "After its waiting time, Garage Desk moves it to the seat above, the CEO, marked overdue.", ok: true, why: "Right. In the week that's one hour; normally it's 24." },
            { t: "It is sent automatically.", ok: false, why: "An undecided request never runs by itself. It moves up to someone who can decide." },
            { t: "It is deleted.", ok: false, why: "Nothing is deleted. It moves up the chart." }
          ] }
      ]
    },
    {
      id: "s6",
      title: "The end of the week",
      week: "summary",
      body: `
<p>Here is your week, as it played: what each agent did, what it could not do alone and why, and who it waited on. Below it, read live from your week company: what still waits on people now, and whether the one-hour request has moved up to the CEO yet.</p>
<p>Notice the pattern. The agents did most of the routine work by themselves (job cards, reservations, a clear yes, the "car ready" emails, a reminder under a rule). What came to people was exactly what the rules say a person must decide: anything outside the company, anything over a limit, anything unclear, and anything missing.</p>`,
      read: [
        { label: "CEO: Watching the agents", href: "../ceo.html#agents" },
        { label: "Reference: Every rule", href: "../reference.html#r-always" }
      ],
      hood: [
        { path: "docs/manual/course/server/course_server.py", note: "week_summary(): the events the week recorded as it played, then the live state read through the API as the week company's people." }
      ],
      keyIdea: `<p>The point of a week with the agents isn't how much they did. It's that everything they couldn't do alone reached the right person, with the reason.</p>`,
      checks: [
        { id: "q1", type: "mc", q: "Which of these did no person have to approve during the week?",
          options: [
            { t: "The \"car ready\" emails and COL-00004's reminder.", ok: true, why: "Right. One is always pre-approved, the other went under the reminder rule." },
            { t: "The texts asking customers to approve their estimates.", ok: false, why: "Those reached outside the company, so Dilani approved them." },
            { t: "The alternator order.", ok: false, why: "That was beyond Parts' limit, so it went to the Storekeeper." }
          ] },
        { id: "q2", type: "mc", q: "What does the end-of-week picture tell a manager most?",
          options: [
            { t: "Where people were needed and why: outside the company, over a limit, unclear, or missing.", ok: true, why: "Right. That's what to watch, and what a rule or a fix to the data could reduce next week." },
            { t: "How clever the agents are.", ok: false, why: "In this week the agents' thinking was scripted. The picture is about the organisation." },
            { t: "Which person worked hardest.", ok: false, why: "It shows what reached people and why, not who was busiest." }
          ] }
      ]
    }
  ]
});
