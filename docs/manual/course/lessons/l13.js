/* Lesson 14 (id l13): Architecture — Cradle Core and Garage Desk. Content from the manual's Part 8
 * (architecture.html), CLAUDE.md, docs/decisions (Decision 88, CRADLE-DECISIONS #58, #67, #75) and
 * a file-by-file comparison of Cradle v2.1.0 (4a743eb) with Garage Desk on 14 October 2026.
 * See lessons.js for the step shape. */
COURSE_LESSON("l13", {
  minutes: 65,
  summary: "Garage Desk is built on Cradle. What each layer owns, how the application plugs into the platform, one request through both, and how Cradle's changes arrive.",
  steps: [
    {
      id: "s1",
      title: "Two layers: a platform and an application",
      body: `
<p>Everything you have used in this course runs on two layers, kept in two repositories.</p>
<ul>
  <li><b>Cradle Core</b> is the platform. It is a template for <b>Hipo Agent</b> products, where people and AI agents work side by side under one set of rules. It knows nothing about cars. It knows about people, positions on a chart, groups and what they may do, agents that hold seats, an inbox for approvals, business events, an audit trail, and an agent's memory.</li>
  <li><b>Garage Desk</b> is the application. It started as a copy of Cradle v2.0.0 and added the garage: customers, vehicles, job cards, estimates, parts, invoices, cash-ups, supplier bills.</li>
</ul>
<p>The split is real and measurable. Cradle v2.1.0 has <b>626</b> files, and every one is in Garage Desk. Garage Desk adds <b>440</b> files of its own, and changed only <b>20</b> of Cradle's.</p>
<div class="layers">
  <div class="l-app"><b>Garage Desk's domain</b>Jobs, parts, money: screens, services, tables.</div>
  <div class="l-seam"><b>The seams Cradle leaves open</b>AGENT.md, role.py, the seed, groups, charts, agent seats, toolkits, routes, the theme.</div>
  <div class="l-core"><b>Cradle Core</b>Authorization, events and audit, the chart, agent seats, the inbox, the agent runtime, sign-in.</div>
  <div class="l-ext"><b>Outside both</b>PostgreSQL, HippoDb, the language model, the mail server.</div>
</div>
<div class="note why"><b>Why two layers</b>Who may do what, what an agent may do alone and what must be traced are the hardest things to get right, and every product needs them. Cradle gets them right once. Garage Desk is Cradle's readiness pilot: built to prove that, and to find what was missing.</div>`,
      read: [
        { label: "Architecture: Two layers", href: "../architecture.html#layers" }
      ],
      hood: [
        { path: "CLAUDE.md", note: "Cradle's instructions to whoever builds on it: the BRD interview, the development plan, the locked decisions (HippoDb is the only memory store, the service layer is the only permission check, every capability is declared). Garage Desk follows them; it does not rewrite them." },
        { path: "AGENT.md", note: "Garage Desk's own requirements. Its front matter says cradle_version: v2.1.0, the Cradle release this project now stands on." }
      ],
      keyIdea: `<p>Cradle answers "may this happen, and who must know?" Garage Desk answers "what happens to the car and the money?"</p>`,
      checks: [
        { id: "q1", type: "mc", q: "Which of these does Cradle Core know about?",
          options: [
            { t: "Job cards and estimates", ok: false, why: "Those are the garage's domain, so they are Garage Desk's own. Cradle has never heard of a car." },
            { t: "Positions on an organisation chart and what each may do", ok: true, why: "Right. The chart, groups and capabilities are Cradle's; every product built on it has them." },
            { t: "The cash-up", ok: false, why: "Counting the till is a garage's business, so it is Garage Desk's own (services/accounts/)." }
          ] },
        { id: "q2", type: "mc", q: "Garage Desk contains all 626 of Cradle's files but has changed only 20 of them. What does that tell you?",
          options: [
            { t: "Garage Desk barely uses Cradle.", ok: false, why: "It uses all of it: every one of the 626 files is there and running. It just doesn't rewrite them." },
            { t: "Garage Desk builds on Cradle by adding its own files, and changes Cradle's only where Cradle expects it to.", ok: true, why: "Right. 440 new files carry the garage; the 20 changed ones are the seams Cradle leaves for a project (AGENT.md, role.py, the theme…)." },
            { t: "Cradle copied Garage Desk's files.", ok: false, why: "It is the other way round: Garage Desk started as a copy of Cradle v2.0.0." }
          ] }
      ]
    },
    {
      id: "s2",
      title: "Three ways a feature arrives",
      body: `
<p>Every feature of Garage Desk reaches it in one of three ways. You have seen these labels in the notes along the course.</p>
<div class="tbl"><table>
  <thead><tr><th>Label</th><th>Meaning</th><th>Example you've used</th></tr></thead>
  <tbody>
    <tr><td><span class="kind inh">Inherited from Cradle</span></td><td>Cradle's code, used as it is.</td><td>The refusal Kamal gets when he tries something his seat doesn't hold, and the audit entry it leaves.</td></tr>
    <tr><td><span class="kind built">Built to Cradle's instructions</span></td><td>Cradle supplies the mechanism, format or guide; Garage Desk builds the concrete thing.</td><td>The <i>advisors</i> group, which hides <code>stock.cost_price</code>. The Org chart editor. The Inbox screen.</td></tr>
    <tr><td><span class="kind own">Garage Desk's own</span></td><td>The domain. Cradle doesn't know it exists.</td><td>The invoice that can never be changed. The cash-up count by note and coin.</td></tr>
  </tbody>
</table></div>
<p>The middle kind surprises most developers. <b>Cradle ships only three pages</b>: Chat, Sign-in and Register. Every other screen in Garage Desk, including Groups, People, Org chart, My agents, Inbox and How work moves, was built by Garage Desk, following Cradle's written guides and using Cradle's building blocks:</p>
<ul>
  <li><code>RequireCapability</code> and the <code>useCan</code> hook: show a page or button only if the seat holds the capability;</li>
  <li><code>SeatGate</code>: the "Acting as" seat choice;</li>
  <li><code>Refusal</code>: shows why Cradle refused;</li>
  <li><code>CaseRef</code> and <code>ProposalCard</code>: a link to a case, and an agent's proposal to accept.</li>
</ul>
<div class="note"><b>How to tell, in the code</b>Is the file in Cradle? <code>git ls-tree -r --name-only 4a743eb</code>. Did Garage Desk change it? <code>git diff 4a743eb HEAD -- &lt;path&gt;</code>. Where does it come from? Cradle's modules say <code>DERIVED FROM docs/reference/…</code>; Garage Desk's say <code>DERIVED FROM AGENT.md §…</code>.</div>`,
      read: [
        { label: "Architecture: Three ways a feature arrives", href: "../architecture.html#kinds" },
        { label: "Architecture: Every feature, by origin", href: "../architecture.html#features" }
      ],
      hood: [
        { path: "docs/guides/AUTHZ-FRONTEND.md", note: "Cradle's guide to the access screens a project builds: My access, Groups, Group detail, People, Capabilities, Events. Garage Desk built the first four from it." },
        { path: "docs/guides/VIRTUAL-EMPLOYEES-FRONTEND.md", note: "Cradle's guide to the chart editor, My agents, the agent page, the inbox and the process views. \"The template ships building blocks, not screens.\"" },
        { path: "frontend/src/components/RequireCapability.tsx", note: "A Cradle building block. App.tsx wraps every Garage Desk route in it, for example <RequireCapability capability=\"job:list\"><JobBoard /></RequireCapability>." }
      ],
      keyIdea: `<p>A screen being Garage Desk's does not make the rule behind it Garage Desk's. The Groups page is Garage Desk's; groups, and what a group may hide, are Cradle's.</p>`,
      checks: [
        { id: "q1", type: "mc", q: "Which kind is the Inbox screen, where a supervisor approves what an agent asked?",
          options: [
            { t: "Inherited from Cradle", ok: false, why: "Cradle supplies the inbox itself (items, the risk gate, escalation) but ships no Inbox screen. Garage Desk built it." },
            { t: "Built to Cradle's instructions", ok: true, why: "Right. Cradle's inbox service and its frontend guide, and Garage Desk's screen on top." },
            { t: "Garage Desk's own", ok: false, why: "Approvals aren't about the garage. The mechanism is Cradle's; only the screen is Garage Desk's." }
          ] },
        { id: "q2", type: "mc", q: "The advisors group hides stock.cost_price. Which kind is that?",
          options: [
            { t: "Inherited from Cradle", ok: false, why: "Cradle supplies hidden columns, but it doesn't know what a cost price is, or who should not see one." },
            { t: "Built to Cradle's instructions", ok: true, why: "Right. The mechanism (denied columns on a group) is Cradle's; the decision and the group are Garage Desk's data (garage_groups.py)." },
            { t: "Garage Desk's own", ok: false, why: "The decision is Garage Desk's, but the hiding is done by Cradle's machinery, so it's built on Cradle, not alone." }
          ] },
        { id: "q3", type: "mc", q: "Which pages does Cradle ship ready-made?",
          options: [
            { t: "Chat, Sign-in and Register", ok: true, why: "Right. Every other page was built by Garage Desk." },
            { t: "Every page in the left menu", ok: false, why: "The menu's pages (Job board, Groups, Org chart…) were all built by Garage Desk." },
            { t: "The access pages: Groups, People and Invitations", ok: false, why: "Cradle describes them in AUTHZ-FRONTEND.md; Garage Desk built them." }
          ] }
      ]
    },
    {
      id: "s3",
      title: "Where Garage Desk plugs in",
      body: `
<p>A project never reaches into Cradle's code to change how it works. It plugs into places Cradle leaves open.</p>
<p><b>New files that Cradle finds by itself:</b></p>
<ul>
  <li><b>Routes and toolkits by folder</b> (CRADLE-DECISIONS #67). Drop <code>job_routes.py</code> into <code>agent/routes/</code> or <code>workshop.py</code> into <code>agent/toolkits/</code>, and Cradle mounts the API and offers the tools. No Cradle file changes.</li>
  <li><b>Migrations in their own folder</b> (#58). Cradle's are <code>migrations/0001…</code>; Garage Desk's are <code>migrations/project/0001…</code>, recorded as <code>project:NNNN</code>. Cradle's run first. The numbers never collide.</li>
  <li><b>A decorator makes a capability.</b> <code>@requires("job:check_in", risk="write")</code> on a Garage Desk function is all Cradle needs to check it, trace it, emit its events and allow an agent to be delegated it.</li>
  <li><b>Groups, charts and agent seats are data.</b> Garage Desk describes them (<code>garage_groups.py</code>, <code>org_templates/garagedesk_nissan.json</code>, <code>garage_agents.py</code>) and applies them through Cradle's admin services, as an administrator would in the app.</li>
  <li><b>Hooks Cradle asks for.</b> Cradle requires a multi-company product to verify an invited person's email; Garage Desk's <code>email_verification.py</code> installs that check.</li>
</ul>
<p><b>Cradle files a project is meant to change.</b> The 20 Garage Desk changed are all of this sort: <code>AGENT.md</code>, <code>role.py</code> and the seed, <code>App.tsx</code> (to register its screens), the theme files, the Sign-in and Register look, the Docker stack's name, extra libraries, and the generated <code>registry.json</code>.</p>`,
      read: [
        { label: "Architecture: Where Garage Desk plugs in", href: "../architecture.html#seams" }
      ],
      hood: [
        { path: "backend/agent/discovery.py", note: "Cradle's: finds a project's routers in agent/routes/ and its toolkits in agent/toolkits/ by folder (#67)." },
        { path: "backend/agent/migrations/project", note: "Garage Desk's eight migrations, 0001_workshop to 0008_entered_bills. migrate.py runs Cradle's first, then these." },
        { path: "backend/agent/toolkits/adapter.py", note: "Cradle's: turns a capability into an agent tool, offered only when the agent's seat holds it. Garage Desk's toolkits/*.py list which of its services become tools." }
      ],
      keyIdea: `<p>Cradle leaves seams so a project never edits Cradle's code: routes and toolkits found by folder, migrations numbered apart (Cradle added 0019 without touching project:0008), capabilities made by a decorator, and set-up written as data.</p>`,
      checks: [
        { id: "q1", type: "mc", q: "Garage Desk adds a new API file, routes/garage_routes.py. Which Cradle file must it edit to mount it?",
          options: [
            { t: "server.py", ok: false, why: "Not since #67: Cradle finds a project's routes by folder, so server.py stays Cradle's and untouched." },
            { t: "None: Cradle finds it in agent/routes/ by itself", ok: true, why: "Right. agent/discovery.py mounts every project router in the folder." },
            { t: "registry.json", ok: false, why: "registry.json lists capabilities and is generated, never edited by hand. Routes aren't registered there." }
          ] },
        { id: "q2", type: "mc", q: "Cradle v2.1.1 adds a migration. Why can't it collide with Garage Desk's migrations?",
          options: [
            { t: "Cradle's are numbered in migrations/, Garage Desk's in migrations/project/ and recorded as project:NNNN.", ok: true, why: "Right. Two folders, two number sequences (#58). Cradle's run first, then the project's." },
            { t: "Garage Desk never adds migrations.", ok: false, why: "It has eight, in migrations/project/." },
            { t: "Cradle checks Garage Desk's numbers before choosing one.", ok: false, why: "Cradle can't see any project. The separate folders are what keep them apart." }
          ] },
        { id: "q3", type: "mc", q: "What turns a Garage Desk function into something Cradle checks, traces and lets an agent use?",
          options: [
            { t: "Listing it in AGENT.md", ok: false, why: "AGENT.md says it should exist, but code isn't read from the document." },
            { t: "The @requires decorator on it", ok: true, why: "Right. @requires declares the capability and its risk; Cradle does the rest. make register-functions then records it in registry.json." },
            { t: "Adding a screen for it", ok: false, why: "Screens are optional. An agent can use a capability that has no screen at all." }
          ] }
      ]
    },
    {
      id: "s4",
      title: "One check-in, through both layers",
      body: `
<p>Kumari checks in a car. Watch it cross the layers:</p>
<ol>
  <li><span class="kind built">Built</span> The <b>Check in</b> button on the vehicle page is Garage Desk's. It shows because Cradle's <code>useCan("job:check_in")</code> says her seat holds it.</li>
  <li><span class="kind own">Own</span> It calls <code>POST /api/jobs</code>, a thin Garage Desk route.</li>
  <li><span class="kind inh">Inherited</span> Cradle's <code>get_principal</code> works out who is calling: Kumari, in her Service Advisor seat.</li>
  <li><span class="kind inh">Inherited</span> Cradle's <code>@requires("job:check_in")</code> checks the seat holds it; <code>@transactional</code> makes it one transaction.</li>
  <li><span class="kind own">Own</span> Garage Desk's <code>check_in</code> opens the job card. Its queries apply her <code>garage = colombo</code> restriction using Cradle's tools.</li>
  <li><span class="kind inh">Inherited</span> On commit, Cradle emits <code>job.check_in.succeeded</code>, the audit log records it, and the case journal adds a line.</li>
  <li><span class="kind built">Built</span> The Intake agent's seat is subscribed to that event (Garage Desk's <code>garage_agents.py</code>); Cradle wakes it and runs it, offering only the tools it was delegated.</li>
</ol>
<div class="note why"><b>The pattern</b>Garage Desk decides <em>what</em> happens. Cradle decides <em>whether it may</em>, records <em>that it did</em>, and tells <em>whoever is listening</em>. A person and an agent pass the same gate.</div>`,
      tryIt: {
        do: `<ol>
  <li><b>ceo@nissan.example:</b> open <b>Job board</b> and any job. Under the job, find "Everything done on this job, by people and agents:" and click its case link.</li>
  <li>Read the history. Each line names a <b>capability</b>, such as <code>job:check_in</code> or <code>job:draft</code>, the seat that used it, and whether a person or an agent did.</li>
</ol>
<p><i>What to see:</i> the page is Garage Desk's, but every line in it is Cradle's case journal. The names are exactly the strings in Garage Desk's <code>@requires(…)</code> decorators. If anyone was refused on this job, the refusals are listed too, again by Cradle. Nothing changes, so this is safe to repeat.</p>`
      },
      read: [
        { label: "Architecture: One check-in, through both layers", href: "../architecture.html#request" }
      ],
      hood: [
        { path: "backend/agent/routes/job_routes.py", note: "Garage Desk's thin route: POST /api/jobs takes the principal from Cradle's get_principal and calls services/workshop check_in. No permission check of its own; that would be a second gate, which Cradle forbids." },
        { path: "backend/agent/services/workshop/jobs.py", note: "@requires(\"job:check_in\", risk=\"write\", …) on check_in. The decorator is Cradle's; the function is Garage Desk's." },
        { path: "backend/agent/services/workshop/_scope.py", note: "Garage Desk's: applies the caller's row filter and hidden columns in every workshop query, with Cradle's compile_filter and project." },
        { path: "backend/agent/garage_agents.py", note: "The Intake seat: Subscription(\"booking.create.succeeded\") and Subscription(\"job.check_in.succeeded\"). Garage Desk's data, Cradle's subscriptions." }
      ],
      keyIdea: `<p>Kumari's button and the Intake agent's tool call the same Garage Desk service, and that service carries Cradle's @requires. There is only one gate.</p>`,
      checks: [
        { id: "q1", type: "mc", q: "Who emits the event job.check_in.succeeded?",
          options: [
            { t: "Garage Desk's check_in function, at its last line", ok: false, why: "The function never emits anything itself. The @requires around it does, after the transaction commits." },
            { t: "Cradle, through @requires, once the transaction commits", ok: true, why: "Right. Authorizing and emitting are the same aspect, so nothing is authorized without being traced." },
            { t: "The screen, after the button's request succeeds", ok: false, why: "A screen can't emit business events. An agent wakes on the event whether the check-in came from a screen or from another agent." }
          ] },
        { id: "q2", type: "mc", q: "Intake, an agent, drafts a job card with the tool job:draft. Which check does it go through?",
          options: [
            { t: "A separate agent check in the toolkit", ok: false, why: "There is no separate check. The tool calls the same service, behind the same @requires, as a person would." },
            { t: "The same @requires as a person, with its own seat's capabilities", ok: true, why: "Right. Cradle's adapter makes the agent a principal from its seat, and the same gate applies." },
            { t: "None: agents are trusted", ok: false, why: "Cradle trusts no agent: its tools come only from what its seat was delegated, and risky calls go to the inbox." }
          ] },
        { id: "q3", type: "mc", q: "In the case page, whose are the page and whose are its lines?",
          options: [
            { t: "Both Cradle's", ok: false, why: "Cradle ships no case page; Garage Desk built it from Cradle's guide." },
            { t: "Both Garage Desk's", ok: false, why: "The lines come from Cradle's case journal; Garage Desk only shows them." },
            { t: "The page is Garage Desk's; the lines are Cradle's case journal", ok: true, why: "Right: built on inherited. That is the most common shape in Garage Desk." }
          ] }
      ]
    },
    {
      id: "s5",
      title: "AGENT.md, the decision logs and upgrades",
      body: `
<p><b>AGENT.md is the contract.</b> Cradle defines its skeleton (<code>docs/templates/agent-md-template.md</code>, checked by <code>make audit-agent-md</code>); Garage Desk fills it in. Code is derived from it and says from where, and a change to it ships with its code.</p>
<p><b>Two decision logs, never mixed:</b> <code>docs/decisions/CRADLE-DECISIONS.md</code> is Cradle's, cited as "CRADLE-DECISIONS #N"; Garage Desk reads it and never writes it. <code>docs/decisions/DECISIONS.md</code> is Garage Desk's own, numbered from 1. Plans are kept apart the same way (#75): Cradle's in <code>docs/plans/cradle/</code>, Garage Desk's in <code>docs/plans/</code>.</p>
<p><b>Cradle keeps changing, and Garage Desk takes the changes with git</b> (Decision 88):</p>
<ol>
  <li>Cradle's repository is a read-only source: <code>git remote add cradle …</code>. A fetch never writes to Cradle.</li>
  <li>Each Cradle commit is applied on an upgrade branch with <code>git cherry-pick -x &lt;hash&gt;</code>. A file Garage Desk changed shows a conflict instead of being overwritten, and <code>-x</code> records which Cradle commit it was.</li>
  <li>Conflicts: Garage Desk's content stays in its files, Cradle's side wins in Cradle's files, <code>registry.json</code> is regenerated. A surprise conflict in a Cradle file is <i>drift</i>, reported to Cradle.</li>
  <li>Checks and the full test suite run on the branch, then it is merged.</li>
</ol>
<p>The v2.1.0 upgrade on 14 October 2026 was the first done this way. The only conflicts were at the seams: the Docker stack's name and AGENT.md's front matter.</p>`,
      read: [
        { label: "Architecture: AGENT.md, the contract", href: "../architecture.html#brd" },
        { label: "Architecture: How Cradle changes reach Garage Desk", href: "../architecture.html#upgrade" }
      ],
      hood: [
        { path: "docs/decisions/CRADLE-DECISIONS.md", note: "Cradle's own log. #67 routes by folder, #58 project migrations, #75 plans folder, #76 an approved outside call runs with nothing held." },
        { path: "docs/decisions/DECISIONS.md", note: "Garage Desk's own log. Decision 88 records the git upgrade method." },
        { path: "docs/guides/UPGRADING-CRADLE.md", note: "Cradle's upgrade guide, which now describes the git method too (Cradle #77)." }
      ],
      keyIdea: `<p>Copying a file overwrites whatever the project changed in it, silently. A three-way merge shows the change as a conflict, so nothing is lost without someone deciding.</p>`,
      checks: [
        { id: "q1", type: "mc", q: "A Garage Desk developer decides something about cash-ups. Where is it recorded?",
          options: [
            { t: "docs/decisions/DECISIONS.md", ok: true, why: "Right. It is Garage Desk's own decision, in Garage Desk's own log." },
            { t: "docs/decisions/CRADLE-DECISIONS.md", ok: false, why: "That log is Cradle's. Garage Desk reads it and never writes to it, and an upgrade replaces it." },
            { t: "Nowhere: decisions go in commit messages", ok: false, why: "Commit messages explain the why, but every decision also gets a numbered row in the project's log." }
          ] },
        { id: "q2", type: "mc", q: "During an upgrade, a Cradle file that Garage Desk never meant to change conflicts. What do you do?",
          options: [
            { t: "Take Garage Desk's side, to be safe", ok: false, why: "In a Cradle file Cradle's side wins. And an unexpected conflict means something changed that shouldn't have." },
            { t: "Stop and report it to Cradle as drift", ok: true, why: "Right. Someone changed a Cradle file outside a seam; that needs looking at before going on." },
            { t: "Delete the file and fetch it again", ok: false, why: "That would hide the problem rather than find it." }
          ] },
        { id: "q3", type: "mc", q: "Why does Garage Desk take Cradle's changes with git cherry-pick rather than copying files over?",
          options: [
            { t: "It is faster.", ok: false, why: "Speed isn't the reason. Safety is." },
            { t: "A file Garage Desk changed shows a conflict instead of being silently overwritten, and the log records which Cradle commit was taken.", ok: true, why: "Right. That is Decision 88's reasoning." },
            { t: "Copying files would change Cradle's repository.", ok: false, why: "Copying reads from Cradle too. The danger is to Garage Desk's own changes." }
          ] }
      ]
    },
    {
      id: "s6",
      title: "Whose gap is it?",
      body: `
<p>Building a real product on a platform is how the platform's gaps show. The rules:</p>
<ul>
  <li>Garage Desk <b>never edits Cradle's repository</b>. A gap in Cradle becomes a <b>finding</b> (F1, F2 …) sent to Cradle's maintainers, with evidence.</li>
  <li>Cradle <b>never edits Garage Desk</b>. It ships a commit; the project decides when to take it.</li>
  <li><b>No workarounds in the project</b> for something that belongs in Cradle. A workaround would hide the gap from every other product built on Cradle.</li>
  <li>Garage Desk never bypasses Cradle's gate: no second permission check in a route, no grant except through a group, no event listener outside Cradle's bus (<code>make audit</code> Task 9 checks).</li>
</ul>
<p>Some found while you were learning, and what became of them:</p>
<div class="tbl"><table>
  <thead><tr><th>What you noticed</th><th>Why</th><th>What happened</th></tr></thead>
  <tbody>
    <tr><td>People and positions was empty until you typed</td><td>Cradle's people list stopped at 50 and couldn't be paged</td><td>Cradle: F37. Every Cradle list is now paged; taken</td></tr>
    <tr><td>A garage manager couldn't appoint from the chart</td><td>Finding the person needed the administrators' people search</td><td>Cradle: F38. A search for appointing, with no groups shown; taken</td></tr>
    <tr><td>Then Priya still couldn't appoint in Colombo</td><td>Cradle judged the seat's groups without the seat's own garage</td><td>Cradle: F41, caught on the practice copy after every test passed; fixed and taken</td></tr>
    <tr><td>A position added on the chart saw every garage</td><td>Only Garage Desk's template set-up applied the garage boundary</td><td>Cradle: the developer chose a design (copy the garage of the position above); built and taken</td></tr>
    <tr><td>No screen lists every capability, tool or event</td><td>Cradle serves all three and describes the screens; Garage Desk never built them</td><td>Garage Desk's; still open</td></tr>
  </tbody>
</table></div>
<p>Each Cradle fix came back the same way: Cradle committed it, Garage Desk applied that exact commit with <code>git cherry-pick</code> on a branch, ran the whole suite, then merged.</p>
<div class="note ok"><b>Course complete</b>You have the business, every role, the agents, how the machinery works, and which layer each part comes from. When you meet a feature, ask which layer it comes from. About the garage: Garage Desk's. About who may, what was traced, or how an agent works: Cradle's, even when the screen in front of you is Garage Desk's.</div>`,
      read: [
        { label: "Architecture: The rules between the two", href: "../architecture.html#rules" },
        { label: "Architecture: What the pilot found", href: "../architecture.html#gaps" }
      ],
      hood: [
        { path: "backend/agent/services/authz_admin/principals.py", note: "Cradle's: list_principals, now a page at a time with a total (F37's fix)." },
        { path: "backend/agent/services/org_chart/people.py", note: "Cradle's: find_people (org_holder:find), the search for appointing that shows emails and positions, never groups (F38's fix)." },
        { path: "backend/agent/services/authz_admin/_shared.py", note: "Cradle's: member_grant judges a seat's groups together with the seat's own restrictions (F41's fix)." },
        { path: "frontend/src/pages/Access/People.tsx", note: "Garage Desk's People page: lists everyone with Load more, built on Cradle's paged list." },
        { path: "docs/pilot/CHECKPOINTS.md", note: "The pilot's log: every checkpoint and finding raised with Cradle, and Cradle's answers." }
      ],
      keyIdea: `<p>A fix in Cradle reaches every product built on it; a workaround in Garage Desk reaches only Garage Desk, and hides the problem from the rest.</p>`,
      checks: [
        { id: "q1", type: "mc", q: "Garage Desk needs paging on the People list, and Cradle's API has none. What is the right move?",
          options: [
            { t: "Add a second, paged people endpoint in Garage Desk's routes", ok: false, why: "That's a workaround: it would hide Cradle's gap from every other product, and duplicate Cradle's authorization logic." },
            { t: "Edit Cradle's list_principals inside Garage Desk's copy", ok: false, why: "Cradle's files change only at the seams, and the next upgrade would conflict or undo it." },
            { t: "Report it to Cradle as a finding, then take Cradle's fix", ok: true, why: "Right. That's what happened: F37, fixed in Cradle and taken into Garage Desk." }
          ] },
        { id: "q3", type: "mc", q: "Every test passed, yet Priya still couldn't appoint in Colombo (F41). Why didn't the tests catch it?",
          options: [
            { t: "The test's company had no garage restrictions on its seats, unlike a real one", ok: true, why: "Right. With no restrictions, the reach check had nothing to compare. Trying it on the practice copy, with real restrictions, found it. The test now sets them up first." },
            { t: "The tests were never run", ok: false, why: "They ran, and passed. They passed because they didn't set the company up the way a real one is." },
            { t: "It was a screen bug, and tests don't cover screens", ok: false, why: "It was in Cradle's backend: the appointment itself was refused. Garage Desk's screens have tests too." }
          ] },
        { id: "q2", type: "mc", q: "No screen lists every capability, tool and event. Whose gap is that?",
          options: [
            { t: "Cradle's: it has no API for them", ok: false, why: "It has: /api/admin/capabilities, /api/admin/tools and /api/admin/events all answer." },
            { t: "Garage Desk's: Cradle serves the data and describes the screens, but they were never built", ok: true, why: "Right. Screens are built to Cradle's instructions, and these two weren't built yet." },
            { t: "Nobody's: the data is secret", ok: false, why: "It's for administrators, and Cradle's guide (AUTHZ-FRONTEND.md §4) describes exactly how to show it." }
          ] }
      ]
    },
    {
      id: "s7",
      title: "Changing an agent's behaviour",
      body: `
<p>When an agent does the wrong thing, find the layer that owns the behaviour, change it there, and test it with a model that is not real.</p>
<div class="tbl"><table>
<thead><tr><th>To change…</th><th>Change…</th><th>Who, and where</th></tr></thead>
<tbody>
<tr><td>What it is for, and how it goes about it</td><td>Its job description</td><td>Its manager, on its page or by conversation; the starting text in <code>garage_agents.py</code> and AGENT.md §3</td></tr>
<tr><td>What it may do</td><td>Delegations</td><td>Its manager; never more than the manager's seat holds</td></tr>
<tr><td>How far it may go alone</td><td>Limits (CEL over arguments, totals and facts), pre-authorization</td><td>Its manager; a new fact is code (<code>@fact</code>)</td></tr>
<tr><td>When it works</td><td>Subscriptions, piles, schedules</td><td>Its manager; a new pile is code (<code>@pile</code>)</td></tr>
<tr><td>How much it may spend</td><td>Budgets</td><td>Its manager</td></tr>
<tr><td>How every agent speaks</td><td>The persona</td><td><code>agent/role.py</code>, from AGENT.md §1</td></tr>
<tr><td>What the agents know</td><td>Seed concepts and bridges</td><td><code>agent/seed/</code></td></tr>
<tr><td>Which model</td><td><code>SEAT_MODEL</code> and the others</td><td><code>backend/.env</code>, recorded in AGENT.md §7</td></tr>
<tr><td>How a turn runs at all</td><td>Replace a reference handler</td><td><code>seats.runtime.install_handler</code> at import, for a reason recorded in §7; otherwise it is Cradle's</td></tr>
</tbody>
</table></div>
<p>A real example from this project. With the AI on, Customer Comms never used the ready email, which goes without asking: it texted, and every finished job put a request in the Service Manager's inbox. Nothing in the code was wrong. Its job said "tell the customer the car is ready" without saying how, and the model did not find the right tool. The fix was one sentence in its job: "with the ready email (<code>notify_car_ready</code>), which goes without asking; only if the customer has no email address, send a text" (Decision 94). Tried live: the email went within 15 seconds and nothing reached the inbox.</p>
<p><b>Testing without a real model.</b> Tests never call the model: <code>tests/runtime/fakes.py</code> gives a fake LLM that returns the tool calls a test scripts, so a test can check that the gate, the inbox and the records behave, whatever a model would choose. The model's own judgement is checked by trying it, on the practice copy.</p>`,
      tryIt: {
        as: "ceo@nissan.example",
        do: `<p>On <b>My agents</b>, open <b>Customer Comms</b> and read <b>Its job</b>: find the sentence about the ready email. Then mark a job ready for a customer with an email address and check its Messages tab after half a minute: the ready email went, and the Service Manager's inbox got nothing.</p>`
      },
      read: [
        { label: "Administration: An agent's page", href: "../administration.html#g-page" }
      ],
      hood: [
        { path: "backend/agent/garage_agents.py", note: "AgentSpec job texts; garage_agents.apply updates a seat's description when it differs (PUT /api/org/agents/{id}/description)." },
        { path: "backend/agent/role.py", note: "PERSONA and system_prompt: the voice every chat and agent shares." },
        { path: "backend/tests/runtime/fakes.py", note: "The fake LLM: scripted tool calls, no network." }
      ],
      keyIdea: `<p>An agent's behaviour lives in layers: its job, what it was given, its limits and triggers, the shared persona and memory, the model, the runtime. Change the lowest layer that owns the problem, and prove it by trying it.</p>`,
      checks: [
        { id: "q1", type: "mc", q: "Parts — Colombo should stop ordering from one supplier. Where do you change that first?",
          options: [
            { t: "Its job description, or a limit on purchase_order:draft", ok: true, why: "Right. Behaviour belongs in the seat's job and limits, which its manager owns." },
            { t: "The runtime's seat handler", ok: false, why: "Replacing the runtime is the last resort, for something no setting can express." },
            { t: "Delete the supplier", ok: false, why: "That breaks people's work too." }
          ] },
        { id: "q2", type: "mc", q: "How do the tests check an agent's behaviour?",
          options: [
            { t: "With a fake model that scripts its tool calls; the real model is tried on the practice copy", ok: true, why: "Right. Tests check what Garage Desk does with a call; trying it checks what the model chooses." },
            { t: "By calling the real model in CI", ok: false, why: "Never: it costs money and is not repeatable." },
            { t: "They don't", ok: false, why: "The gate, inbox and records are fully tested, with tests/runtime/fakes.py." }
          ] }
      ]
    }
  ]
});
