# Parts

## How a part reaches a job

A mechanic asks for a part for a job. The stores set it aside for that job (reserve it) if it
is on the shelf, or order it from a supplier if it is not. When the order arrives it goes into
stock, and the part is reserved for the job. The supplier's bill is recorded against the order,
and finance pays it.

The stores are one garage's: each garage keeps its own stock, orders and suppliers' bills.
At Nissan each garage has a storekeeper; at Mitsubishi the Owner does it. The Parts agent does
the routine work under the storekeeper's eye.

Who sees what: storekeepers, garage managers, the CEO and the System Administrator see both a
part's cost and its selling price. Advisors see the selling price, never the cost. Mechanics
and foremen see neither.

## Part requests

Where: Parts → Part requests.

Who asks: mechanics, foremen and advisors, from the job (see Jobs: Asking for parts). Who
answers: storekeepers and garage managers.

The Asked for tab lists every request not yet dealt with, oldest first: the part, the quantity,
the job and when it was asked for. Reserved and On order list the rest.

## Reserving a part for a job

Who: storekeepers and garage managers.

On Part requests, press Reserve from stock. The part is set aside for that job: it still counts
as on hand, but no longer as free, so nobody can promise it to another car. The request moves
to Reserved. Hand the part to the mechanic as the garage normally does.

If the Parts agent has already reserved it (usually within seconds), the request is already
Reserved and Reserve from stock is not offered. If not enough is free, reserving is refused:
order it.

## Ordering a part for one job

On Part requests, Order it… opens a purchase order with the job's part already on it, at the
quantity asked for. An order drafted this way is linked to the request: the request moves to On
order, and receiving the order reserves the part for the job by itself. To order more for the
shelf, add the part again as its own line.

## Purchase orders

Who: storekeepers and garage managers. The Service Manager can read them.

Where: Parts → Purchase orders → Draft an order.

Choose the supplier, search for each part, set the quantity and Save the draft. A draft is
labelled Draft — not sent: nothing has left the garage, and it can be checked and changed. An
order drafted here is not linked to any request: after it arrives, go back to Part requests and
press Reserve from stock for the job.

## Sending an order to the supplier

Open the draft and press Send to the supplier…. Garage Desk asks you to confirm, because a sent
order cannot be called back. Email it to the supplier emails the order to the supplier's address
on record and marks it Sent.

Sending an order always needs a person. When the Parts agent drafts an order, the request to
send it waits in the storekeeper's inbox; approve it and the order goes out as you. No rule
can let an agent send an order without asking.

## Receiving an order

When the delivery comes, check it against the order. Then open the order, press The parts
arrived… and confirm with Put the parts into stock. Every line goes into stock at once, and a
linked request's part is reserved for its job.

Receiving takes the whole order. If part of a delivery is missing, do not receive the order
until it is complete, and tell the supplier.

## Stock and reorder levels

Where: Parts → Stock.

Who: storekeepers and garage managers change it; advisors, mechanics, foremen and the Service
Manager can read it (without the prices they may not see).

Stock lists every part the garage keeps: on hand, reserved and free.

- **Add a part:** a new part number with its cost and selling price. It starts with none on
  hand; stock arrives only by receiving an order.
- **Reorder…:** the free level at which to order more, and the usual supplier.
- **Only at or below the reorder level:** tick it to see what needs ordering. The home page
  counts the same parts.

Every part on a shelf is money already spent and not yet earned back. Too little stock and a car
waits days for a filter; too much and the garage's cash sits in boxes. The reorder level is the
balance between the two. Every day at 17:00 the Parts agent checks stock against reorder levels
and drafts orders for anything low.

## Suppliers

Where: Parts → Suppliers.

Who: storekeepers and garage managers.

Each supplier has a name, an email for orders and its terms, such as "30 days" to pay. A supplier
with no email address cannot be sent an order.

## Supplier bills

Who: storekeepers, garage managers and Finance record bills; Finance pays them (see Money).

Where: Money → Supplier bills → Enter a bill.

A supplier bills for what it delivered. Recording the bill against the order it is for is the
check that the garage is charged only for what it ordered.

1. Choose the purchase order the bill is for. Garage Desk never guesses: nothing is chosen until
   you choose, unless the bill names its order. The supplier is always the order's.
2. Type the bill number, its date, one line per item (what, quantity, amount) and the total, as
   printed. Garage Desk adds up the lines and warns you when they do not match the total.
3. Optionally, upload the bill first: it is kept with the bill so anyone can check the figures
   later.
4. Press Record the bill… and confirm.

Garage Desk refuses the bill, naming every reason, unless its lines add up to its total, the
order was sent (or already received), the total is no more than 1% above the order's, and this
supplier's bill number has not been recorded before. A recorded bill can never be edited.

An uploaded bill has a Read it button: the AI reads the document and fills the fields for you to
check and correct before recording. Without the AI features it says "reading bills needs the AI
features, which are not set up here — enter the bill by hand".

## The Parts agent

Each garage has a Parts agent, supervised by its storekeeper (at Mitsubishi, the Owner). What it
may not do alone comes to the storekeeper's inbox.

- A part is asked for and is on the shelf: it reserves it for the job.
- It is not on the shelf: it drafts a purchase order to the part's usual supplier, linked to the
  request, and asks to send it.
- An order over LKR 50,000 is beyond its limit: it asks the storekeeper instead. So does anything
  odd.
- A supplier's bill is uploaded: it reads the document, matches it to its order by the reference
  on it, and records it from what it read. If it cannot match it, or the lines do not add up, it
  asks. Correct a bill with Enter a bill.
- Every day at 17:00 it checks stock against reorder levels and drafts orders for anything low.

A request in the inbox says why it is asking, such as "Beyond its limit: Purchase orders up to
LKR 50,000". A correction to an order before sending it is kept but never taught to the agent:
quantities and prices are true only for that order. The agent can be stopped and resumed from
its page under Organisation → My agents (see Agents).

## Parts: what is refused, and why

- Reserving more than is free: "not enough free stock — draft a purchase order for it". Order
  it, receive it, then reserve.
- Asking for a part from another garage's stock: "the part must come from the job's own
  garage". The storekeeper orders it.
- Sending an order to a supplier with no email: "this supplier has no email address — add one
  before sending". Add the email under Suppliers.
- Sending an order twice: "purchase order is sent — only a draft can be sent". It has gone.
- Receiving an order not yet sent, or already received: "purchase order is draft — only a sent
  order is received". Send it first.
- Drafting an order with no lines, or a quantity of zero: "a purchase order needs at least one
  line". Add a part with a quantity.
- Recording a bill that does not add up, is more than 1% above its order, is for an order not
  yet sent, or repeats a bill number: refused, naming every reason. Check the bill against the
  paper and the order.

Garage Desk never half-does an action: a refused one changes nothing, and the red message under
the button says why.
