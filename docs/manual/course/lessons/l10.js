/* Lesson 10: Administration. Source: docs/manual/administration.html (Part 5). */
COURSE_LESSON("l10", {
  steps: [
    {
      id: "s1",
      title: "Who administers what",
      body: `
<p>People join, change jobs and leave. Garages take on new kinds of work. This lesson shows how each of those is done in Garage Desk, by whom, and where the system draws the line. It follows <b>Ruwan</b>, Nissan's new System Administrator, on his first day.</p>
<p>Administration is split in two, and the split matters for everything that follows:</p>
<ul>
  <li><b>The chart</b> (positions, and who holds them) follows the chart itself: <b>a position changes only what lies beneath it</b>.</li>
  <li><b>Access</b> (groups, what they may do, and restrictions) belongs to the company's <b>administrators</b>: the CEO and the System Administrator.</li>
</ul>
<div class="tbl"><table>
  <thead><tr><th>Position</th><th>The chart</th><th>Access</th><th>Agents</th></tr></thead>
  <tbody>
    <tr><td>CEO</td><td>The whole company: add, move and retire positions; appoint and end</td><td>Everything</td><td>Every agent; the only one who may let an agent act without asking</td></tr>
    <tr><td>System Administrator</td><td>Only beneath their own seat (Operations Watch)</td><td>Everything: invitations, groups, restrictions</td><td>The system agents beneath them, and their own assistant</td></tr>
    <tr><td>Garage Manager</td><td>Their own garage: add, move and retire positions beneath them</td><td>None</td><td>The agents beneath them</td></tr>
    <tr><td>Service Manager, Finance Officer</td><td>The agents beneath them</td><td>None</td><td>The agents beneath them</td></tr>
    <tr><td>Everyone else</td><td>None</td><td>None</td><td>Their own personal assistant</td></tr>
  </tbody>
</table></div>
<div class="note why"><b>Why the chart is not the administrator's</b>Who works in a garage is the garage manager's call, and the CEO answers for the whole company. An administrator who could move anyone anywhere would be a second, unseen chain of command. So the System Administrator decides what a <em>kind</em> of position may do, while the line decides who sits where.</div>
<p>This may surprise anyone used to an all-powerful "admin". Ruwan manages everyone's access, but on the chart he can only change what sits beneath his own seat.</p>`,
      tryIt: {
        as: "ruwan@nissan.example",
        do: `<p>Open <b>Org chart</b>, select <b>Garage Manager — Jaffna</b> and try <b>Add a position beneath</b>, titled "Receptionist — Jaffna".</p>
<p><i>What to expect:</i> refused, with "cannot create this position: it would be placed outside your part of the chart". Cancel it. Nothing was created, so this is safe to repeat.</p>`
      },
      read: [
        { label: "Administration: Who administers what", href: "../administration.html#who" },
        { label: "Foundations: Who may change what", href: "../foundations.html#change" }
      ],
      hood: [
        { path: "backend/agent/services/org_chart/_chart.py", note: "require_within_seat refuses \"cannot <action>: it would be placed outside your part of the chart\", and require_beneath_seat refuses \"cannot <action>: the position is not beneath your seat\". These two checks are the \"only beneath your own seat\" rule." },
        { path: "backend/agent/garage_groups.py", note: "The groups as code. tenant_admins holds \"*\", every capability: that's the access side. The chart side is enforced separately, by the seat checks above, which is why holding \"*\" still doesn't let Ruwan place positions in Colombo." }
      ],
      keyIdea: `<p>Two different questions get two different answers. "What may this kind of position do?" belongs to the administrators. "Who sits where?" belongs to the line: a position changes only what lies beneath it.</p>`,
      checks: [
        { id: "q1", type: "mc", q: "Ruwan, the System Administrator, tries to add a Receptionist position beneath Garage Manager — Colombo. What happens?",
          options: [
            { t: "It works, because the administrator holds every capability.", ok: false, why: "Holding a capability isn't enough on the chart. A position changes only what lies beneath it, and Colombo isn't beneath Ruwan's seat." },
            { t: "It's refused: it would be placed outside his part of the chart.", ok: true, why: "Right. The chart follows the chart. Priya, Colombo's garage manager, adds it beneath her own position." },
            { t: "It works, but goes to the CEO for approval.", ok: false, why: "There's no approval step for this. It's simply refused, and the right person (Priya or the CEO) does it." }
          ] },
        { id: "q2", type: "mc", q: "Who decides what the advisors group may do?",
          options: [
            { t: "The company's administrators: the CEO and the System Administrator.", ok: true, why: "Right. Access (groups, what they may do, and restrictions) belongs to the administrators." },
            { t: "Each garage manager, for their own garage.", ok: false, why: "Garage managers run their part of the chart but hold no access rights. Groups are company-wide." },
            { t: "Each advisor, for their own position.", ok: false, why: "Nobody grants themselves access. Access is managed by the administrators." }
          ] },
        { id: "q3", type: "mc", q: "Why isn't the chart the System Administrator's to change?",
          options: [
            { t: "Because the system administrator is usually a contractor.", ok: false, why: "That's not the reason the manual gives. It's about the chain of command." },
            { t: "Because an administrator who could move anyone anywhere would be a second, unseen chain of command.", ok: true, why: "Right. Who works in a garage is the garage manager's call, and the CEO answers for the whole company." },
            { t: "Because the chart can only be changed by importing a template.", ok: false, why: "The chart is changed in the app all the time (adding, moving, appointing), within the rule that a position changes only what lies beneath it." }
          ] },
        { id: "q4", type: "mc", q: "Who may let an agent act without asking?",
          options: [
            { t: "Any supervisor, for their own agents.", ok: false, why: "Supervisors manage their agents, but in the table only the CEO may let an agent act without asking." },
            { t: "The CEO.", ok: true, why: "Right. It's the most trusting thing you can do with an agent, so it sits at the top." },
            { t: "Nobody: agents always ask.", ok: false, why: "Pre-authorization exists. The table says only the CEO may give it." }
          ] }
      ]
    },
    {
      id: "s2",
      title: "Bringing someone in",
      body: `
<p><b>Nobody can register their way into a company.</b> A person joins only when the company has invited their email address and they have proved the address is theirs. Then someone appoints them to a position, and only then can they do anything. It takes five steps and three people:</p>
<ol>
  <li><b>Invite</b> (an administrator). Access → Invitations, type the work email, tap <b>Invite</b>. An invitation lasts a week. <em>The invitation sends nothing</em>: tell the person to register.</li>
  <li><b>Register</b> (the new person). On the sign-in page, <b>Create account</b> with the invited address and a password.</li>
  <li><b>Confirm the email</b> (the new person). The home page says they aren't part of a company yet. <b>Email me a link</b> sends a link that works once, for 24 hours. Opening it and tapping <b>Confirm my email</b>, then <b>Join the company that invited me</b>, joins them.</li>
  <li><b>Appoint</b> (whoever may change that part of the chart). Select the position on Org chart, <b>Appoint someone…</b>, find them by email, <b>Appoint</b>.</li>
  <li><b>Check.</b> They sign in again, and their menu holds what their position may do.</li>
</ol>
<p>After step 3 the person has <b>joined but holds nothing</b>. Their menu is empty, as it should be. Joining gives no access by itself: access comes from the position.</p>
<div class="note why"><b>Why "confirm" is a button, not the link</b>Opening the link shows a page with a button. A mail scanner that opens links automatically can't use up the link that way. Only a person tapping the button confirms.</div>
<p><b>Appointing changes where requests go, at once.</b> Operations Watch, an agent, reports to the System Administrator. While that seat was vacant, its requests went up to the CEO. The moment Ruwan is appointed, they come to him. In the same way, Jaffna's agents ask the CEO while Garage Manager — Jaffna is vacant.</p>`,
      tryIt: {
        do: `<ol>
  <li><b>ruwan@nissan.example:</b> on Access → Invitations, invite a made-up address that's new each time, for example <code>yourname-test1@nissan.example</code>.</li>
  <li>Sign out. On the sign-in page, <b>Create account</b> with that address and any password.<br><i>Check:</i> you're signed in but part of no company: "No position yet".</li>
  <li>Tap <b>Email me a link</b>. Open the mailbox at <a href="http://localhost:8025" target="_blank" rel="noopener">localhost:8025</a>, open the link, tap <b>Confirm my email</b>, then <b>Join the company that invited me</b>.<br><i>Check:</i> joined Nissan, but the menu is still empty. Don't appoint this test person.</li>
  <li><b>ruwan@nissan.example:</b> back on Invitations, see its progress: invited, then joined.</li>
</ol>`
      },
      read: [
        { label: "Administration: Bringing someone in", href: "../administration.html#join" }
      ],
      hood: [
        { path: "backend/agent/services/authz_admin/invitations.py", note: "create_invitation(principal, email, days=7) is @requires(\"authz_invitation:create\", …). That's the one-week invitation." },
        { path: "backend/agent/email_verification.py", note: "send_link emails a link good for 24 hours, once. verified is installed as the email verifier, so an invited person joins only once their address is proven." },
        { path: "backend/agent/services/org_chart/holders.py", note: "appoint_holder (org_holder:appoint) refuses anyone who isn't a person (\"only a person can be appointed to a position here\"), checks the position is beneath the caller's seat, and checks that the caller may grant what the position's groups hold." }
      ],
      keyIdea: `<p>Joining and being able to do things are separate. An invitation plus a proven email makes you part of the company. Only an appointment to a position gives you anything to do, and whoever appoints must sit above that position.</p>`,
      checks: [
        { id: "q1", type: "mc", q: "An administrator has invited dinesh@nissan.example. What does Dinesh receive?",
          options: [
            { t: "An invitation email with a sign-up link.", ok: false, why: "The invitation sends nothing. Someone has to tell Dinesh to register with that address." },
            { t: "Nothing. Someone has to tell him to register with that address.", ok: true, why: "Right. The only email in the process is the confirmation link, which he asks for himself after registering." },
            { t: "A temporary password.", ok: false, why: "Dinesh chooses his own password when he creates his account." }
          ] },
        { id: "q2", type: "mc", q: "Dinesh has registered, confirmed his email and joined Nissan. What can he do?",
          options: [
            { t: "Everything his job title says.", ok: false, why: "Joining gives no access by itself. He holds no position yet, so his menu is empty." },
            { t: "Almost nothing, until someone appoints him to a position.", ok: true, why: "Right. Access lives on positions. Until he's appointed, he holds nothing." },
            { t: "Read everything, but change nothing.", ok: false, why: "That's the vendor support group. A newly joined person holds no group at all until appointed." }
          ] },
        { id: "q3", type: "mc", q: "Why does confirming an email need a button tap, rather than just opening the link?",
          options: [
            { t: "So a mail scanner that opens links automatically can't use it up.", ok: true, why: "Right. The link works once, so an automatic scan opening it mustn't count as the person confirming." },
            { t: "So the administrator can approve it first.", ok: false, why: "The administrator isn't involved here. The person confirms their own address." },
            { t: "Because the link expires after a week.", ok: false, why: "The link lasts 24 hours and works once. It's the invitation that lasts a week." }
          ] },
        { id: "q4", type: "mc", q: "The System Administrator's seat was vacant and Operations Watch's requests were going to the CEO. Ruwan is appointed. What changes?",
          options: [
            { t: "Nothing until the CEO forwards the old requests.", ok: false, why: "No forwarding is needed. Requests follow the chart." },
            { t: "Operations Watch's requests now go to Ruwan, at once.", ok: true, why: "Right. Appointing someone changes where requests go immediately. Waiting on you already held a request on his first sign-in." },
            { t: "Operations Watch is retired and recreated for Ruwan.", ok: false, why: "The agent stays where it is. It reports to the seat, and the seat now has a holder." }
          ] }
      ]
    },
    {
      id: "s3",
      title: "Reading access: positions, groups and restrictions",
      body: `
<p>Before changing anything, learn to read what is already there. Under Access the menu has <b>Groups</b>, <b>People</b> and <b>Invitations</b>.</p>
<p><b>Access lives on positions, not people.</b> Search People and positions for a person's email and you find the person. Search a word of a title, such as Advisor, and you find positions. A person's own page shows no groups at all, because they get everything through the seat they act in. This is the "people hold positions; positions hold groups" idea from Lesson 2.</p>
<p><b>A position's page</b> shows its groups (<em>what</em> it may do) and its restrictions (<em>where</em>). Kumari's position has twelve restrictions: only Colombo's bookings, customers, jobs, stock, invoices and so on. Every garage position has these twelve, and they keep a Colombo advisor out of Jaffna's records. When the starting chart was loaded, they were added for every garage position automatically.</p>
<p><b>A group's page</b> has three parts:</p>
<ul>
  <li><b>May do:</b> each action in plain words, with its key and its kind (read, write, external or irreversible). <b>Grant…</b> adds one; <b>Revoke</b> takes one away.</li>
  <li><b>Kept from:</b> the columns the group hides, such as a part's cost price from advisors, and the rows it is limited to.</li>
  <li><b>Held by:</b> the positions in the group. Members counts <em>positions</em>, not people.</li>
</ul>
<div class="note stop"><b>A change to a group changes everyone in it</b>Revoking an action from advisors takes it from all four advisor positions, and from whoever holds them, at once. To give one position something extra, make a new group for it rather than widening a shared one.</div>
<div class="note core"><b>Cradle Core or Garage Desk?</b>Everything an administrator changes here goes through <span class="kind inh">Inherited from Cradle</span> code: groups, grants, members and restrictions are Cradle's admin services (<code>backend/agent/services/authz_admin/</code>) and its <code>/api/admin/*</code> endpoints. The screens Groups, People and Invitations are <span class="kind built">Built to Cradle's instructions</span>: Cradle ships no admin pages, only a guide (<code>docs/guides/AUTHZ-FRONTEND.md</code> §4) that describes them. Building to a guide leaves room for gaps, and this pilot found real ones:
<ul>
  <li>The guide also describes a <b>Capabilities</b> screen (every system function and tool) and an <b>Events</b> screen. Cradle's backend serves both lists (138 capabilities, 77 tools, 276 events), but Garage Desk never built the screens.</li>
  <li><b>People</b> started as a search box, not a list, because Cradle's people endpoint had no paging and stopped at 50 results. That gap was in Cradle, so it was reported to Cradle Core (finding F37), not patched in Garage Desk. Cradle now pages every list, Garage Desk took the fix, and People lists everyone with <b>Load more</b>.</li>
</ul>
The twelve garage restrictions are <span class="kind own">Garage Desk's own</span>: <code>garage_agents.py</code> adds them after a chart import, using Cradle's restriction endpoint.</div>`,
      tryIt: {
        as: "ruwan@nissan.example",
        do: `<ol>
  <li>In <b>People</b>, search "Mechanic" and open the Colombo mechanic position that Kamal holds.<br><i>Expect:</i> groups mechanics and assistant_owners, and the same twelve "only where garage is colombo" restrictions as Kumari's position.</li>
  <li>Open the <b>advisors</b> and <b>receptionists</b> groups. Name three things an advisor may do that a receptionist may not.<br><i>Expect, among others:</i> price estimates and give discounts (estimate:*), issue invoices (invoice:issue), email or text customers (customer:email, customer:sms), check cars in (job:check_in).</li>
</ol>
<p>Just read for now; don't grant or revoke anything.</p>`
      },
      read: [
        { label: "Architecture: Three ways a feature arrives", href: "../architecture.html#kinds" },
        { label: "Administration: Reading access", href: "../administration.html#access" },
        { label: "A position's access", href: "../administration.html#a-seat" },
        { label: "Groups", href: "../administration.html#a-groups" },
        { label: "Foundations: Groups", href: "../foundations.html#groups" }
      ],
      hood: [
        { path: "backend/agent/services/authz_admin/restrictions.py", note: "RestrictionSpec: a scope (\"group\" or \"principal\", meaning a position here), a target, a resource, denied_columns (Kept from: hidden columns) and row_predicate (only rows matching, such as garage = colombo)." },
        { path: "backend/agent/services/authz_admin/groups.py", note: "grant_capability (authz_grant:add), revoke_capability (authz_grant:remove) and add_member (authz_member:add): the Grant…, Revoke and Add a member… buttons." },
        { path: "backend/agent/garage_agents.py", note: "_garages adds the garage = <g> row restriction for each garage resource on every person seat of a garage when the starting chart is applied. That's where the \"twelve restrictions\" come from." }
      ],
      keyIdea: `<p>Groups say <em>what</em> a position may do; restrictions say <em>where</em>. Both sit on the position, never on the person, and a change to a group reaches every position that holds it.</p>`,
      checks: [
        { id: "q1", type: "mc", q: "You open Kumari's own person page under People. What groups does it show?",
          options: [
            { t: "advisors and assistant_owners.", ok: false, why: "Those are on her position's page. A person's own page shows no groups: access lives on positions." },
            { t: "None. She gets everything through the position she acts in.", ok: true, why: "Right. People hold positions, and positions hold groups." },
            { t: "Every group in the company, greyed out.", ok: false, why: "A person's page doesn't list groups at all." }
          ] },
        { id: "q2", type: "mc", q: "What stops Kumari, a Colombo advisor, from opening a Jaffna customer?",
          options: [
            { t: "Her position's restrictions: only rows where the garage is Colombo.", ok: true, why: "Right. Every garage position has twelve such restrictions, one per kind of record." },
            { t: "The advisors group hides Jaffna.", ok: false, why: "The advisors group is shared by the advisor positions in both garages. The garage limit sits on each position, not the group." },
            { t: "She simply isn't told the Jaffna addresses.", ok: false, why: "It's enforced, not left to chance. The restriction filters the records out." }
          ] },
        { id: "q3", type: "mc", q: "One Colombo advisor needs to email suppliers; nobody else does. What's the right way to give it?",
          options: [
            { t: "Grant it to the advisors group.", ok: false, why: "That would give it to all four advisor positions at once. A change to a group changes everyone in it." },
            { t: "Make a new group for it and add that one position.", ok: true, why: "Right. Give one position something extra with a group of its own, rather than widening a shared one." },
            { t: "Grant it to the person directly.", ok: false, why: "Access isn't given to people. It lives on positions, through groups." }
          ] },
        { id: "q4", type: "mc", q: "A group's page says Members: 4. Four what?",
          options: [
            { t: "Four people.", ok: false, why: "Members counts positions. A vacant position is still a member, and one person may hold more than one position." },
            { t: "Four positions.", ok: true, why: "Right. Positions are the members of groups, and people get access by holding those positions." },
            { t: "Four capabilities.", ok: false, why: "Capabilities are listed under May do. Members (Held by) are positions." }
          ] },
        { id: "qc1", type: "mc", q: "You want a page listing every system function, tool and event. Cradle's backend already serves them. Why can't you find that page in Garage Desk?",
          options: [
            { t: "Cradle ships the endpoints and a guide describing the screens; Garage Desk never built those two screens.", ok: true, why: "Right. Admin screens are built to Cradle's instructions, not inherited. The Capabilities and Events screens in AUTHZ-FRONTEND.md §4 were left unbuilt in this pilot." },
            { t: "Only the System Administrator can see it, in a hidden menu.", ok: false, why: "There's no hidden page. As CEO or System Administrator you hold the capabilities; the screen simply doesn't exist." },
            { t: "Cradle Core removed those lists in v2.1.0.", ok: false, why: "The lists are there: GET /api/admin/capabilities, /api/admin/tools and /api/admin/events all answer. Only the screens are missing." }
          ] }
      ]
    },
    {
      id: "s4",
      title: "A new post, start to finish",
      body: `
<p>Colombo wants a <b>receptionist</b>: someone at the counter who books cars in, keeps customers' details up to date and takes payment when a car is collected. They should not price work, see what parts cost or email customers. No group does exactly that, so Ruwan (access) and Priya (the chart) set it up together.</p>
<ol>
  <li><b>The group</b> (Ruwan). New group, <code>receptionists</code>, with a description for the next administrator. A new group may do nothing; he grants thirteen actions one at a time: bookings, customers, vehicles, and invoice:list, invoice:read, payment:take, document:render_pdf. Nothing external, nothing irreversible. What's left out matters as much: no estimates, no invoicing, no customer emails, no stock.</li>
  <li><b>The position</b> (Priya). Ruwan tries Add a position beneath on Colombo and is refused (step 1 of this lesson). Priya adds <b>Receptionist — Colombo</b> beneath her own position. It's vacant, so anything it would be asked goes to Priya.</li>
  <li><b>The position's groups</b> (Ruwan). Add a member…: the position joins <code>receptionists</code>, and <code>assistant_owners</code>, which every person's position holds (the inbox and a personal assistant).</li>
  <li><b>The position's garage</b> (check it). A position added beneath a garage position starts with that position's garage: Receptionist — Colombo came with Priya's twelve "only where garage is colombo" restrictions. Without them, a receptionist would see every garage's customers. Ruwan checks them on the position's page in People.</li>
  <li><b>The person.</b> Ruwan invites Nadeesha; she registers, confirms and joins. <b>Priya</b> appoints her: Appoint someone… lists everyone who has joined, with the positions they hold and never their groups, and Nadeesha shows "No position yet".</li>
  <li><b>Check what they see</b>, from the inside: the menu, My access, and a record they should <em>not</em> see. Nadeesha's menu has bookings, customers, vehicles and invoices, but no job board, estimates or stock. A Jaffna customer doesn't exist for her: "No customer matches".</li>
</ol>
<div class="note why"><b>Hide before you grant</b>If a group shouldn't see a column (a customer's address, a part's cost), add that under Kept from <em>before</em> granting. Then there's never a moment when the group can see it.</div>
<div class="note stop"><b>A copy, not a link</b>The garage is copied once, when the position is added. Move the position to another garage and it keeps the old one until an administrator changes its restrictions. A position added beneath a head-office position, such as the Service Manager, has no garage to copy, and sees every garage.</div>
<div class="note core"><b>Fixed during the pilot</b>All of this used to fail. A garage manager couldn't appoint (F38: finding a person needed the administrators' search). Once that was fixed, Cradle still refused Priya in Colombo (F41: it judged the seat's groups without the seat's own garage). And a position added by hand had no garage at all. Each was fixed in Cradle and taken into Garage Desk with <code>git cherry-pick</code>. F41 was caught only by trying it on the practice copy after every test had passed.</div>`,
      tryIt: {
        as: "nadeesha@nissan.example",
        do: `<p>See the finished post from the inside.</p>
<ol>
  <li>Look at the menu: no job board, no estimates, no stock.</li>
  <li>Open <b>My access</b>: "Only where garage is colombo" on the four restricted areas.</li>
  <li>Search customers for <b>Chaminda</b> and open his truck. Then search for <b>Thanuja</b> (a Jaffna customer).<br><i>Expect:</i> Chaminda Rathnayake and CBK-5520 are found, because they're Colombo's. Thanuja isn't found.</li>
  <li>Type the address <code>/stock</code> in the browser.<br><i>Expect:</i> it sends her back to her home page, because her position may not see stock.</li>
</ol>`
      },
      read: [
        { label: "A new post, start to finish", href: "../administration.html#post" },
        { label: "1. The group", href: "../administration.html#p-group" },
        { label: "4. The position's garage", href: "../administration.html#p-garage" },
        { label: "5. The person", href: "../administration.html#p-person" },
        { label: "6. Check what they see", href: "../administration.html#p-check" }
      ],
      hood: [
        { path: "backend/agent/services/org_chart/positions.py", note: "create_position (org_position:create) creates the position with no groups (step 3), and copies the restrictions of the position it sits beneath (Cradle Decision 82): that's where the garage in step 4 comes from." },
        { path: "backend/agent/services/authz_admin/groups.py", note: "create_group (authz_group:create), then grant_capability once per action. There's no bulk grant, hence thirteen grants for thirteen actions." },
        { path: "backend/agent/services/org_chart/templates.py", note: "import_template (org_template:import) is the other way to add positions: a whole branch from a template. Imported beneath a garage position, each new position copies that garage too. The starting chart was imported beneath nothing, so its garage restrictions were added afterwards by the project's setup (garage_agents.py, _garages)." }
      ],
      keyIdea: `<p>A new post has two halves owned by two people. The line creates the position and appoints to it; its garage (where) comes from the position above. The administrators give it groups (what). Then always check it from the inside, including a record the person should <em>not</em> be able to see.</p>`,
      checks: [
        { id: "q1", type: "mc", q: "Priya has just added Receptionist — Colombo to the chart. What can the position do?",
          options: [
            { t: "Everything Priya can, since it sits beneath her.", ok: false, why: "Sitting beneath someone gives no groups. It copies only her garage restrictions, which narrow, never grant." },
            { t: "Nothing yet. It has Colombo's restrictions, copied from Priya's position, but no groups until step 3.", ok: true, why: "Right. Restrictions only narrow what groups give, and it has no groups yet." },
            { t: "The same as the other Colombo positions.", ok: false, why: "It copies its garage from the position above, but never groups. Each position gets its groups explicitly." }
          ] },
        { id: "q2", type: "mc", q: "Suppose the receptionist position had been added beneath the Service Manager (head office) instead of beneath Priya, and given the receptionists group. What happens when Nadeesha searches customers?",
          options: [
            { t: "She sees no customers at all.", ok: false, why: "The opposite. The Service Manager has no garage to copy, so nothing narrows what she sees." },
            { t: "She sees every garage's customers, Jaffna's included.", ok: true, why: "Right. That's why the last check is to search for a record she should not see. If Thanuja turns up, a restriction is missing." },
            { t: "Garage Desk refuses to appoint her until it's fixed.", ok: false, why: "Nothing blocks the appointment. That's why step 4 checks the garage, and step 6 looks for a record she should not see." }
          ] },
        { id: "q3", type: "mc", q: "Who appoints Nadeesha to Receptionist — Colombo?",
          options: [
            { t: "Priya, because the position is beneath hers.", ok: true, why: "Right. Her Appoint someone… lists everyone who has joined, with their positions but not their groups." },
            { t: "Ruwan, the System Administrator.", ok: false, why: "He can find her, but he may not appoint there: the position isn't beneath his seat." },
            { t: "Only the CEO.", ok: false, why: "The CEO could, but the rule is: anyone whose position is above it. That's Priya." }
          ] },
        { id: "q4", type: "mc", q: "When should you add a group's hidden columns (Kept from)?",
          options: [
            { t: "Before granting it the actions that would show them.", ok: true, why: "Right. Hide before you grant, so there's never a moment when the group can see it." },
            { t: "After someone complains they can see too much.", ok: false, why: "By then they've already seen it. Hide first." },
            { t: "Never: hidden columns are fixed by the system.", ok: false, why: "Kept from is part of each group's page, and administrators set it." }
          ] }
      ]
    },
    {
      id: "s5",
      title: "Moving, ending, retiring, and vendor support",
      body: `
<p>All of these start from a position selected on Org chart, and all follow the same rule: <b>only beneath your own seat</b>.</p>
<div class="tbl"><table>
  <thead><tr><th>Situation</th><th>What to do</th></tr></thead>
  <tbody>
    <tr><td>Someone moves to another job</td><td>Appoint them to the new position first, then <b>End</b> their old one. In between they hold both and choose which to act in when they sign in. Access follows the position they act in, so nothing changes under Access.</td></tr>
    <tr><td>Someone leaves</td><td><b>End</b> beside their name. The position becomes vacant, and its requests go up the chart. Everything they did stays in the records and the audit trail.</td></tr>
    <tr><td>A position is renamed or moves</td><td><b>Rename</b> or <b>move</b> changes its title and whom it reports to.</td></tr>
    <tr><td>A position is no longer needed</td><td><b>Retire…</b> takes it off the chart. Refused while someone holds it or anything still sits beneath it: end the holder and move or retire what's below first.</td></tr>
    <tr><td>A new branch</td><td><b>Import a chart beneath…</b> adds a whole set of positions from a template at once. Check their garage restrictions afterwards, as for any new position.</td></tr>
  </tbody>
</table></div>
<div class="note why"><b>Ending is not deleting</b>Ending someone's holding never deletes them or their work. They can still sign in, but with no position they can do almost nothing. To remove their access completely, end every position they hold. This is Lesson 1's "permanent records" again: the history stays.</div>
<p><b>Vendor support.</b> When the company that supports Garage Desk needs to look at a problem, give them an account <em>inside</em> Nissan, never one that spans companies. The chart has a <b>Vendor Support</b> position, and its group <code>vendor_support</code> may read everything and change nothing. Invite the vendor's named person, have them appointed, and End their holding when the work is done.</p>`,
      read: [
        { label: "Moving, ending and retiring", href: "../administration.html#change" },
        { label: "Vendor support", href: "../administration.html#vendor" }
      ],
      hood: [
        { path: "backend/agent/services/org_chart/holders.py", note: "end_holding (org_holder:end) sets an end time on the holding; it doesn't delete anything. The docstring says the position and everything beneath it stay, and the seat is vacant until filled." },
        { path: "backend/agent/services/org_chart/positions.py", note: "retire_position (org_position:retire), plus rename and move: org_position:rename and org_position:move." },
        { path: "backend/agent/garage_groups.py", note: "vendor_support holds (\"@read\",): read-only, as its description says, \"invited and removable by the company's administrator\"." }
      ],
      keyIdea: `<p>People come and go; the record stays. Ending a holding removes what someone can do, never what they did. A position can only be retired once it's empty, both of holders and of anything beneath it.</p>`,
      checks: [
        { id: "q1", type: "mc", q: "Kumari is moving from advisor to a new role. What's the right order?",
          options: [
            { t: "End her advisor holding first, then appoint her to the new position.", ok: false, why: "That would leave her with no position in between. Appoint to the new one first, then End the old one." },
            { t: "Appoint her to the new position first, then End her advisor holding.", ok: true, why: "Right. In between she holds both and chooses which to act in when she signs in." },
            { t: "Move her groups from the old position to the new one.", ok: false, why: "Groups stay on positions. Access follows the position she acts in, so nothing changes under Access." }
          ] },
        { id: "q2", type: "mc", q: "A mechanic leaves and their holding is ended. What happens to the jobs they worked on?",
          options: [
            { t: "They're deleted with the person.", ok: false, why: "Ending never deletes anyone or their work. Everything they did stays in the records and the audit trail." },
            { t: "They stay in the records and the audit trail.", ok: true, why: "Right. Ending a holding takes away what they can do, not what they did." },
            { t: "They're reassigned to the foreman automatically.", ok: false, why: "Ending a holding doesn't reassign past work. The record of who did it stays as it was." }
          ] },
        { id: "q3", type: "mc", q: "You try to Retire… a position someone still holds. What happens?",
          options: [
            { t: "It's refused: end the holder (and move or retire anything beneath) first.", ok: true, why: "Right. A position can be retired only when no one holds it and nothing sits beneath it." },
            { t: "The holder is ended automatically, and the position is retired.", ok: false, why: "Garage Desk refuses rather than ending someone implicitly." },
            { t: "It's retired, and the holder keeps acting in it.", ok: false, why: "That's what the refusal prevents." }
          ] },
        { id: "q4", type: "mc", q: "The vendor's engineer needs to look at a problem in Nissan's data. What do you give them?",
          options: [
            { t: "An account inside Nissan, appointed to Vendor Support (read everything, change nothing), ended when the work is done.", ok: true, why: "Right. Never an account that spans companies, and the access ends when the job ends." },
            { t: "The CEO's password, just for the day.", ok: false, why: "Never share sign-ins: everything would be recorded as the CEO's. The vendor gets their own named account." },
            { t: "A cross-company account so they can help both Nissan and Mitsubishi.", ok: false, why: "Never one that spans companies. A vendor gets an account inside each company that needs them." }
          ] }
      ]
    },
    {
      id: "s6",
      title: "Agents, briefly, and the rules",
      body: `
<p>Agents are managed by <b>whoever they report to</b>, from <b>My agents</b>. Ruwan's list has one: <b>Operations Watch</b>, the read-only health check that writes him a summary each morning. It's marked <b>system</b> because it watches the system rather than doing the garage's business.</p>
<p>An agent's page is its whole contract:</p>
<div class="tbl"><table>
  <thead><tr><th>Section</th><th>What it holds</th></tr></thead>
  <tbody>
    <tr><td>Its job</td><td>The standing instruction it works from, in plain words</td></tr>
    <tr><td>What it may do</td><td>Each action, and any limit on it (such as "orders up to LKR 50,000")</td></tr>
    <tr><td>Work it picks up</td><td>The business events that wake it, such as "a part is requested"</td></tr>
    <tr><td>Schedules</td><td>When it works on its own, in Colombo time</td></tr>
    <tr><td>Budget and waiting</td><td>How many calls it may make per day, week or month; how long its requests wait before moving up</td></tr>
  </tbody>
</table></div>
<p>Two rules hold whatever you set: <b>you can only give an agent what your own position may do</b>, and <b>anything external or irreversible it tries still comes to your inbox first</b>.</p>
<div class="note stop"><b>Give every new agent a budget</b>An agent created on My agents starts with <b>no budget</b>, unlike the agents loaded with the starting chart (200 calls a day; Operations Watch 50). Add one (calls per day, warn at 80%) before it starts work. At its cap, an agent stops and asks you.</div>
<p><b>The rules Garage Desk enforces in administration:</b></p>
<div class="tbl"><table>
  <thead><tr><th>You try to</th><th>Garage Desk says</th></tr></thead>
  <tbody>
    <tr><td>Add a position outside your part of the chart</td><td>cannot create this position: it would be placed outside your part of the chart</td></tr>
    <tr><td>Appoint to a position not beneath you</td><td>cannot appoint to this position: the position is not beneath your seat</td></tr>
    <tr><td>Retire a position someone holds, or with things beneath it</td><td>Refused, with the reason</td></tr>
    <tr><td>Give an agent something your position may not do</td><td>It isn't offered</td></tr>
    <tr><td>Appoint someone who hasn't joined</td><td>They aren't found</td></tr>
  </tbody>
</table></div>
<p>Agents get a full lesson of their own next: Lesson 11.</p>`,
      tryIt: {
        as: "ruwan@nissan.example",
        do: `<ol>
  <li>On <b>My agents</b>, open <b>Operations Watch</b> with <b>Details</b>, and read its page top to bottom.</li>
  <li><b>New agent…</b>, named "Practice agent" plus your initials. Open its page: it can do nothing yet.<br>Open <b>Give it more…</b> and notice that only actions Ruwan's own seat may do are offered. Close it without giving anything.</li>
  <li>Tap <b>Retire this agent…</b> and confirm.<br><i>Expect:</i> it's gone from My agents. Nothing else changes: it was never given anything to do.</li>
</ol>`
      },
      read: [
        { label: "Administration: Agents", href: "../administration.html#agents" },
        { label: "An agent's page", href: "../administration.html#g-page" },
        { label: "A personal assistant", href: "../administration.html#g-new" },
        { label: "Rules Garage Desk enforces", href: "../administration.html#rules" },
        { label: "Limits of the pilot", href: "../administration.html#limits" }
      ],
      hood: [
        { path: "backend/agent/garage_agents.py", note: "DAILY_CALLS = 200 and WATCH_DAILY_CALLS = 50: the budgets given to the agents loaded with the starting chart. An agent created on My agents gets none of this, which is why you add a budget by hand." },
        { path: "backend/agent/garage_groups.py", note: "assistant_owners gives every person's position org_agent:create, org_agent:set_budget, org_agent:retire, org_schedule:* and the inbox. That's what lets anyone run a personal assistant beneath their own seat." }
      ],
      keyIdea: `<p>An agent is managed like a position beneath you. It can only be given what you hold, it brings anything external or irreversible to your inbox, and an agent you create needs a budget before it starts work.</p>`,
      checks: [
        { id: "q1", type: "mc", q: "Who manages an agent?",
          options: [
            { t: "The System Administrator, for every agent.", ok: false, why: "Agents are managed by whoever they report to, from My agents. The administrator manages the system agents beneath him and his own assistant." },
            { t: "Whoever it reports to.", ok: true, why: "Right. An agent sits on the chart beneath a seat, and that seat's holder manages it." },
            { t: "The agent manages itself.", ok: false, why: "An agent works within its contract (its job, actions, limits and budget), which a person sets." }
          ] },
        { id: "q2", type: "mc", q: "Priya opens Give it more… for one of her agents. Which actions are offered?",
          options: [
            { t: "Every action in Garage Desk.", ok: false, why: "You can only give an agent what your own position may do. Anything else isn't offered." },
            { t: "Only actions her own position may do.", ok: true, why: "Right. An agent can't be given more than its supervisor holds." },
            { t: "Only read actions.", ok: false, why: "Agents can be given write actions too, within what the supervisor holds and with limits. External or irreversible ones still come to the inbox first." }
          ] },
        { id: "q3", type: "mc", q: "You create a new agent on My agents and give it a job, actions and a schedule. What have you forgotten?",
          options: [
            { t: "A budget. An agent created on My agents starts with none.", ok: true, why: "Right. Add calls per day and a warning level before it starts work. At its cap it stops and asks you." },
            { t: "Nothing; it inherits the 200 calls a day.", ok: false, why: "Only agents loaded with the starting chart got 200 a day. A new one starts with no budget." },
            { t: "An email address for it.", ok: false, why: "Agents aren't invited or registered like people. They're created beneath your seat." }
          ] },
        { id: "q4", type: "mc", q: "An agent tries something irreversible that it has been given. What happens?",
          options: [
            { t: "It goes ahead, since it was given the action.", ok: false, why: "Anything external or irreversible it tries comes to your inbox first, even when given." },
            { t: "It comes to its supervisor's inbox for approval first.", ok: true, why: "Right. That's the safety net under every agent." },
            { t: "It is refused outright.", ok: false, why: "Not refused: it waits in the supervisor's inbox, where a person approves it, corrects it, or rejects it." }
          ] }
      ]
    }
  ]
});
