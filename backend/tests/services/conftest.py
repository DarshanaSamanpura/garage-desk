"""Two companies on one database, and principals shaped like their seats.

Nissan has Colombo and Jaffna; Mitsubishi has one garage. A garage seat carries a
principal-scope row restriction ``garage = <g>`` on every workshop resource, the
way AGENT.md §3 binds the garage boundary to the seat.
"""

from __future__ import annotations

import uuid
from collections.abc import Iterator, Mapping

import pytest

from agent import db, transactions
from agent.authz import Permissions, Principal
from agent.authz.permissions import Predicate, RowFilter
from agent.services.messaging import _mail
from tests.conftest import ListBus

NISSAN = str(uuid.uuid4())
MITSUBISHI = str(uuid.uuid4())

RESOURCES = ("customer", "vehicle", "booking", "job", "estimate",
             "stock", "part_request", "purchase_order", "invoice", "cashup",
             "supplier_bill", "labour_rate")

_TABLES = ("supplier_payments, supplier_bill_lines, supplier_bills, bill_documents, cashups, invoice_due_changes, invoice_entries, invoice_lines, invoices, invoice_counters, "
           "customer_messages, purchase_order_lines, purchase_orders, part_requests, stock_items, suppliers, "
           "job_time, estimate_photos, estimate_labour, job_planned_labour, job_lines, estimates, jobs, bookings, "
           "vehicles, customers, labour_rates, labour_operations, garages")

#: Everything the workshop offers, for a principal with no limits.
ALL = frozenset({
    "customer:create", "customer:read", "customer:list", "customer:update",
    "vehicle:create", "vehicle:read", "vehicle:update", "booking:create", "booking:list",
    "job:check_in", "job:read", "job:list", "job:draft", "job:assign", "job:record_work",
    "job:complete", "job:close", "estimate:create", "estimate:create_supplementary",
    "estimate:price", "estimate:apply_discount", "estimate:apply_large_discount",
    "estimate:record_customer_approval", "estimate:list", "estimate:read",
    "estimate:attach_photo", "estimate:view_photo", "job:clock_on", "job:clock_off",
    "job:promise", "garage:define", "job:plan_labour", "labour:list", "labour:manage",
    "labour_rate:list", "labour_rate:set",
})

#: Everything the parts side offers.
PARTS = frozenset({
    "stock:create", "stock:read", "stock:update", "stock:reserve", "job:request_parts",
    "part_request:list", "supplier:create", "supplier:list", "purchase_order:draft",
    "purchase_order:send", "purchase_order:receive", "purchase_order:read",
    "purchase_order:list",
})


#: Everything messaging offers.
MESSAGING = frozenset({
    "customer:email", "customer:sms", "customer:notify_ready", "customer_message:list",
    "customer_message:classify_reply", "customer_message:receive",
})


#: Everything accounts offers.
ACCOUNTS = frozenset({
    "invoice:issue", "invoice:read", "invoice:list", "payment:take", "credit_note:issue",
    "refund:issue", "debt:write_off", "cashup:close", "cashup:list", "cashup:preview", "invoice:send_reminder",
    "customer:send_statement", "invoice:set_due",
})


#: Everything payables offers.
PAYABLES = frozenset({
    "supplier_bill:upload", "supplier_bill:read_document", "supplier_bill:record",
    "supplier_bill:list", "payable:pay", "supplier_bill:list_documents",
    "supplier_bill:view_document", "supplier_bill:enter",
})


#: Documents and reports.
DOCUMENTS = frozenset({"document:render_pdf", "report:export_csv", "report:garage_summary"})


def seat(tenant: str | None,
         capabilities: frozenset[str] = ALL | PARTS | MESSAGING | ACCOUNTS | PAYABLES | DOCUMENTS, *, garage: str | None = None,
         denied: Mapping[str, frozenset[str]] | None = None) -> Principal:
    """A principal acting like a seat: its company, its capabilities, its garage."""
    filters = {} if garage is None else {
        r: RowFilter(required=(Predicate("garage", "eq", garage),)) for r in RESOURCES}
    return Principal(id=str(uuid.uuid4()), kind="human", tenant_id=tenant).with_permissions(
        Permissions(capabilities=capabilities, denied_columns=dict(denied or {}),
                    row_filters=filters))


@pytest.fixture
def workshop(db_conn: db.DbConn, postgres_url: str, bus: ListBus) -> Iterator[ListBus]:
    """Empty workshop tables, both companies' garages, and a transaction pool. Email
    goes nowhere unless a test installs its own transport."""
    with db_conn.cursor() as cur:
        cur.execute(f"TRUNCATE {_TABLES}")  # nosec B608 — a constant
        cur.execute("INSERT INTO garages (tenant_id, garage, name) VALUES "
                    "(%s, 'colombo', 'Colombo'), (%s, 'jaffna', 'Jaffna'), (%s, 'main', 'Main')",
                    (NISSAN, NISSAN, MITSUBISHI))
    db_conn.commit()
    pool = db.create_pool(postgres_url)
    transactions.install_pool(pool)
    _mail.install_transport(lambda email: None)
    try:
        yield bus
    finally:
        _mail.install_transport(None)
        transactions.install_pool(None)
        pool.close()
