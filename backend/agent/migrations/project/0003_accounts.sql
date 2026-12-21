-- Garage Desk — basic accounting: invoices, payments, credit notes, refunds,
-- write-offs and the daily cash-up. DERIVED FROM AGENT.md §5 (Invoices &
-- payments, Corrections, Cash-up) and §10 (nobody edits an issued invoice;
-- corrections are credit notes).
--
-- An issued invoice is immutable: a trigger refuses every UPDATE and DELETE on
-- invoices and their lines, whoever runs it. What a customer still owes is
-- computed — total − credit notes − write-offs − payments + refunds — never
-- stored, so there is no balance column to get out of step.

CREATE TABLE IF NOT EXISTS invoice_counters (
    tenant_id UUID NOT NULL,
    garage TEXT NOT NULL,
    next_number INTEGER NOT NULL DEFAULT 1,
    PRIMARY KEY (tenant_id, garage)
);

CREATE TABLE IF NOT EXISTS invoices (
    id UUID PRIMARY KEY,
    tenant_id UUID NOT NULL,
    garage TEXT NOT NULL,
    number TEXT NOT NULL,
    job_id UUID NOT NULL UNIQUE REFERENCES jobs (id),
    customer_id UUID NOT NULL REFERENCES customers (id),
    total NUMERIC(12, 2) NOT NULL CHECK (total >= 0),
    issued_by TEXT NOT NULL,
    issued_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    due_on DATE NOT NULL,
    UNIQUE (tenant_id, number)
);
CREATE INDEX IF NOT EXISTS invoices_tenant_idx ON invoices (tenant_id, garage, due_on);

CREATE TABLE IF NOT EXISTS invoice_lines (
    id UUID PRIMARY KEY,
    invoice_id UUID NOT NULL REFERENCES invoices (id),
    estimate_id UUID REFERENCES estimates (id),
    description TEXT NOT NULL,
    amount NUMERIC(12, 2) NOT NULL CHECK (amount >= 0)
);

CREATE OR REPLACE FUNCTION garage_desk_invoice_is_immutable() RETURNS trigger AS $$
BEGIN
    RAISE EXCEPTION 'an issued invoice cannot be changed — issue a credit note';
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS invoices_immutable ON invoices;
CREATE TRIGGER invoices_immutable BEFORE UPDATE OR DELETE ON invoices
    FOR EACH ROW EXECUTE FUNCTION garage_desk_invoice_is_immutable();
DROP TRIGGER IF EXISTS invoice_lines_immutable ON invoice_lines;
CREATE TRIGGER invoice_lines_immutable BEFORE UPDATE OR DELETE ON invoice_lines
    FOR EACH ROW EXECUTE FUNCTION garage_desk_invoice_is_immutable();

-- Money movements against an invoice. kind: payment (money in), credit_note
-- (reduces what is owed), refund (money back out), write_off (debt given up).
CREATE TABLE IF NOT EXISTS invoice_entries (
    id UUID PRIMARY KEY,
    tenant_id UUID NOT NULL,
    garage TEXT NOT NULL,
    invoice_id UUID NOT NULL REFERENCES invoices (id),
    kind TEXT NOT NULL CHECK (kind IN ('payment', 'credit_note', 'refund', 'write_off')),
    amount NUMERIC(12, 2) NOT NULL CHECK (amount > 0),
    method TEXT CHECK (method IN ('cash', 'card', 'bank')),
    reason TEXT NOT NULL DEFAULT '',
    recorded_by TEXT NOT NULL,
    recorded_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    CHECK ((kind IN ('payment', 'refund')) = (method IS NOT NULL))
);
CREATE INDEX IF NOT EXISTS invoice_entries_invoice_idx ON invoice_entries (invoice_id);
CREATE INDEX IF NOT EXISTS invoice_entries_day_idx ON invoice_entries (tenant_id, garage, recorded_at);

DROP TRIGGER IF EXISTS invoice_entries_immutable ON invoice_entries;
CREATE TRIGGER invoice_entries_immutable BEFORE UPDATE OR DELETE ON invoice_entries
    FOR EACH ROW EXECUTE FUNCTION garage_desk_invoice_is_immutable();

CREATE TABLE IF NOT EXISTS cashups (
    id UUID PRIMARY KEY,
    tenant_id UUID NOT NULL,
    garage TEXT NOT NULL,
    day DATE NOT NULL,
    cash_in NUMERIC(12, 2) NOT NULL,
    card_in NUMERIC(12, 2) NOT NULL,
    bank_in NUMERIC(12, 2) NOT NULL,
    cash_out NUMERIC(12, 2) NOT NULL,
    counted_cash NUMERIC(12, 2) NOT NULL,
    difference NUMERIC(12, 2) NOT NULL,
    closed_by TEXT NOT NULL,
    closed_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE (tenant_id, garage, day)
);
