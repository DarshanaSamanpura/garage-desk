"""The estimate's price dialog, as two fillable forms — what the Screen Assistant may fill
at the front desk. DERIVED FROM AGENT.md §8 and ``docs/plans/screen-awareness.md``
(decisions 2, 4 and 6; Garage Desk's share, point 2).

One dialog (``frontend/src/pages/Workshop/components/PriceDialog.tsx``) serves both:
pricing an estimate already on the job, and adding one with its work described. Its fields
are the labour ticked from the standard list, one amount for parts and other work, and,
when adding, the work. The labour and the wording teach; the amount never does (a one-off).

The tools read the labour list, the stock list with its selling prices (to add the parts
up) and the garage's labour rate. Everyone who may open either form — advisors, garage and
company managers — may read all three, so the assistant shows them nothing their own
screens hide; cost prices stay hidden as they are for the person asking (CRADLE-DECISIONS.md
#104).
"""

from __future__ import annotations

from agent.screens.forms import Form, register_form

#: What the dialog's assistant reads: the labour list, the stock list, the labour rate.
PRICE_TOOLS = ("list_labour", "list_stock", "list_labour_rates")

ESTIMATE_PRICE = Form(
    id="estimate_price", title="Price an estimate", tools=PRICE_TOOLS,
    fields=("labour", "other"), opens_with="estimate:price", never_teach=("other",))

ESTIMATE_NEW = Form(
    id="estimate_new", title="Add an estimate", tools=PRICE_TOOLS,
    fields=("work", "labour", "other"), opens_with="estimate:create", never_teach=("other",))

register_form(ESTIMATE_PRICE)
register_form(ESTIMATE_NEW)
