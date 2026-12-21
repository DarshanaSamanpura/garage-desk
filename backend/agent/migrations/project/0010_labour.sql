-- Garage Desk — the standard labour list (Decision 97).
-- DERIVED FROM AGENT.md §5 (Labour list; Estimates priced from labour lines) and §3 (Intake
-- plans a job's labour from the list).
--
-- One list of operations per company, an hourly rate per garage. A job's planned labour
-- points at operations; an estimate's labour lines copy the operation and the rate as
-- priced, so changing the list later never changes an estimate.

CREATE TABLE IF NOT EXISTS labour_operations (
    id UUID PRIMARY KEY,
    tenant_id UUID NOT NULL,
    code TEXT NOT NULL CHECK (code ~ '^[A-Z0-9][A-Z0-9-]{0,15}$'),
    name TEXT NOT NULL CHECK (btrim(name) <> ''),
    hours NUMERIC(5, 2) NOT NULL CHECK (hours > 0 AND hours <= 100),
    retired BOOLEAN NOT NULL DEFAULT false,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE (tenant_id, code)
);

CREATE TABLE IF NOT EXISTS labour_rates (
    tenant_id UUID NOT NULL,
    garage TEXT NOT NULL,
    rate NUMERIC(12, 2) NOT NULL CHECK (rate >= 0),
    set_by TEXT NOT NULL,
    set_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    PRIMARY KEY (tenant_id, garage),
    FOREIGN KEY (tenant_id, garage) REFERENCES garages (tenant_id, garage)
);

CREATE TABLE IF NOT EXISTS job_planned_labour (
    id UUID PRIMARY KEY,
    tenant_id UUID NOT NULL,
    job_id UUID NOT NULL REFERENCES jobs (id),
    operation_id UUID NOT NULL REFERENCES labour_operations (id),
    planned_by TEXT NOT NULL,
    by_agent BOOLEAN NOT NULL DEFAULT false,
    planned_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE (job_id, operation_id)
);

CREATE TABLE IF NOT EXISTS estimate_labour (
    id UUID PRIMARY KEY,
    tenant_id UUID NOT NULL,
    estimate_id UUID NOT NULL REFERENCES estimates (id),
    operation_id UUID NOT NULL REFERENCES labour_operations (id),
    code TEXT NOT NULL,
    name TEXT NOT NULL,
    hours NUMERIC(5, 2) NOT NULL CHECK (hours > 0),
    rate NUMERIC(12, 2) NOT NULL CHECK (rate >= 0),
    amount NUMERIC(12, 2) NOT NULL CHECK (amount >= 0),
    position INT NOT NULL
);
CREATE INDEX IF NOT EXISTS estimate_labour_estimate_idx ON estimate_labour (estimate_id);
