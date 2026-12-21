-- Garage Desk — an issued invoice's due date can be changed (Decision 92).
-- DERIVED FROM AGENT.md §5 (Invoices & payments: ``invoice:set_due``).
--
-- Everything else about an issued invoice stays immutable: the trigger below lets
-- an UPDATE through only when due_on is the one column that changes, and still
-- refuses every DELETE. Each change is kept in invoice_due_changes, which is
-- itself never changed.

CREATE OR REPLACE FUNCTION garage_desk_invoice_due_only() RETURNS trigger AS $$
BEGIN
    IF TG_OP = 'UPDATE'
       AND (NEW.id, NEW.tenant_id, NEW.garage, NEW.number, NEW.job_id, NEW.customer_id,
            NEW.total, NEW.issued_by, NEW.issued_at)
           IS NOT DISTINCT FROM
           (OLD.id, OLD.tenant_id, OLD.garage, OLD.number, OLD.job_id, OLD.customer_id,
            OLD.total, OLD.issued_by, OLD.issued_at) THEN
        RETURN NEW;
    END IF;
    RAISE EXCEPTION 'an issued invoice cannot be changed — issue a credit note';
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS invoices_immutable ON invoices;
CREATE TRIGGER invoices_immutable BEFORE UPDATE OR DELETE ON invoices
    FOR EACH ROW EXECUTE FUNCTION garage_desk_invoice_due_only();

CREATE TABLE IF NOT EXISTS invoice_due_changes (
    id UUID PRIMARY KEY,
    tenant_id UUID NOT NULL,
    garage TEXT NOT NULL,
    invoice_id UUID NOT NULL REFERENCES invoices (id),
    from_on DATE NOT NULL,
    to_on DATE NOT NULL,
    reason TEXT NOT NULL CHECK (reason <> ''),
    changed_by TEXT NOT NULL,
    changed_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS invoice_due_changes_invoice_idx ON invoice_due_changes (invoice_id);

DROP TRIGGER IF EXISTS invoice_due_changes_immutable ON invoice_due_changes;
CREATE TRIGGER invoice_due_changes_immutable BEFORE UPDATE OR DELETE ON invoice_due_changes
    FOR EACH ROW EXECUTE FUNCTION garage_desk_invoice_is_immutable();
