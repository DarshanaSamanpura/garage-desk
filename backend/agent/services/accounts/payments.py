"""Money against an invoice: payments, credit notes, refunds and write-offs.

DERIVED FROM AGENT.md §5 (Invoices & payments, Corrections) and §10 (hard gates:
an agent never takes a payment, issues a refund or credit note, or writes off a
debt — those capabilities are irreversible and never delegated to agent seats;
only the CEO/Owner approve refunds, credit notes and write-offs).

Every entry is final (the database refuses changes, migration project/0003):
a mistake is put right with another entry, never by editing one.

The rules: a payment cannot exceed what is owed; a credit note cannot exceed what
was invoiced less earlier credit notes and write-offs; a refund gives back only
what was overpaid; a write-off gives up exactly what is still owed. Once a garage's
day is closed, it takes no more payments or refunds that day (Decision 87), so every
one of them is in a cash-up.
"""

from __future__ import annotations

import uuid
from decimal import Decimal
from typing import Any

from agent import garage_day
from agent.authz import Principal, requires
from agent.services.accounts._ledger import figures
from agent.services.errors import Invalid, Refused
from agent.services.workshop._scope import one, shaped, tenant_of, uuid_or_missing, visible
from agent.transactions import connection, transactional

_METHODS = ("cash", "card", "bank")
_ENTRY = "id, garage, invoice_id, kind, amount, method, reason, recorded_by, recorded_at"


@requires("payment:take", risk="write", entity_from_result="id",
          related={"invoice": "invoice_id"}, audit_fields=("id", "amount"))
@transactional
def take_payment(principal: Principal, invoice_id: str, amount: float, method: str) -> dict[str, Any]:
    """Take a payment against an invoice — cash, card or bank. Never more than is owed."""
    invoice, money = _invoice(principal, invoice_id), _money(amount)
    _till_open(principal, invoice)
    if method not in _METHODS:
        raise Invalid("method is cash, card or bank")
    if money > _owed(invoice):
        raise Refused(f"that is more than the LKR {_owed(invoice)} still owed")
    return _entry(principal, invoice, "payment", money, method, "")


@requires("credit_note:issue", risk="irreversible", entity_from_result="id",
          related={"invoice": "invoice_id"}, audit_fields=("id", "amount"))
@transactional
def issue_credit_note(principal: Principal, invoice_id: str, amount: float,
                      reason: str) -> dict[str, Any]:
    """Correct an issued invoice by crediting part or all of it, with the reason. If it
    was already paid, the overpayment can then be refunded."""
    invoice, money = _invoice(principal, invoice_id), _money(amount)
    taken = figures(invoice["id"])
    creditable = invoice["total"] - taken["credit_note"] - taken["write_off"]
    if money > creditable:
        raise Refused(f"only LKR {creditable} of this invoice can still be credited")
    return _entry(principal, invoice, "credit_note", money, None, _reason(reason))


@requires("refund:issue", risk="irreversible", entity_from_result="id",
          related={"invoice": "invoice_id"}, audit_fields=("id", "amount"))
@transactional
def issue_refund(principal: Principal, invoice_id: str, amount: float, method: str,
                 reason: str) -> dict[str, Any]:
    """Give money back to the customer — only what they have overpaid (after a credit
    note, usually)."""
    invoice, money = _invoice(principal, invoice_id), _money(amount)
    _till_open(principal, invoice)
    if method not in _METHODS:
        raise Invalid("method is cash, card or bank")
    overpaid = -_owed(invoice)
    if money > overpaid:
        raise Refused(f"only LKR {max(overpaid, Decimal(0))} has been overpaid on this invoice")
    return _entry(principal, invoice, "refund", money, method, _reason(reason))


@requires("debt:write_off", risk="irreversible", entity_from_result="id",
          related={"invoice": "invoice_id"}, audit_fields=("id", "amount"))
@transactional
def write_off_debt(principal: Principal, invoice_id: str, reason: str) -> dict[str, Any]:
    """Give up what is still owed on an invoice, with the reason."""
    invoice = _invoice(principal, invoice_id)
    owed = _owed(invoice)
    if owed <= 0:
        raise Refused("nothing is owed on this invoice")
    return _entry(principal, invoice, "write_off", owed, None, _reason(reason))


def _invoice(principal: Principal, invoice_id: str) -> dict[str, Any]:
    clause, params = visible(principal, "invoice")
    with connection().cursor() as cur:
        cur.execute(f"SELECT id, garage, total FROM invoices WHERE id = %s AND {clause} "  # nosec B608
                    "FOR SHARE", [uuid_or_missing(invoice_id, "invoice"), *params])
        invoice = one(list(cur.fetchall()), "invoice", invoice_id)
        # Serialise money on one invoice. Entries are inserts and the invoice row is
        # immutable, so a per-invoice advisory lock stands in for a row lock.
        cur.execute("SELECT pg_advisory_xact_lock(hashtext(%s))", (str(invoice["id"]),))
    return invoice


def _till_open(principal: Principal, invoice: dict[str, Any]) -> None:
    """Refuse money in or out once the garage's day is closed: it would be in no cash-up."""
    from agent.services.accounts.cashup import _is_closed

    if _is_closed(principal, invoice["garage"], garage_day.today()):
        raise Refused(f"today's cash-up for {invoice['garage']} is already closed — "
                      "no more payments or refunds there until tomorrow")


def _owed(invoice: dict[str, Any]) -> Decimal:
    taken = figures(invoice["id"])
    return (invoice["total"] - taken["payment"] - taken["credit_note"] - taken["write_off"]
            + taken["refund"])


def _entry(principal: Principal, invoice: dict[str, Any], kind: str, amount: Decimal,
           method: str | None, reason: str) -> dict[str, Any]:
    with connection().cursor() as cur:
        cur.execute(f"INSERT INTO invoice_entries (id, tenant_id, garage, invoice_id, kind, "  # nosec B608
                    f"amount, method, reason, recorded_by) VALUES (%s, %s, %s, %s, %s, %s, %s, "
                    f"%s, %s) RETURNING {_ENTRY}",
                    (uuid.uuid4(), tenant_of(principal), invoice["garage"], invoice["id"], kind,
                     amount, method, reason, principal.id))
        return shaped(cur.fetchall(), "invoice", principal)[0]


def _money(amount: float) -> Decimal:
    value = Decimal(str(amount)).quantize(Decimal("0.01"))
    if value <= 0:
        raise Invalid("an amount must be more than zero")
    return value


def _reason(reason: str) -> str:
    if not reason.strip():
        raise Invalid("give the reason")
    return reason.strip()
