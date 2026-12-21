-- Garage Desk — supplier bills and paying them. DERIVED FROM AGENT.md §5
-- (Supplier bills & payables) and §15 (the invoice reader's output is a proposal:
-- totals reconcile, the supplier exists and the PO matches, or a person checks).

-- An uploaded bill document and what the vision model read from it.
CREATE TABLE IF NOT EXISTS bill_documents (
    id UUID PRIMARY KEY,
    tenant_id UUID NOT NULL,
    garage TEXT NOT NULL,
    filename TEXT NOT NULL,
    content_type TEXT NOT NULL CHECK (content_type IN ('application/pdf', 'image/png', 'image/jpeg')),
    content BYTEA NOT NULL,
    reading JSONB,
    read_at TIMESTAMPTZ,
    status TEXT NOT NULL DEFAULT 'uploaded' CHECK (status IN ('uploaded', 'read', 'recorded')),
    uploaded_by TEXT NOT NULL,
    uploaded_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS bill_documents_tenant_idx ON bill_documents (tenant_id, garage, status);

CREATE TABLE IF NOT EXISTS supplier_bills (
    id UUID PRIMARY KEY,
    tenant_id UUID NOT NULL,
    garage TEXT NOT NULL,
    supplier_id UUID NOT NULL REFERENCES suppliers (id),
    purchase_order_id UUID NOT NULL REFERENCES purchase_orders (id),
    document_id UUID NOT NULL UNIQUE REFERENCES bill_documents (id),
    bill_number TEXT NOT NULL,
    bill_date DATE,
    total NUMERIC(12, 2) NOT NULL CHECK (total > 0),
    recorded_by TEXT NOT NULL,
    recorded_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE (tenant_id, supplier_id, bill_number)
);
CREATE INDEX IF NOT EXISTS supplier_bills_tenant_idx ON supplier_bills (tenant_id, garage);

CREATE TABLE IF NOT EXISTS supplier_bill_lines (
    id UUID PRIMARY KEY,
    bill_id UUID NOT NULL REFERENCES supplier_bills (id),
    description TEXT NOT NULL,
    quantity NUMERIC(10, 2),
    amount NUMERIC(12, 2) NOT NULL
);

CREATE TABLE IF NOT EXISTS supplier_payments (
    id UUID PRIMARY KEY,
    tenant_id UUID NOT NULL,
    garage TEXT NOT NULL,
    bill_id UUID NOT NULL REFERENCES supplier_bills (id),
    amount NUMERIC(12, 2) NOT NULL CHECK (amount > 0),
    method TEXT NOT NULL CHECK (method IN ('cash', 'card', 'bank')),
    paid_by TEXT NOT NULL,
    paid_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS supplier_payments_bill_idx ON supplier_payments (bill_id);

-- Like customer money entries, recorded bills and supplier payments are final.
DROP TRIGGER IF EXISTS supplier_bills_immutable ON supplier_bills;
CREATE TRIGGER supplier_bills_immutable BEFORE UPDATE OR DELETE ON supplier_bills
    FOR EACH ROW EXECUTE FUNCTION garage_desk_invoice_is_immutable();
DROP TRIGGER IF EXISTS supplier_payments_immutable ON supplier_payments;
CREATE TRIGGER supplier_payments_immutable BEFORE UPDATE OR DELETE ON supplier_payments
    FOR EACH ROW EXECUTE FUNCTION garage_desk_invoice_is_immutable();
