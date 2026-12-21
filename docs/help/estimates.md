# Estimates

## What an estimate is

An estimate is the price the customer agrees to before any work is done. A job can have
several: the first prices the job as booked, and each piece of extra work a mechanic finds
becomes another. Estimates are on the job card, under Workshop. An estimate's price is its
labour, from the standard labour list at the garage's hourly rate, plus one amount for parts
and other work. Once priced, it waits for the customer's yes or no. Work can start only on
what the customer said yes to.

Who sees the money: advisors, garage managers, the Service Manager, Finance, the CEO and the
System Administrator see prices and totals. Mechanics and foremen see the work and the hours,
never a price, a rate or a total; that is on purpose, so nobody in the workshop quotes a price
the advisor did not agree.

## Adding an estimate for a job

Who: advisors, garage managers, the Service Manager and the CEO.

Where: Workshop → the job board → open the job → Add an estimate.

1. Describe the work in plain words.
2. Tick the labour from the standard labour list. The job's planned labour is already ticked
   (Intake plans it when the car is booked or checked in); change it if the job needs
   different work.
3. Enter Parts and other in rupees (LKR): the parts at their selling price, plus anything else
   that is not labour.
4. Check the dialog's labour, parts and total, and press Add it.

The estimate then waits for the customer's answer. A closed job takes no new estimates; open a
new job for new work.

The Assistant panel can fill this dialog: say what was agreed ("front brake pads and a scan,
pads from stock"), and it ticks the labour, adds up the parts from the stock list and enters
the amount. Check what it filled, change anything that is wrong, and press Add it yourself.

## Pricing an estimate, or changing its price

Who: advisors, garage managers, the Service Manager and the CEO.

Where: the job card → the estimate → Price it (for extra work that has no price yet) or Change
the price.

Tick the labour from the list, enter Parts and other, check the total and save. Pricing again
replaces the labour and the amount. A price can be changed while the estimate waits for the
customer; once the customer has answered, it is decided and stays as it is.

The Assistant panel can fill this dialog too, the same way as adding an estimate.

## How labour is priced

Each operation on the standard labour list has standard hours. An estimate charges each ticked
operation at its hours times the garage's hourly labour rate. The estimate keeps the hours and
rate it was priced with, so a later change to the list or the rate never changes an estimate
already priced.

If the garage has no labour rate set yet, pricing labour is refused with "<garage> has no
labour rate yet". The garage's manager sets the rate (see "Setting a garage's labour rate").
An estimate with no labour, only an amount for parts and other, can still be priced.

## The standard labour list

Where: Workshop → Labour list.

The labour list is the company's one list of operations: each has a code, a name and standard
hours. Intake plans jobs from it and advisors price estimates from it.

Who keeps it: the Service Manager and the CEO. Add an operation adds one; Change changes its
name or hours, or retires it so it can no longer be planned or priced. Everyone who plans or
prices work can read the list; mechanics and foremen see the hours, never the rates.

An operation that is missing from the list is added by the Service Manager. An agent that
finds one missing reports it as a gap to its supervisor rather than inventing a code.

## Setting a garage's labour rate

Where: Workshop → Labour list → the rates above the list → Set.

Who: a garage manager sets their own garage's rate only; the Service Manager and the CEO may
set any garage's. Advisors can see their garage's rate. A new rate prices estimates from then
on; estimates already priced keep the rate they had.

## Discounts

Where: the job card → the estimate → Apply a discount (on a priced estimate).

An advisor may give up to 10% off an estimate. Above 10% is refused with "Not permitted: this
needs estimate:apply_large_discount." A discount above 10% is a manager's decision: the
garage manager (or the Service Manager or the CEO) opens the job and applies it. Ten per cent
lets the front desk keep a customer happy without asking; beyond that it is margin given away,
and the person accountable for the garage's results decides.

## Getting the customer's yes

Tell the customer the price at the counter or by phone, or send it by text or email from the
job's Messages tab. When they answer, press Customer said yes or Customer said no on the
estimate. The buttons appear only on a priced estimate: a customer can only agree to a price.

Customer Comms, an agent, asks the customer by text when an estimate is priced; that text
waits for a person's yes in the Service Manager's inbox first. When the customer replies by
text, Customer Comms records a clear yes by itself, marked as by text. Anything else (a
question, a maybe, an instruction) is left for a person: watch Customers replied on the home
page. A vague reply is not a yes; phone the customer and confirm before recording it. If the
customer has already said yes to you, record it, and the agent has nothing left to ask.

Recording the answer cannot be undone. If a customer changes their mind about work they
declined, add a new estimate for it.

## Extra work found during the job

A mechanic or foreman who finds more work presses Report extra work on the job and describes
what they found. It appears on the job card as a new estimate under Extra work found, marked
Not priced yet. The mechanic never sets a price.

The advisor then prices it (Price it), asks the customer, and records the answer. Until the
customer says yes, the extra work cannot start: recording work under it is refused with "the
customer has not approved this extra work yet — it cannot start until they do". The mechanic
carries on with the approved work meanwhile.

## Photos on extra work

Who: mechanics, foremen and advisors.

Under the extra work, Add a photo opens the camera on a tablet or phone. A photo of a worn
part helps the advisor explain it to the customer. JPEG or PNG, at most 5 MB, up to five
photos per estimate. Photos are for the garage: customers never see them.

## What the job will cost in total

The job card's money panel ends with Invoice if approved: what the invoice will come to if
everything still waiting is approved. It answers the customer's question "so what will it cost
in total?". Only people who see prices see the panel.

## Estimates: what is refused, and why

- A discount above 10% by an advisor: a manager's decision; ask the garage manager.
- Recording the customer's answer on an estimate with no price: price it first.
- Recording work under extra work the customer has not approved: get the yes first.
- Adding an estimate to a closed job: open a new job for new work.
- Pricing labour at a garage with no labour rate: the garage manager sets the rate first.
- Changing an estimate the customer has already answered: it is decided; add a new one.

Garage Desk never half-does an action: a refused one changes nothing, and the red message
under the button says why.
