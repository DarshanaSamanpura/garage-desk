-- A person may enter a supplier bill by hand, with no uploaded document behind it
-- (supplier_bill:enter, AGENT.md §5, Decision 85). Several typed bills may each have
-- none; an uploaded document still belongs to at most one bill (the UNIQUE stays).
ALTER TABLE supplier_bills ALTER COLUMN document_id DROP NOT NULL;
