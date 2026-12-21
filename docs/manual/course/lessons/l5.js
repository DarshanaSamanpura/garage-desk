/* Lesson 5: Parts, as Sunil. Facts from docs/manual/storekeeper.html; code pointers
 * verified against backend/agent/services/parts and payables. */
COURSE_LESSON("l5", {
  steps: [
    {
      id: "s1",
      title: "The storekeeper, and the numbers on a shelf",
      body: `
<p><b>Sunil</b> is the Colombo storekeeper. He looks after one garage's stock of parts. His job:</p>
<ul>
  <li>Answer the workshop's part requests: set the part aside for the job, or order it.</li>
  <li>Order from suppliers with <b>purchase orders</b>, and receive deliveries into stock.</li>
  <li>Keep stock at the right level.</li>
  <li>Keep the supplier list, and file suppliers' bills against the orders they're for.</li>
</ul>
<p>Unlike Kamal, Sunil <b>sees what parts cost</b>, because ordering is about cost. Like the workshop, he doesn't see customers' phone numbers, emails or addresses. At Mitsubishi, which has one garage, the Owner does this job.</p>
<p>Every stock item has four numbers. You'll use these words for the rest of the course:</p>
<div class="tbl"><table>
  <thead><tr><th>Word</th><th>Means</th></tr></thead>
  <tbody>
    <tr><td><b>On hand</b></td><td>How many are physically on the shelf</td></tr>
    <tr><td><b>Reserved</b></td><td>On hand, but set aside for a particular job</td></tr>
    <tr><td><b>Free</b></td><td>On hand less reserved: what can still be promised to a car</td></tr>
    <tr><td><b>Reorder level</b></td><td>When free stock falls to this, order more. The Stock page shows a free count at or below it in orange.</td></tr>
  </tbody>
</table></div>
<div class="note why"><b>Why stock levels matter</b>Every part on a shelf is money the garage has already spent and not yet earned back. Too little stock and a car waits days for a filter; too much and the garage's cash is tied up in boxes. The reorder level is the storekeeper's balance between the two.</div>
<p>On <b>Stock</b>, Sunil can <b>Add a part</b> (a part number with its cost and selling price; it starts with none on hand, because stock arrives only by receiving an order) and set <b>Reorder…</b>: the level and the usual supplier.</p>`,
      tryIt: { as: "sunil@nissan.example", do: `
<p>Look at Sunil's home page: how many parts are asked for and not yet reserved, and how many are at or below their reorder level? Asked-for parts are usually few or none: the Parts agent reserves what is on the shelf within seconds, so what reaches Sunil is what it could not do alone.</p>
<p>Open <b>Stock</b> and tick <b>Only at or below the reorder level</b>. Note the <em>Cost / sell</em> column. Then sign in as <code>kamal@nissan.example</code> and open <b>Stock</b>: he sees the same parts and counts, with no prices and no buttons.</p>` },
      read: [
        { label: "Storekeeper: The storekeeper's job", href: "../storekeeper.html#role" },
        { label: "Storekeeper: Keeping stock", href: "../storekeeper.html#stock" },
        { label: "Storekeeper: Words used in this chapter", href: "../storekeeper.html#words" }
      ],
      hood: [
        { path: "backend/agent/garage_groups.py", note: "The storekeepers group holds stock:*, supplier:*, purchase_order:* and the supplier_bill capabilities, with no hidden columns. The mechanics group hides stock's cost_price and sell_price, and the advisors group hides cost_price only. One stock table, three different views." },
        { path: "backend/agent/services/parts/stock.py", note: "add_stock_item, list_stock (with low_only for \"at or below the reorder level\") and set_reorder_level." }
      ],
      keyIdea: `<p>Free = on hand − reserved. It's the number that matters when promising a part to a car, and the one the reorder level watches.</p>`,
      checks: [
        { id: "q1", type: "mc", q: "A part has 5 on hand and 3 reserved. How many are free?",
          options: [
            { t: "5", ok: false, why: "That's on hand. Three of them are already set aside for jobs." },
            { t: "2", ok: true, why: "Right. Free = on hand − reserved, so 5 − 3 = 2. That's what can still be promised." },
            { t: "8", ok: false, why: "Reserved parts are part of on hand, not extra to it." }
          ] },
        { id: "q2", type: "mc", q: "Why does Sunil see cost prices when Kamal doesn't?",
          options: [
            { t: "Ordering is about cost. Purchase orders are priced at the part's cost price.", ok: true, why: "Right. Who sees what follows the job, just as Lesson 1 said." },
            { t: "Storekeepers are more senior than mechanics.", ok: false, why: "It isn't seniority. The storekeeper's work needs costs, and the mechanic's doesn't." },
            { t: "He doesn't; cost prices are hidden from everyone but the CEO.", ok: false, why: "The storekeepers' group has no hidden columns on stock. The Cost / sell column is on his Stock page." }
          ] },
        { id: "q3", type: "mc", q: "Sunil adds a new part number. How many are on hand?",
          options: [
            { t: "Whatever he types in", ok: false, why: "There's no field for that. Stock arrives only by receiving an order." },
            { t: "None, until an order for it is received", ok: true, why: "Right. On hand only grows by receiving a purchase order, which keeps every part on the shelf traceable to a delivery." },
            { t: "The reorder level", ok: false, why: "The reorder level is a trigger for ordering, not a starting quantity." }
          ] },
        { id: "q4", type: "mc", q: "What does an orange free count on the Stock page mean?",
          options: [
            { t: "The part is reserved.", ok: false, why: "Reserved has its own column." },
            { t: "Free stock is at or below the reorder level: time to order.", ok: true, why: "Right. Sunil's home page counts the same parts." },
            { t: "The cost price has gone up.", ok: false, why: "Colour on Stock is about levels, not prices." }
          ] }
      ]
    },
    {
      id: "s2",
      title: "Reserving from stock, and running short",
      body: `
<p>In Lesson 4 Kamal asked for parts. His requests land on Sunil's <b>Part requests</b> page, under the <b>Asked for</b> tab, oldest first. Each shows the part, the quantity, a link to <em>the job</em> and when it was asked for.</p>
<p><b>Reserve from stock.</b> For each part on the shelf, Sunil taps <b>Reserve from stock</b>. The part is set aside for that job: it still counts as <em>on hand</em> but no longer as <em>free</em>, so nobody can promise it to another car. The request moves to the <b>Reserved</b> tab. Then he hands the parts to the mechanic as the garage normally does.</p>
<p><b>When there isn't enough.</b> If fewer are free than were asked for, reserving is refused:</p>
<p class="note"><em>"not enough free stock — draft a purchase order for it"</em></p>
<p>The request stays under <em>Asked for</em> until it can be reserved. The refusal tells Sunil what to do next: order it.</p>
<div class="note why"><b>Why reserving matters</b>Two mechanics can ask for the last oil filter on the same morning. Reserving makes "this one is for that car" a fact in the system, so the storekeeper never promises the same part twice.</div>`,
      tryIt: { as: "sunil@nissan.example", do: `
<p>Open <b>Part requests</b>, tab <b>Reserved</b>. Find the request Kamal made on your Lesson 3 job in Lesson 4, and follow <em>the job</em> link to see which car it's for. The Parts agent reserved it: on <b>Stock</b>, that part's <em>free</em> count is one lower while <em>on hand</em> is the same. <b>Reserve from stock</b> is offered only on a request still waiting, which is where Sunil steps in.</p>
<p>To see one wait for him: as <code>kamal@nissan.example</code>, ask on your job for more of a part than is free (say 50 oil filters). As Sunil, try <b>Reserve from stock</b>: refused, "not enough free stock — draft a purchase order for it". Then open Sunil's <b>Inbox</b>: within a minute or two the Parts agent has brought it to him. Either it asks a question ("50 looks like a wrong quantity"), or it tried to order the missing filters and the order, at about LKR 58,000, is <i>over its limit</i>, so it waits for him. Either way it did not order them on its own: an order over LKR 50,000, or an odd request, is a person's call.</p>` },
      read: [
        { label: "Storekeeper: See what was asked for", href: "../storekeeper.html#s-requests" },
        { label: "Storekeeper: Reserve from stock", href: "../storekeeper.html#s-reserve" },
        { label: "Storekeeper: When there is not enough", href: "../storekeeper.html#s-short" }
      ],
      hood: [
        { path: "backend/agent/services/parts/stock.py", note: "reserve_part (stock:reserve) is one UPDATE: reserved = reserved + qty WHERE on_hand - reserved >= qty. If no row is updated, it refuses \"not enough free stock — draft a purchase order for it\". The check and the reservation happen in a single statement, so two people can't both take the last one." },
        { path: "backend/agent/services/parts/stock.py", note: "list_part_requests: the statuses are requested, reserved, on_order, issued and cancelled. These are the tabs on the Part requests page." }
      ],
      keyIdea: `<p>Reserving moves parts from free to reserved without touching on hand. If there aren't enough free, Garage Desk says so and points to the purchase order.</p>`,
      checks: [
        { id: "q1", type: "mc", q: "Sunil reserves 2 oil filters for a job. What happens to the counts?",
          options: [
            { t: "On hand drops by 2.", ok: false, why: "The filters are still physically on the shelf, so on hand doesn't change." },
            { t: "Reserved rises by 2, so free drops by 2. On hand stays the same.", ok: true, why: "Right. They're still on the shelf, but promised to this job." },
            { t: "Nothing changes until the mechanic fits them.", ok: false, why: "Reserving is exactly the step that changes reserved and free." }
          ] },
        { id: "q2", type: "mc", q: "Kamal asked for 3 brake pads and only 1 is free. What does Sunil see when he taps Reserve from stock?",
          options: [
            { t: "1 is reserved and the other 2 are put on order.", ok: false, why: "There's no partial reserve. Reserving is all or nothing." },
            { t: "\"not enough free stock — draft a purchase order for it\"", ok: true, why: "Right. The request stays under Asked for, and the next step is a purchase order." },
            { t: "The last free one is taken from another job's reservation.", ok: false, why: "Reserved parts are protected. That's the whole point of reserving." }
          ] },
        { id: "q3", type: "mc", q: "Why is reserving a separate step from the mechanic asking?",
          options: [
            { t: "So the storekeeper decides, from stock, whether the part is set aside or ordered", ok: true, why: "Right. Asking is a message; reserving is the stores' commitment. That's why Kamal's request alone didn't change the free count in Lesson 4." },
            { t: "Because mechanics aren't allowed to see stock", ok: false, why: "Mechanics can see Stock, without prices. The split is about who commits stock." },
            { t: "So the customer can approve the part first", ok: false, why: "The customer approves work and prices through estimates. Reserving is internal to the garage." }
          ] },
        { id: "q4", type: "mc", q: "Where does a part request go after it's reserved?",
          options: [
            { t: "The Reserved tab", ok: true, why: "Right. Asked for, Reserved and On order are tabs on Part requests, one for each status." },
            { t: "It disappears.", ok: false, why: "Nothing disappears; it moves tabs." },
            { t: "The mechanic's Parts tab", ok: false, why: "Mechanics can't see part requests at all (Lesson 4)." }
          ] }
      ]
    },
    {
      id: "s3",
      title: "Purchase orders: draft, then send",
      body: `
<p>When stock is short, Sunil orders from a supplier with a <b>purchase order (PO)</b>: which parts, how many, at what cost. A PO goes through three stages: <b>Draft → Sent → Received</b>.</p>
<p><b>Drafting.</b> On <b>Purchase orders</b> he taps <b>Draft an order</b>, chooses the supplier, adds each part and quantity, and saves. Each line is priced at the part's <b>cost price</b> from the stock list. A draft can be checked before anything leaves the garage. The label says <em>Draft — not sent</em>.</p>
<p><b>"Order it…": ordering for one job.</b> On <b>Part requests</b>, a request that's still <em>Asked for</em> has an <b>Order it…</b> button. It opens the same form with that job's part already on it, at the quantity asked for. An order drafted this way is <b>linked to the request</b>: the request moves to <b>On order</b>, and when the order is received the part is <b>reserved for the job automatically</b>. To order extra for the shelf, add the part again as its own line. An order drafted from the Purchase orders page isn't linked.</p>
<p><b>Sending.</b> Open the draft and tap <b>Send to the supplier…</b>. Garage Desk asks you to confirm, because a sent order <b>cannot be called back</b>. It emails the order to the supplier's address on record and marks it <b>Sent</b>. In the practice copy, that email lands in the Mailpit mailbox.</p>
<div class="note why"><b>An "external" action</b>Sending reaches someone outside the company. Remember Lesson 2's four kinds of action: this one is <em>external</em>, which is why it asks first. A supplier with no email address can't be sent an order: <em>"this supplier has no email address — add one before sending"</em>. A second send is refused too: <em>"purchase order is sent — only a draft can be sent"</em>.</div>
<p>Suppliers live on <b>Suppliers</b>: a name, an email for orders, and their <b>terms</b>, such as "30 days" to pay. They're shared by all the company's garages.</p>
<div class="note core"><b>Cradle Core or Garage Desk?</b>The four kinds of action are a Cradle idea used by Garage Desk's code. Cradle defines the risk classes (<code>read</code>, <code>write</code>, <code>irreversible</code>, <code>external</code>) and the gate that acts on them: <span class="kind inh">Inherited from Cradle</span>. Choosing which class each action belongs to is <span class="kind own">Garage Desk's own</span> decision. The team declared <code>send_purchase_order</code> with <code>risk="external"</code> and <code>preauthorizable=False</code> in <code>services/parts/orders.py</code>, and Cradle's audit checks that the class fits what the code does. Why does it matter? When the Parts <em>agent</em> tries to send an order, Cradle's risk gate stops it and puts the request in its supervisor's inbox. Garage Desk wrote none of that gate. It only had to label the action honestly.</div>`,
      tryIt: { as: "sunil@nissan.example", do: `
<p>On <b>Part requests</b>, find the request you couldn't reserve in step 2 (or any request under <em>Asked for</em>) and tap <b>Order it…</b>. The part and quantity are already filled in. Choose <b>Lanka Auto Parts</b>, save the draft, and see the request move to <b>On order</b>. (The Parts agent did not order these itself: it brought them to your <b>Inbox</b>. If its request there is the over-limit order, <b>Reject…</b> it with a reason such as "ordering it myself", so only your order goes. For a normal shortage within its limit it drafts the order itself, linked to the request, and asks you only to send it: you'll see that in Lesson 9.)</p>
<p>Open the draft, tap <b>Send to the supplier…</b> and confirm. Then open the mailbox at <a href="http://localhost:8025" target="_blank" rel="noopener">localhost:8025</a> to read the order the supplier received. Its number is the first eight characters of its reference.</p>` },
      read: [
        { label: "Architecture: Three ways a feature arrives", href: "../architecture.html#kinds" },
        { label: "Storekeeper: Draft a purchase order", href: "../storekeeper.html#s-draft" },
        { label: "Storekeeper: Send it to the supplier", href: "../storekeeper.html#s-send" },
        { label: "Storekeeper: Suppliers", href: "../storekeeper.html#suppliers" }
      ],
      hood: [
        { path: "backend/agent/services/parts/orders.py", note: "draft_purchase_order (purchase_order:draft) costs each line at the part's cost price. A line carrying a part_request_id turns that request from requested to on_order. That link is what \"Order it…\" sets." },
        { path: "backend/agent/services/parts/orders.py", note: "send_purchase_order is declared risk=\"external\" with preauthorizable=False. Delivery happens outside any database transaction, and the order is marked sent only once the email is delivered." },
        { path: "frontend/src/pages/Parts/PartRequests.tsx", note: "The \"Order it…\" button is shown only for a request whose status is requested." }
      ],
      keyIdea: `<p>A draft is a safe, internal step; sending is external and final. "Order it…" ties the order to the job's request, so the delivery is reserved for that car automatically.</p>`,
      checks: [
        { id: "q1", type: "mc", q: "Sunil sends a purchase order and then spots a mistake in it. What can he do in Garage Desk?",
          options: [
            { t: "Edit the sent order.", ok: false, why: "A sent order can't be called back. That's why sending asks for confirmation first." },
            { t: "Send it again with the fix.", ok: false, why: "A second send is refused: \"purchase order is sent — only a draft can be sent\"." },
            { t: "Nothing; it has gone. That's why drafts are checked before sending.", ok: true, why: "Right. The draft stage exists so the order can be checked before anything leaves the garage." }
          ] },
        { id: "q2", type: "mc", q: "What's different about an order drafted with \"Order it…\" on a part request?",
          options: [
            { t: "It skips the draft and sends immediately.", ok: false, why: "It's still a draft until someone sends it." },
            { t: "It's linked to the request: the request goes On order, and receiving reserves the part for that job.", ok: true, why: "Right. An order drafted from the Purchase orders page isn't linked, so its parts would need reserving by hand." },
            { t: "It's priced at the selling price, because it's for a customer's job.", ok: false, why: "Purchase orders are always at cost price. The customer's price is on the estimate." }
          ] },
        { id: "q3", type: "mc", q: "Why does Send to the supplier… ask \"are you sure?\" when Save draft doesn't?",
          options: [
            { t: "Sending is an external action: it reaches someone outside the company and can't be undone.", ok: true, why: "Right. That's one of Lesson 2's four kinds of action." },
            { t: "Sending spends money straight away.", ok: false, why: "Money moves only when finance pays the supplier's bill. Sending is a commitment, not a payment." },
            { t: "The garage manager must approve every PO.", ok: false, why: "The storekeeper sends it himself. The confirmation is his own." }
          ] },
        { id: "q4", type: "mc", q: "A new supplier was added with no email address. What happens when Sunil sends them an order?",
          options: [
            { t: "Garage Desk prints it instead.", ok: false, why: "There's no print fallback." },
            { t: "Refused: \"this supplier has no email address — add one before sending\".", ok: true, why: "Right. Add the email under Suppliers, then send." },
            { t: "It's marked Sent and Sunil phones it through.", ok: false, why: "An order is marked Sent only once the email has actually been delivered." }
          ] },
        { id: "qc1", type: "mc", q: "When the Parts agent tries to send a purchase order, the request lands in the storekeeper's inbox. What did Garage Desk have to write for that to happen?",
          options: [
            { t: "Only the label: it declared send_purchase_order with risk=\"external\". Cradle's risk gate and inbox do the rest.", ok: true, why: "Right. The gate, the inbox item and the approval flow are inherited from Cradle. The project's job is to give each action its honest risk class." },
            { t: "An approval workflow for purchase orders, in the parts service.", ok: false, why: "The parts service has no approval code. Approvals for any external or irreversible action come from Cradle's risk gate and inbox." },
            { t: "Nothing: Cradle knows that sending a purchase order is risky.", ok: false, why: "Cradle knows nothing about purchase orders. It acts on the risk class the project declares, so the label is essential." }
          ] }
      ]
    },
    {
      id: "s4",
      title: "The parts arrive",
      body: `
<p>When the delivery comes, Sunil <b>checks it against the order</b>. Then he opens the order, taps <b>The parts arrived…</b> and confirms with <b>Put the parts into stock</b>. Every line is added to <em>on hand</em> at once, and the order's header records when it was drafted, sent and received.</p>
<p><b>Receive only what arrived.</b> Receiving takes the <em>whole</em> order into stock. If part of the delivery is missing, he doesn't receive the order until it's complete, and tells the supplier. (A partial delivery can't be received: a pilot limit.)</p>
<p><b>Reserving for the job.</b> What happens next depends on how the order was drafted:</p>
<div class="tbl"><table>
  <thead><tr><th>Order drafted…</th><th>On receiving</th></tr></thead>
  <tbody>
    <tr><td>With <b>Order it…</b> (linked)</td><td>The part is reserved for the job automatically, and the request moves to <em>Reserved</em>.</td></tr>
    <tr><td>From the <b>Purchase orders</b> page (not linked)</td><td>The parts go on the shelf, but the job's request still waits under <em>Asked for</em>. Sunil goes back to Part requests and taps <b>Reserve from stock</b>, then tells the mechanic.</td></tr>
  </tbody>
</table></div>
<p>The order of events matters. An order can only be received once it has been sent: <em>"purchase order is draft — only a sent order is received"</em>.</p>
<p>One more pilot limit: the <b>Issued</b> tab stays empty. Nothing records a part leaving the stores to be fitted, so reserved parts stay reserved.</p>`,
      tryIt: { as: "sunil@nissan.example", do: `
<p>Open the order you sent in step 3, tap <b>The parts arrived…</b> and confirm. Check three things: the order now says <b>Received</b>; on <b>Stock</b> the part's <em>on hand</em> went up; and on <b>Part requests</b> the job's request is under <b>Reserved</b> with no extra click, because you drafted it with <em>Order it…</em>.</p>` },
      read: [
        { label: "Storekeeper: The parts arrive", href: "../storekeeper.html#s-receive" },
        { label: "Storekeeper: Reserve for the job", href: "../storekeeper.html#s-reserve2" },
        { label: "Storekeeper: Limits of the pilot", href: "../storekeeper.html#limits" }
      ],
      hood: [
        { path: "backend/agent/services/parts/orders.py", note: "receive_purchase_order (purchase_order:receive) refuses unless the order is sent. For each line it adds the quantity to on_hand, and when the line carries a part_request_id it also adds to reserved and moves that request from on_order to reserved. Then it marks the order received." }
      ],
      keyIdea: `<p>Receiving is the only way parts enter stock, and it takes the whole order. A linked order reserves for its job by itself; an unlinked one needs a manual reserve afterwards.</p>`,
      checks: [
        { id: "q1", type: "mc", q: "Half of a delivery has arrived. What should Sunil do?",
          options: [
            { t: "Receive the order now, and receive the rest later.", ok: false, why: "An order is received whole: every line goes into stock at once. Receiving now would put parts on the books that aren't on the shelf." },
            { t: "Wait until it's complete before receiving, and tell the supplier.", ok: true, why: "Right. Receive only what arrived. Partial receipts aren't supported in the pilot." },
            { t: "Edit the order down to what arrived, then receive it.", ok: false, why: "A sent order can't be edited." }
          ] },
        { id: "q2", type: "mc", q: "Sunil drafted an order from the Purchase orders page for a job's part and has now received it. Kamal's request is still under Asked for. Why?",
          options: [
            { t: "It's a bug; receiving should always reserve.", ok: false, why: "It's how unlinked orders work. Only an order drafted with Order it… is linked to the request." },
            { t: "The order wasn't linked to the request, so Sunil reserves it by hand from Part requests.", ok: true, why: "Right. Then he tells the mechanic it's ready." },
            { t: "The customer hasn't approved the part yet.", ok: false, why: "Approval is about estimates, not stores. The request is waiting for a reserve." }
          ] },
        { id: "q3", type: "mc", q: "Sunil tries to receive an order that's still a draft. What happens?",
          options: [
            { t: "Refused: \"purchase order is draft — only a sent order is received\".", ok: true, why: "Right. Draft → Sent → Received, in that order. Parts can't arrive for an order the supplier never got." },
            { t: "It's sent and received in one go.", ok: false, why: "Sending is a separate, confirmed, external step." },
            { t: "It's received, and the send is skipped.", ok: false, why: "The stages can't be skipped." }
          ] },
        { id: "q4", type: "mc", q: "How do parts get onto the shelf in Garage Desk?",
          options: [
            { t: "By editing the on-hand number on Stock", ok: false, why: "There's no such edit. A new part starts at none on hand." },
            { t: "Only by receiving a purchase order", ok: true, why: "Right. Every part on the shelf can be traced to a delivery." },
            { t: "When a mechanic records a part fitted", ok: false, why: "That doesn't touch stock at all (Lesson 4)." }
          ] }
      ]
    },
    {
      id: "s5",
      title: "Supplier bills: checked against the order",
      body: `
<p>A supplier bills for what it delivered. Sunil <b>records each bill against the purchase order it's for</b>; finance then pays it (Lesson 8). Until it's paid, the bill is a <b>payable</b> (Lesson 1).</p>
<p>On <b>Supplier bills → Enter a bill</b>:</p>
<ol>
  <li><b>Choose the purchase order</b> the bill is for. Garage Desk never guesses: nothing is chosen until he chooses, so the button stays disabled until then.</li>
  <li>Type the bill number, its date, one line per item (what, quantity, amount) and the total, as printed on the bill. As he types, Garage Desk adds up the lines and warns when they don't match the total.</li>
  <li>Optionally <b>upload</b> the bill first, so anyone can check the figures against the paper later.</li>
  <li>Tap <b>Record the bill…</b> and confirm. A recorded bill is <b>permanent</b>.</li>
</ol>
<p>Garage Desk then checks the bill against its order. It <b>refuses it, naming every reason</b>, unless all of these hold:</p>
<ul>
  <li>its lines add up to its total;</li>
  <li>the order was sent (or already received);</li>
  <li>the total is no more than <b>1% above</b> the order's;</li>
  <li>this supplier's bill number hasn't been recorded before.</li>
</ul>
<p>The supplier is always the order's, so it's never typed. There's also a <b>Read it</b> button: the AI reads the uploaded bill and fills the fields in for you to check and correct before recording it. The Parts agent reads each uploaded bill by itself too.</p>
<div class="note why"><b>Why a person checks every figure</b>A bill is a demand for money. Recording it against the right order, at the right total, is what stops the garage paying twice, paying for parts it never ordered, or paying a price nobody agreed. That's why the order must be chosen deliberately, and why a recorded bill can never be edited.</div>`,
      tryIt: { as: "sunil@nissan.example", do: `
<p>Open <b>Supplier bills → Enter a bill</b>. Before choosing an order, notice that <b>Record the bill…</b> is disabled.</p>
<p>Choose the order you received in step 4. Type a bill number nobody has used (put your initials in it, because a supplier's bill number can only be recorded once), today's date, and one line matching the order. First type a total that's too high and read the warning, then correct it and record the bill. It appears on <b>Supplier bills</b> with its amount still to pay.</p><p><b>Your garage's agent.</b> A bill can also be uploaded as a document: on <b>Enter a bill</b>, <b>Upload the bill</b> (a PDF or a photo), then leave the page. The Parts agent reads it, matches it to its order by the reference on it, and records it within a couple of minutes, from what it read. If the lines don't add up to the total, or it can't find the order, it doesn't record it: it asks you in your <b>Inbox</b>, and you enter the bill by hand as above.</p>` },
      read: [
        { label: "Storekeeper: Supplier bills", href: "../storekeeper.html#bills" },
        { label: "Storekeeper: Rules Garage Desk enforces", href: "../storekeeper.html#rules" }
      ],
      hood: [
        { path: "backend/agent/services/payables/bills.py", note: "enter_bill (capability supplier_bill:record) builds the bill with the PO's supplier and runs _problems: no bill number, no total, lines not adding up, a different supplier, a PO that isn't sent, and a total above the PO's by more than PO_TOLERANCE = Decimal(\"0.01\"), which is 1%. Any problems come back together in one refusal, \"this bill does not reconcile: …\"." },
        { path: "backend/agent/services/payables/bills.py", note: "The module docstring: typed figures always come from a person. Entering a bill is never delegated to an agent, and record_bill records only from what the bill reader stored, never from figures an agent supplies." }
      ],
      keyIdea: `<p>A supplier bill is only accepted against a sent order, with lines that add up and a total no more than 1% over. Once recorded, it's permanent. The checks protect the garage from paying wrongly.</p>`,
      checks: [
        { id: "q1", type: "mc", q: "A supplier's bill total is 5% higher than the purchase order's. What happens when Sunil records it?",
          options: [
            { t: "It's recorded, and finance pays the higher amount.", ok: false, why: "A bill more than 1% above its order is refused. Nobody agreed to that price." },
            { t: "It's refused, with the reason.", ok: true, why: "Right. The total may be at most 1% above the order's. Every failed rule is named in the refusal." },
            { t: "It's recorded at the order's total instead.", ok: false, why: "Garage Desk never changes a bill's figures. It records what the bill says, or refuses." }
          ] },
        { id: "q2", type: "mc", q: "Why doesn't Garage Desk pick the purchase order for the bill automatically?",
          options: [
            { t: "Because a bill under another order's total would be accepted against the wrong order, and could never be changed", ok: true, why: "Right. Recorded bills are permanent, so the match must be a person's deliberate choice." },
            { t: "Because it can't search orders", ok: false, why: "It lists the orders. Choosing one is deliberately left to a person." },
            { t: "Because the supplier chooses the order", ok: false, why: "The storekeeper chooses. The supplier comes from the chosen order." }
          ] },
        { id: "q3", type: "mc", q: "Sunil recorded a bill with a wrong date. How does he fix it?",
          options: [
            { t: "Edit the bill.", ok: false, why: "A recorded bill can never be edited. That's why recording asks for confirmation." },
            { t: "He can't edit it, which is why every figure is checked before recording.", ok: true, why: "Right. Like an invoice (Lesson 1), a recorded bill is permanent." },
            { t: "Record it again with the right date.", ok: false, why: "The same supplier's bill number can't be recorded twice." }
          ] },
        { id: "q4", type: "mc", q: "Can a bill be recorded against an order that's still a draft?",
          options: [
            { t: "Yes, to get ahead on paperwork.", ok: false, why: "The order must have been sent (or received). A draft was never ordered from anyone." },
            { t: "No, the order must have been sent or received.", ok: true, why: "Right. A supplier can only bill for an order it actually received." },
            { t: "Only if the total matches exactly.", ok: false, why: "Matching totals don't help. A draft order fails the \"was it sent?\" rule regardless." }
          ] },
        { id: "q5", type: "mc", q: "After Sunil records a supplier bill, who pays it?",
          options: [
            { t: "Sunil, from the stores", ok: false, why: "The storekeeper records bills. Paying is finance's job (Lesson 8)." },
            { t: "Finance", ok: true, why: "Right. Until it's paid, the bill is a payable: money the company owes." },
            { t: "It's paid automatically when recorded.", ok: false, why: "Paying a supplier is a separate, deliberate step by finance." }
          ] }
      ]
    }
  ]
});
