-- The additions agreed in the Major Task 6 design review (AGENT.md §5, Decision 80):
-- time a person spends on a job, photos on a finding, and the cash-up count by
-- note and coin with the reason for a difference.

CREATE TABLE IF NOT EXISTS job_time (
    id UUID PRIMARY KEY,
    tenant_id UUID NOT NULL,
    garage TEXT NOT NULL,
    job_id UUID NOT NULL REFERENCES jobs (id),
    worker_id TEXT NOT NULL,
    started_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    stopped_at TIMESTAMPTZ,
    CHECK (stopped_at IS NULL OR stopped_at >= started_at)
);
-- One timer at a time per person.
CREATE UNIQUE INDEX IF NOT EXISTS job_time_one_running ON job_time (worker_id)
    WHERE stopped_at IS NULL;
CREATE INDEX IF NOT EXISTS job_time_by_job ON job_time (job_id);

CREATE TABLE IF NOT EXISTS estimate_photos (
    id UUID PRIMARY KEY,
    tenant_id UUID NOT NULL,
    garage TEXT NOT NULL,
    estimate_id UUID NOT NULL REFERENCES estimates (id),
    content_type TEXT NOT NULL CHECK (content_type IN ('image/jpeg', 'image/png')),
    content BYTEA NOT NULL,
    uploaded_by TEXT NOT NULL,
    uploaded_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS estimate_photos_by_estimate ON estimate_photos (estimate_id);

ALTER TABLE cashups ADD COLUMN IF NOT EXISTS denominations JSONB;
ALTER TABLE cashups ADD COLUMN IF NOT EXISTS difference_reason TEXT;
