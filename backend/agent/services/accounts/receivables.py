"""What Receivables sends: a reminder for an overdue invoice, a statement of what a
customer owes.

DERIVED FROM AGENT.md §3 (Receivables: the ``invoice:overdue`` pile, and a
statement run on the 1st of each month) and §5 (``invoice:send_reminder``,
``customer:send_statement``). Both are ``external``: an agent's call becomes an
inbox item for the Finance Officer (the Owner at Mitsubishi). A reminder goes once
per invoice per day, a statement once per customer per month.

Neither is taught from a person's correction (``learns=False``, Decision 102): the text is
fixed, so a change can only be to which invoice or customer, a one-off. The reminder rule
(Decision 102) reads two facts declared here: ``facts.days_overdue`` and
``facts.reminders_in_last_7_days``.
"""

from __future__ import annotations

import uuid
from collections.abc import Mapping
from datetime import timedelta
from typing import Any

from agent import garage_day
from agent.authz import Principal, requires
from agent.authz.facts import fact
from agent.services.accounts._ledger import INVOICE, balances, owed_filter
from agent.services.errors import Refused
from agent.services.messaging import _outgoing as out
from agent.services.workshop._scope import one, uuid_or_missing, visible
from agent.transactions import connection, transactional


@requires("invoice:send_reminder", risk="external", entity="invoice_id",
          audit_fields=("id", "status"), learns=False)
def send_reminder(principal: Principal, invoice_id: str) -> dict[str, Any]:
    """Email the customer a reminder for an invoice that is past its due date and still
    owed. Once a day per invoice."""
    invoice, owed = _invoice_owed(principal, invoice_id)
    if owed <= 0 or invoice["due_on"] >= garage_day.today():
        raise Refused("only an overdue invoice with something still owed gets a reminder")
    customer = out.customer(principal, str(invoice["customer_id"]))
    return out.send_email(principal, customer, {
        "kind": "reminder", "key": f"reminder:{invoice['id']}:{garage_day.today().isoformat()}",
        "subject": f"Invoice {invoice['number']} is overdue",
        "body": (f"Dear {customer['name']},\n\nInvoice {invoice['number']} was due on "
                 f"{invoice['due_on'].isoformat()}; LKR {owed:,.2f} is still owed.\n\nThank you.")})


@requires("customer:send_statement", risk="external", entity="customer_id",
          audit_fields=("id", "status"), learns=False)
def send_statement(principal: Principal, customer_id: str) -> dict[str, Any]:
    """Email a customer a statement of every invoice they still owe on. Once a month per
    customer; nothing is sent to a customer who owes nothing."""
    customer = out.customer(principal, customer_id)
    invoices, owed = _open_invoices(principal, customer["id"])
    if not invoices:
        raise Refused("this customer owes nothing — no statement to send")
    lines = "\n".join(f"  {i['number']}  due {i['due_on'].isoformat()}  LKR {owed[i['id']]:,.2f}"
                      for i in invoices)
    month = garage_day.today().strftime("%Y-%m")
    return out.send_email(principal, customer, {
        "kind": "statement", "key": f"statement:{customer['id']}:{month}",
        "subject": f"Your statement for {month}",
        "body": (f"Dear {customer['name']},\n\nYou still owe on:\n{lines}\n\nTotal LKR "
                 f"{sum(owed.values()):,.2f}.\n\nThank you.")})


@transactional
def _invoice_owed(principal: Principal, invoice_id: str) -> tuple[dict[str, Any], float]:
    clause, params = visible(principal, "invoice")
    with connection().cursor() as cur:
        cur.execute(f"SELECT {INVOICE} FROM invoices WHERE id = %s AND {clause}",  # nosec B608
                    [uuid_or_missing(invoice_id, "invoice"), *params])
        invoice = one(list(cur.fetchall()), "invoice", invoice_id)
    return invoice, balances([invoice["id"]])[invoice["id"]]


@transactional
def _open_invoices(principal: Principal, customer_id: Any) -> tuple[list[Any], dict[Any, float]]:
    clause, params = visible(principal, "invoice")
    with connection().cursor() as cur:
        cur.execute(f"SELECT {INVOICE} FROM invoices WHERE customer_id = %s AND {clause} "  # nosec B608
                    f"AND {owed_filter()} ORDER BY issued_at", [customer_id, *params])
        invoices = cur.fetchall()
    return invoices, balances([i["id"] for i in invoices])


@fact("days_overdue")
def _days_overdue(conn: Any, args: Mapping[str, Any]) -> int:
    """How many days past its due date the reminder's invoice is (0 or less: not yet due)."""
    with conn.cursor() as cur:
        cur.execute("SELECT due_on FROM invoices WHERE id = %s", (uuid.UUID(str(args["invoice_id"])),))
        row = cur.fetchone()
    return (garage_day.today() - row["due_on"]).days


@fact("reminders_in_last_7_days")
def _reminders_in_last_7_days(conn: Any, args: Mapping[str, Any]) -> int:
    """Reminders sent for the invoice in the last 7 days, today included."""
    invoice = uuid.UUID(str(args["invoice_id"]))
    since = garage_day.start_of(garage_day.today() - timedelta(days=6))
    with conn.cursor() as cur:
        cur.execute("SELECT count(*) AS n FROM customer_messages WHERE kind = 'reminder' "
                    "AND dedupe_key LIKE %s AND created_at >= %s", (f"reminder:{invoice}:%", since))
        return int(cur.fetchone()["n"])
